/**
 * Rebuilds src/lib/atlas-farming-data.json from the Atlas farming research CSVs.
 *
 * ATLAS_FARMING_RESEARCH_ROOT points at a dated snapshot in the project library. Its csv/ folder is
 * written by the library's workbook builder: meta, strategies, setups, masters, master_passives,
 * tablets, trees, claims and sources. Edit the research there, not the JSON.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseCsvRows } from "./lib/csv.mjs";

const TIERS = ["S", "A", "B", "C", "F"];
const MASTER_TITLES = { Jado: "Jado's Spycraft", Doryani: "Doryani's Science", Hilda: "Hilda's Hunting" };
const BASES = ["Full set", "Named picks", "Our reading", "Master only", "None named", "Not used"];
// What a creator without a figure did share. Anything else, or no claim at all, is a setup source.
const SHARED = { "Own results": "run", "Own footage": "run", Measured: "run", Ranking: "ranking", Guide: "guide" };

const HEADERS = {
  meta: "key,value",
  strategies: "id,name,stage,proposed_tier,confidence,tier_0_5,bawloch_1_0,difficulty,investment,rating_basis,why,risk",
  setups: "id,master,waystone,tablets,where,how,sell,main_source,second_source",
  masters: "strategy_id,label,master,pick_1,pick_2,pick_3,pick_4,basis,source,note",
  master_passives: "master,row,column,name,effect",
  tablets: "strategy_id,label,count,tablet,required,extras,source",
  trees: "strategy_id,choices,source,tree_url",
  claims: "strategy_id,source,stance,evidence,counts,figure,claim",
  sources: "id,creator,title,type,published,url,read,note",
};

export function toRecords(name, text) {
  const [header, ...rows] = parseCsvRows(text).filter((row) => row.some((cell) => cell.trim()));
  if (header?.join(",") !== HEADERS[name]) throw new Error(`${name}.csv: unexpected header ${JSON.stringify(header)}`);
  return rows.map((row, index) => {
    if (row.length !== header.length) throw new Error(`${name}.csv row ${index + 2}: ${row.length} columns, expected ${header.length}`);
    return Object.fromEntries(header.map((key, i) => [key, row[i].trim()]));
  });
}

const list = (value) => value.split(" | ").map((part) => part.trim()).filter(Boolean);

export function buildData(tables) {
  const meta = Object.fromEntries(tables.meta.map((row) => [row.key, row.value]));
  for (const key of ["patch", "checked", "league"]) if (!meta[key]) throw new Error(`meta.csv is missing ${key}`);

  const sources = new Map(tables.sources.map((row) => [row.id, row]));
  const source = (id, where) => {
    const row = sources.get(id);
    if (!row) throw new Error(`${where}: unknown source ${JSON.stringify(id)}`);
    if (!row.url.startsWith("https://")) throw new Error(`Source ${id} needs an https link`);
    return { creator: row.creator, type: row.type, url: row.url };
  };

  const masters = {};
  for (const [name, title] of Object.entries(MASTER_TITLES)) {
    const passives = tables.master_passives
      .filter((row) => row.master === name)
      .sort((a, b) => a.row - b.row || a.column - b.column)
      .map((row) => ({ name: row.name, effect: row.effect }));
    if (passives.length !== 12) throw new Error(`${name} has ${passives.length} passives, expected 12`);
    masters[name] = { title, passives };
  }

  const setups = new Map(tables.setups.map((row) => [row.id, row]));
  const ids = new Set(tables.strategies.map((row) => row.id));
  for (const name of ["masters", "tablets", "trees", "claims"]) {
    for (const row of tables[name]) if (!ids.has(row.strategy_id)) throw new Error(`${name}.csv: unknown strategy ${row.strategy_id}`);
  }

  const strategies = tables.strategies.map((row) => {
    const { id } = row;
    const setup = setups.get(id);
    if (!setup) throw new Error(`${id} has no setup`);
    if (!TIERS.includes(row.proposed_tier)) throw new Error(`${id}: unknown tier ${row.proposed_tier}`);
    const [difficulty, investment] = [Number(row.difficulty), Number(row.investment)];
    for (const rating of [difficulty, investment]) {
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error(`${id}: ratings must be 1 to 5`);
    }
    for (const [key, value] of Object.entries({ name: row.name, stage: row.stage, why: row.why, risk: row.risk, waystone: setup.waystone, where: setup.where, how: setup.how, sell: setup.sell })) {
      if (!value) throw new Error(`${id} is missing ${key}`);
    }

    // One credit per creator: the claims that count, then anyone else whose setup is used. The figure can
    // come from any of the creator's claims on this strategy. Without one, the page says what they did share.
    const claims = tables.claims.filter((claim) => claim.strategy_id === id);
    const counted = claims.filter((claim) => claim.counts === "Y");
    const credits = [];
    const credit = (sourceId) => {
      const { creator, url } = source(sourceId, id);
      if (credits.some((entry) => entry.creator === creator)) return;
      const own = [...counted, ...claims].filter((claim) => source(claim.source, id).creator === creator);
      const result = own.find((claim) => claim.figure);
      credits.push(result
        ? { creator, url: source(result.source, id).url, figure: result.figure }
        : { creator, url, figure: "", shared: SHARED[own[0]?.evidence] ?? "setup" });
    };
    for (const claim of counted) credit(claim.source);
    if (["S", "A"].includes(row.proposed_tier) && credits.length < 2) throw new Error(`${id}: S and A need two creators`);

    const masterSetups = tables.masters.filter((entry) => entry.strategy_id === id).map((entry) => {
      const picks = [entry.pick_1, entry.pick_2, entry.pick_3, entry.pick_4].filter(Boolean);
      if (!BASES.includes(entry.basis)) throw new Error(`${id}: unknown basis ${entry.basis}`);
      if (["None named", "Not used"].includes(entry.basis)) return { label: entry.label, basis: entry.basis, note: entry.note };
      if (!masters[entry.master]) throw new Error(`${id}: unknown Atlas Master ${entry.master}`);
      if (!picks.length !== (entry.basis === "Master only")) throw new Error(`${id}: ${entry.basis} doesn't fit ${picks.length} picks`);
      const known = masters[entry.master].passives.map((passive) => passive.name);
      for (const pick of picks) if (!known.includes(pick)) throw new Error(`${id}: ${entry.master} has no passive ${pick}`);
      if (entry.basis === "Full set" && picks.length !== 4) throw new Error(`${id}: a full set needs four picks`);
      return { label: entry.label, master: entry.master, picks, basis: entry.basis, source: source(entry.source, id), note: entry.note };
    });
    if (!masterSetups.length) throw new Error(`${id} has no Atlas Master entry`);

    const tablets = tables.tablets.filter((entry) => entry.strategy_id === id).map((entry) => ({
      label: entry.label, count: Number(entry.count), name: entry.tablet, required: list(entry.required), extras: list(entry.extras),
    }));
    const treeRow = tables.trees.find((entry) => entry.strategy_id === id);
    if (treeRow?.tree_url && !treeRow.tree_url.startsWith("https://")) throw new Error(`${id}: tree link must be https`);

    const guides = [setup.main_source, setup.second_source].filter(Boolean).map((sourceId) => source(sourceId, id));
    for (const sourceId of [setup.main_source, setup.second_source]) if (sourceId) credit(sourceId);
    for (const entry of tables.masters) if (entry.strategy_id === id && entry.source && entry.basis !== "Our reading") credit(entry.source);
    credits.sort((a, b) => !a.figure - !b.figure);

    return {
      id, name: row.name, tier: row.proposed_tier, stage: row.stage, confidence: row.confidence, difficulty, investment,
      why: row.why, risk: row.risk, waystone: setup.waystone, where: setup.where, how: setup.how, sell: setup.sell,
      masters: masterSetups, tablets,
      tree: treeRow ? { choices: list(treeRow.choices), url: treeRow.tree_url } : null,
      guides, credits,
    };
  });
  strategies.sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));

  return {
    patch: meta.patch,
    checkedAt: meta.checked,
    league: meta.league,
    reviewSources: meta.review_sources ? list(meta.review_sources).map((id) => source(id, "review_sources")) : [],
    masters,
    strategies,
  };
}

async function main() {
  const root = process.env.ATLAS_FARMING_RESEARCH_ROOT;
  if (!root) throw new Error("Set ATLAS_FARMING_RESEARCH_ROOT to a snapshot folder that contains csv/");
  const tables = Object.fromEntries(await Promise.all(Object.keys(HEADERS).map(async (name) => (
    [name, toRecords(name, await fs.readFile(path.join(root, "csv", `${name}.csv`), "utf8"))]
  ))));
  const data = buildData(tables);
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const outputPath = path.join(repoRoot, "src", "lib", "atlas-farming-data.json");
  await fs.writeFile(outputPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  console.log(`Wrote ${data.strategies.length} strategies, checked ${data.checkedAt}, to ${path.relative(repoRoot, outputPath)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
