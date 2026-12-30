import assert from "node:assert/strict";
import fs from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { buildData, toRecords } from "../scripts/generate-atlas-farming-data.mjs";

// Vite resolves plain JSON imports; Node needs them turned into modules.
const loader = `export async function load(url, context, nextLoad) {
  if (!url.endsWith("/atlas-farming-data.json")) return nextLoad(url, context);
  const { readFile } = await import("node:fs/promises");
  return { format: "module", shortCircuit: true, source: "export default " + await readFile(new URL(url), "utf8") };
}`;
register(`data:text/javascript,${encodeURIComponent(loader)}`, import.meta.url);
const { generateAtlasFarmingStrategies } = await import("../src/lib/atlas-farming-strategies.ts");

const data = JSON.parse(fs.readFileSync(new URL("../src/lib/atlas-farming-data.json", import.meta.url), "utf8"));

const passives = ["Jado", "Doryani", "Hilda"].flatMap((master) => Array.from({ length: 12 }, (_, i) => ({
  master, row: String(Math.floor(i / 3) + 1), column: String((i % 3) + 1), name: `${master} ${i + 1}`, effect: "Effect",
})));

function tables(overrides = {}) {
  return {
    meta: [{ key: "patch", value: "1.0" }, { key: "checked", value: "2026-12-30" }, { key: "league", value: "League" }],
    strategies: [{ id: "farm", name: "Farm", stage: "Budget", proposed_tier: "A", confidence: "High", difficulty: "2", investment: "3", why: "Why", risk: "Risk" }],
    setups: [{ id: "farm", waystone: "T15", where: "Anywhere", how: "Run it", sell: "Loot", main_source: "S1", second_source: "" }],
    masters: [{ strategy_id: "farm", label: "Recommended", master: "Jado", pick_1: "Jado 1", pick_2: "Jado 2", pick_3: "", pick_4: "", basis: "Named picks", source: "S1", note: "Note" }],
    master_passives: passives,
    tablets: [{ strategy_id: "farm", label: "Recommended", count: "3", tablet: "Abyss Tablet", required: "One | Two", extras: "", source: "S1" }],
    trees: [],
    claims: ["S1", "S2"].map((source) => ({ strategy_id: "farm", source, counts: "Y", figure: "", claim: "" })),
    sources: ["S1", "S2"].map((id) => ({ id, creator: `Creator ${id}`, type: "Video", url: `https://example.com/${id}` })),
    ...overrides,
  };
}
const master = (changes) => ({ masters: [{ ...tables().masters[0], ...changes }] });

test("a complete snapshot builds, with one credit per creator", () => {
  const [farm] = buildData(tables()).strategies;
  assert.deepEqual(farm.tablets[0].required, ["One", "Two"]);
  assert.deepEqual(farm.credits.map((credit) => credit.creator), ["Creator S1", "Creator S2"]);
});

test("a creator without a figure is labelled, and a figure in any of their claims is used", () => {
  const claim = (source, evidence, figure, counts = "Y") => ({ strategy_id: "farm", source, evidence, figure, counts });
  const sources = [...tables().sources, { id: "S3", creator: "Creator S1", type: "Video", url: "https://example.com/S3" }];
  const claims = [claim("S2", "Ranking", ""), claim("S1", "Guide", ""), claim("S3", "Own results", "2 a map", "N")];
  const [farm] = buildData(tables({ sources, claims })).strategies;
  assert.deepEqual(farm.credits, [
    { creator: "Creator S1", url: "https://example.com/S3", figure: "2 a map" },
    { creator: "Creator S2", url: "https://example.com/S2", figure: "", shared: "ranking" },
  ]);
});

test("the generator refuses data the page must not publish", () => {
  assert.throws(() => buildData(tables({ claims: tables().claims.slice(0, 1) })), /two creators/);
  assert.throws(() => buildData(tables(master({ pick_1: "Eastern Knowledge" }))), /no passive Eastern Knowledge/);
  assert.throws(() => buildData(tables(master({ basis: "Full set" }))), /four picks/);
  assert.throws(() => buildData(tables(master({ pick_1: "", pick_2: "" }))), /doesn't fit 0 picks/);
  assert.throws(() => buildData(tables({ masters: [] })), /no Atlas Master entry/);
  assert.throws(() => buildData(tables(master({ source: "S9" }))), /unknown source/);
  assert.throws(() => buildData(tables({ master_passives: passives.slice(1) })), /11 passives/);
  assert.throws(() => toRecords("meta", "wrong,header\na,b\n"), /unexpected header/);
});

test("the published data keeps the same rules", () => {
  assert.equal(new Set(data.strategies.map((s) => s.id)).size, data.strategies.length);
  for (const s of data.strategies) {
    if ("SA".includes(s.tier)) assert.ok(s.credits.length >= 2, s.id);
    assert.ok(s.masters.length && s.guides.length, s.id);
    for (const setup of s.masters) {
      if (!setup.picks) continue;
      assert.ok(setup.picks.length <= 4, s.id);
      for (const pick of setup.picks) assert.ok(data.masters[setup.master].passives.some((p) => p.name === pick), pick);
    }
  }
});

test("the page shows every strategy and lights exactly the chosen passives", () => {
  const html = generateAtlasFarmingStrategies({}, "abc");
  for (const s of data.strategies) assert.equal(html.split(`id="afs-item-${s.id}"`).length, 2, s.id);
  const picks = data.strategies.flatMap((s) => s.masters).flatMap((setup) => setup.picks ?? []).length;
  assert.equal(html.match(/class="afs-node is-picked"/g).length, picks);
  const missing = data.strategies.flatMap((s) => s.credits).filter((credit) => !credit.figure).length;
  assert.equal(html.match(/class="afs-credits__none"/g).length, missing);
  assert.doesNotMatch(html, /undefined|\[object|0\.5 update/);
});

test("the nonce belongs to the request, not the cached markup", () => {
  assert.match(generateAtlasFarmingStrategies({}, "first"), /<style nonce="first">/);
  const second = generateAtlasFarmingStrategies({}, "second");
  assert.match(second, /<script nonce="second">/);
  assert.doesNotMatch(second, /nonce="first"/);
});
