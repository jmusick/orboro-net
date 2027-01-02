import { nonceAttr } from "./csp.ts";
import { escapeHtml as esc } from "./html.ts";
import data from "./atlas-farming-data.json";

type Tier = "S" | "A" | "B" | "C" | "F";
type MasterName = keyof typeof data.masters;

interface Source {
  creator: string;
  type: string;
  url: string;
}

interface MasterSetup {
  label: string;
  basis: string;
  note: string;
  master?: string;
  picks?: string[];
  source?: Source;
}

interface Tablet {
  label: string;
  count: number;
  name: string;
  required: string[];
  extras: string[];
}

interface Strategy {
  id: string;
  name: string;
  tier: string;
  stage: string;
  confidence: string;
  difficulty: number;
  investment: number;
  why: string;
  risk: string;
  waystone: string;
  where: string;
  how: string;
  sell: string;
  masters: MasterSetup[];
  tablets: Tablet[];
  tree: { choices: string[]; url: string } | null;
  guides: Source[];
  credits: { creator: string; url: string; figure: string; shared?: string }[];
}

const STRATEGIES: Strategy[] = data.strategies;

const TIER_META: Record<Tier, { label: string; bg: string; border: string; text: string }> = {
  S: { label: "S Tier", bg: "#85e047", border: "#268e36", text: "#14330d" },
  A: { label: "A Tier", bg: "#e0d447", border: "#cfa91f", text: "#332c05" },
  B: { label: "B Tier", bg: "#e09a47", border: "#cb6b31", text: "#3a2408" },
  C: { label: "C Tier", bg: "#e04747", border: "#b0310f", text: "#ffffff" },
  F: { label: "F Tier", bg: "#43437d", border: "#362758", text: "#ffffff" },
};

const TIER_ORDER: Tier[] = ["S", "A", "B", "C", "F"];

// Our own emblems for the three Atlas Masters: Jado's horned mask, Doryani's eye, Hilda's bow.
const MASTER_EMBLEMS: Record<MasterName, string> = {
  Jado: `<path d="M5 4c0 5 2 7 5 8M27 4c0 5-2 7-5 8M10 12h12l-1 9-5 7-5-7z"/><path d="M12.5 17l2.5 1M19.5 17L17 18"/>`,
  Doryani: `<path d="M16 4l13 23H3z"/><path d="M9 20c4-5 10-5 14 0-4 4-10 4-14 0z"/><circle cx="16" cy="20" r="1.8"/>`,
  Hilda: `<path d="M9 4c12 3 16 12 14 24"/><path d="M9 4l14 24M5 27L24 8M24 8h-6M24 8v6"/>`,
};

// Shown under a source credit that has no figure for the farm.
const NO_RESULTS: Record<string, string> = {
  run: "No figures reported",
  ranking: "Ranking only",
  guide: "Guide only",
  setup: "Setup only",
};

const EXTERNAL = `target="_blank" rel="noopener"`;

function stars(kind: "Difficulty" | "Investment", n: number): string {
  const [filled, empty] = kind === "Difficulty" ? ["★", "☆"] : ["✦", "✧"];
  return `<span class="afs-stars${kind === "Investment" ? " afs-stars--investment" : ""}" role="img" aria-label="${kind} ${n} out of 5">${filled.repeat(n)}${empty.repeat(5 - n)}</span>`;
}

function block(title: string, body: string): string {
  return body ? `<div class="afs-block"><h4 class="afs-block__title">${title}</h4>${body}</div>` : "";
}

function bullets(items: string[]): string {
  return `<ul class="afs-notes">${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
}

function renderTablets(tablets: Tablet[]): string {
  const labels = [...new Set(tablets.map((t) => t.label))];
  return labels
    .map((label) => {
      const cards = tablets
        .filter((t) => t.label === label)
        .map(
          (t) =>
            `<div class="afs-tablet"><div class="afs-tablet__head"><span class="afs-tablet__name">${esc(t.name)}</span><span class="afs-tablet__count">×${t.count}</span></div>` +
            bullets(t.required) +
            (t.extras.length ? `<div class="afs-tablet__extras"><span>Good extras</span>${bullets(t.extras)}</div>` : "") +
            `</div>`,
        )
        .join("");
      return `<div class="afs-tabletset"><h5 class="afs-tabletset__label">${esc(label)}</h5><div class="afs-tablets">${cards}</div></div>`;
    })
    .join("");
}

function basisText(setup: MasterSetup, picks: string[]): string {
  const creator = esc(setup.source?.creator ?? "");
  if (setup.basis === "Our reading") return "Our suggestion from the passive's text. No creator names a master for this farm.";
  const link = setup.source ? `<a href="${esc(setup.source.url)}" ${EXTERNAL}>${creator}</a>` : "";
  if (setup.basis === "Full set") return `All four picks from ${link}.`;
  if (!picks.length) return `${link} names the master but not the passives, so all four are your choice.`;
  const open = 4 - picks.length;
  return `${link} names ${picks.length} of 4 picks. The other ${open === 1 ? "slot is" : `${open} slots are`} your choice.`;
}

function renderMaster(setup: MasterSetup): string {
  if (!setup.master || !setup.picks) {
    return `<section class="afs-master afs-master--none"><h5 class="afs-master__name">${esc(setup.label)}</h5><p class="afs-master__note">${esc(setup.note)}</p></section>`;
  }
  const name = setup.master as MasterName;
  const picks = setup.picks;
  const { title, passives } = data.masters[name];
  // The grid matches the in-game panel: four rows of three. The list below carries the same picks for screen readers.
  const cells = passives
    .map((p) => `<span class="afs-node${picks.includes(p.name) ? " is-picked" : ""}">${esc(p.name)}</span>`)
    .join("");
  const effects = passives
    .filter((p) => picks.includes(p.name))
    .map((p) => `<div><dt>${esc(p.name)}</dt><dd>${esc(p.effect)}</dd></div>`)
    .join("");
  return (
    `<section class="afs-master">` +
    `<div class="afs-master__head"><svg class="afs-master__emblem" viewBox="0 0 32 32" aria-hidden="true">${MASTER_EMBLEMS[name]}</svg>` +
    `<div><h5 class="afs-master__name">${esc(title)}</h5><div class="afs-master__label">${esc(setup.label)}</div></div></div>` +
    (picks.length ? `<div class="afs-nodes" aria-hidden="true">${cells}</div><dl class="afs-picks">${effects}</dl>` : "") +
    `<p class="afs-master__note">${esc(setup.note)}</p>` +
    `<p class="afs-master__basis">${basisText(setup, picks)}</p>` +
    `</section>`
  );
}

function renderBody(s: Strategy): string {
  const links = s.guides.map((g) => ({ label: `${g.type} by ${g.creator}`, url: g.url }));
  if (s.tree?.url) links.push({ label: "Full Atlas tree", url: s.tree.url });
  const linkRow = links.map((l) => `<a class="afs-linkchip" href="${esc(l.url)}" ${EXTERNAL}>${esc(l.label)}</a>`).join("");
  const text = (value: string) => `<p class="afs-text">${esc(value)}</p>`;
  const credits = s.credits
    .map((c) => `<li><a href="${esc(c.url)}" ${EXTERNAL}>${esc(c.creator)}</a>${c.figure ? `<span>${esc(c.figure)}</span>` : `<span class="afs-credits__none">${NO_RESULTS[c.shared ?? "run"]}</span>`}</li>`)
    .join("");

  return (
    `<div class="afs-body-inner">` +
    `<div class="afs-callouts">` +
    `<div class="ui-callout afs-callout"><span class="afs-callout__label">Why it's here</span>${esc(s.why)}</div>` +
    `<div class="ui-callout afs-callout"><span class="afs-callout__label">Main risk</span>${esc(s.risk)}</div>` +
    `</div>` +
    `<div class="afs-linkrow">${linkRow}</div>` +
    `<div class="afs-detail-grid"><div class="afs-detail-main">` +
    block("Waystone", text(s.waystone)) +
    block("Tablets", s.tablets.length ? renderTablets(s.tablets) : text("None.")) +
    block("Map targets", text(s.where)) +
    block("How to run it", text(s.how)) +
    block("What to sell", text(s.sell)) +
    block("Atlas tree choices", s.tree ? bullets(s.tree.choices) : "") +
    `</div><div class="afs-detail-side"><h4 class="afs-block__title">Atlas Master</h4>${s.masters.map(renderMaster).join("")}</div></div>` +
    block("Sources and results", `<ul class="afs-credits">${credits}</ul>`) +
    `</div>`
  );
}

function renderAccordionItem(s: Strategy): string {
  const bodyId = `afs-body-${s.id}`;
  const masters = [...new Set(s.masters.map((m) => m.master).filter(Boolean))].join(" or ");
  return (
    `<div class="afs-item" id="afs-item-${s.id}" data-tier="${s.tier}">` +
    `<button type="button" class="afs-item__summary" aria-expanded="false" aria-controls="${bodyId}">` +
    `<span class="afs-item__tier">${s.tier}</span>` +
    `<span class="afs-item__name">${esc(s.name)}</span>` +
    `<span class="afs-item__facts">` +
    `<span class="afs-tag afs-tag--stage">${esc(s.stage)}</span>` +
    (masters ? `<span class="afs-tag" title="Atlas Master">${esc(masters)}</span>` : "") +
    `${stars("Difficulty", s.difficulty)}${stars("Investment", s.investment)}</span>` +
    `<span class="afs-item__chevron" aria-hidden="true">▾</span>` +
    `</button>` +
    `<div class="afs-item__body" id="${bodyId}" hidden>${renderBody(s)}</div>` +
    `</div>`
  );
}

function renderTierRow(tier: Tier): string {
  const chips = STRATEGIES.filter((s) => s.tier === tier)
    .map((s) => `<button type="button" class="afs-chip" data-target="afs-item-${s.id}">${esc(s.name)}</button>`)
    .join("");
  return `<div class="afs-tierrow" data-tier="${tier}"><div class="afs-tierrow__label">${TIER_META[tier].label}</div><div class="afs-tierrow__chips">${chips}</div></div>`;
}

const CSS = `
${TIER_ORDER.map((tier) => { const meta = TIER_META[tier]; return `#afs-root [data-tier="${tier}"]{--tier-bg:${meta.bg};--tier-border:${meta.border};--tier-color:${meta.text};}`; }).join("\n")}
#afs-root{margin:0;}
#afs-root *{box-sizing:border-box;}
#afs-root h2{margin:0 0 1rem;font-family:var(--font-display);font-size:clamp(1.3rem,2.2vw,1.7rem);font-weight:600;line-height:1.2;}

#afs-root .afs-tierlist{display:flex;flex-direction:column;gap:.5rem;margin-bottom:1.5rem;}
#afs-root .afs-tierrow{display:flex;align-items:stretch;gap:.6rem;border:1px solid var(--line);border-radius:var(--r-lg);overflow:hidden;background:var(--surface);}
#afs-root .afs-tierrow__label{background:var(--tier-border);flex:0 0 4.5rem;display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:600;font-size:.85rem;color:#fff;text-align:center;padding:.5rem .25rem;}
#afs-root .afs-tierrow__chips{flex:1;display:flex;flex-wrap:wrap;gap:.4rem;padding:.6rem;align-content:center;}
#afs-root .afs-chip{min-height:44px;background:var(--tier-bg);border:1px solid var(--tier-border);color:var(--tier-color);border-radius:var(--r-sm);padding:.4rem .7rem;font:inherit;font-size:.85rem;font-weight:600;cursor:pointer;transition:border-color var(--transition-fast);line-height:1.2;text-align:left;}
#afs-root .afs-chip:hover{border-color:var(--accent);}

#afs-root .afs-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.6rem 1.5rem;margin-bottom:.75rem;}
#afs-root .afs-legend{display:flex;flex-wrap:wrap;gap:.35rem 1.5rem;font-size:.85rem;color:var(--muted);}
#afs-root .afs-legend>span{display:flex;align-items:center;gap:.5rem;}
#afs-root .afs-toolbar{display:flex;gap:.5rem;}
#afs-root .afs-toolbtn{min-height:44px;color:var(--muted);padding:.35rem .8rem;cursor:pointer;font-size:.85rem;transition:color var(--transition-fast),border-color var(--transition-fast);}
#afs-root .afs-toolbtn:hover{color:var(--text);border-color:var(--muted);}
#afs-root .afs-stars{font-size:1rem;line-height:1;letter-spacing:.08rem;color:var(--accent);white-space:nowrap;}
#afs-root .afs-stars--investment{color:var(--accent-2);}

#afs-root .afs-list{display:flex;flex-direction:column;gap:.5rem;}
#afs-root .afs-item{border:1px solid var(--line);border-radius:var(--r-md);background:var(--surface);overflow:hidden;scroll-margin-top:1rem;}
#afs-root .afs-item:has(.afs-item__summary[aria-expanded="true"]){border-color:var(--line-strong);}
#afs-root .afs-item__summary{width:100%;min-height:44px;background:none;border:none;margin:0;font:inherit;color:inherit;text-align:left;cursor:pointer;display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:.4rem .75rem;padding:.65rem .8rem;}
#afs-root .afs-item__summary:focus-visible{outline-offset:-3px;}
#afs-root .afs-item__tier{width:1.9rem;height:1.9rem;display:flex;align-items:center;justify-content:center;background:var(--tier-bg);border:1px solid var(--tier-border);color:var(--tier-color);border-radius:var(--r-sm);font-weight:800;font-size:.85rem;}
#afs-root .afs-item__name{font-weight:700;font-size:1rem;color:var(--text);}
#afs-root .afs-item__facts{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .75rem;}
#afs-root .afs-tag{font-size:.8rem;color:var(--muted);border:1px solid var(--line);border-radius:var(--r-sm);padding:.15rem .5rem;white-space:nowrap;}
#afs-root .afs-tag--stage{color:var(--text-soft);background:var(--surface-2);}
#afs-root .afs-item__chevron{color:var(--muted);transition:transform var(--transition-fast);}
#afs-root .afs-item__summary[aria-expanded="true"] .afs-item__chevron{transform:rotate(180deg);}
#afs-root .afs-item__body{border-top:1px solid var(--line);padding:1rem;}
#afs-root .afs-body-inner{display:flex;flex-direction:column;gap:1rem;}

#afs-root .afs-callouts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,20rem),1fr));gap:.6rem;}
#afs-root .afs-callout{margin:0;padding:.7rem .85rem;font-size:.9rem;line-height:1.5;color:var(--text);}
#afs-root .afs-callout__label{display:block;font-size:.85rem;font-weight:700;color:var(--text-soft);margin-bottom:.2rem;}
#afs-root .afs-linkrow{display:flex;flex-wrap:wrap;gap:.4rem;}
#afs-root .afs-linkchip{display:inline-flex;align-items:center;min-height:44px;font-size:.85rem;color:var(--accent);border:1px solid rgb(from var(--accent) r g b / .35);border-radius:var(--r-sm);padding:.25rem .75rem;text-decoration:none;transition:background var(--transition-fast);}
#afs-root .afs-linkchip:hover{background:rgb(from var(--accent) r g b / .08);}

#afs-root .afs-detail-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,26rem);gap:1.5rem;align-items:start;}
#afs-root .afs-detail-main{display:flex;flex-direction:column;gap:1rem;min-width:0;}
#afs-root .afs-detail-side{display:flex;flex-direction:column;gap:.75rem;min-width:0;}
#afs-root .afs-detail-side>.afs-block__title{margin-bottom:-.25rem;}
#afs-root .afs-block__title{margin:0 0 .4rem;font-family:var(--font-ui);font-size:.9rem;font-weight:700;line-height:1.3;color:var(--text-soft);}
#afs-root .afs-text{margin:0;font-size:.9rem;line-height:1.55;color:var(--text);max-width:65ch;}
#afs-root .afs-notes{margin:0;padding:0 0 0 1.1rem;font-size:.9rem;line-height:1.5;color:var(--text);}
#afs-root .afs-notes li{margin:0;}
#afs-root .afs-notes li::marker{color:var(--muted);}

#afs-root .afs-tabletset+.afs-tabletset{margin-top:.75rem;}
#afs-root .afs-tabletset__label{margin:0 0 .35rem;font-family:var(--font-ui);font-size:.85rem;font-weight:500;color:var(--muted);}
#afs-root .afs-tablets{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr));gap:.5rem;}
#afs-root .afs-tablet{background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-sm);padding:.6rem .75rem;}
#afs-root .afs-tablet__head{display:flex;justify-content:space-between;gap:.75rem;margin-bottom:.25rem;font-size:.9rem;font-weight:700;color:var(--text);}
#afs-root .afs-tablet__count{color:var(--accent);}
#afs-root .afs-tablet .afs-notes{font-size:.85rem;}
#afs-root .afs-tablet__extras{margin-top:.45rem;font-size:.8rem;color:var(--muted);}
#afs-root .afs-tablet__extras .afs-notes{color:var(--text-soft);}

#afs-root .afs-master{background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-md);padding:.85rem;}
#afs-root .afs-master__head{display:flex;align-items:center;gap:.65rem;margin-bottom:.7rem;}
#afs-root .afs-master__emblem{flex:none;width:2.25rem;height:2.25rem;fill:none;stroke:var(--game-poe);stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;}
#afs-root .afs-master__name{margin:0;font-family:var(--font-display);font-size:.95rem;font-weight:600;line-height:1.3;color:var(--text);}
#afs-root .afs-master__label{font-size:.85rem;color:var(--muted);}
#afs-root .afs-nodes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.35rem;}
#afs-root .afs-node{display:flex;align-items:center;justify-content:center;min-height:3rem;padding:.3rem;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--bg);color:var(--muted);font-size:.75rem;line-height:1.2;text-align:center;}
#afs-root .afs-node.is-picked{background:var(--game-poe);border-color:var(--game-poe);color:var(--accent-ink);font-weight:700;}
#afs-root .afs-picks{margin:.8rem 0 0;display:grid;gap:.5rem;font-size:.85rem;line-height:1.45;}
#afs-root .afs-picks dt{font-weight:700;color:var(--text);}
#afs-root .afs-picks dd{margin:0;color:var(--text-soft);}
#afs-root .afs-master__note{margin:.75rem 0 0;padding-top:.65rem;border-top:1px solid var(--line);font-size:.85rem;line-height:1.5;color:var(--text);}
#afs-root .afs-master__basis{margin:.4rem 0 0;font-size:.8rem;line-height:1.45;color:var(--muted);}
#afs-root .afs-master--none .afs-master__note{margin-top:.3rem;padding-top:0;border-top:0;}

#afs-root .afs-credits{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,17rem),1fr));gap:.5rem 1.5rem;font-size:.85rem;line-height:1.45;}
#afs-root .afs-credits li{margin:0;display:flex;flex-direction:column;}
#afs-root .afs-credits span{color:var(--text-soft);}
#afs-root .afs-credits .afs-credits__none{color:var(--muted);font-style:italic;}
#afs-root .afs-foot{margin:1rem 0 0;font-size:.85rem;line-height:1.55;color:var(--muted);max-width:75ch;}

@media(max-width:860px){
  #afs-root .afs-detail-grid{grid-template-columns:minmax(0,1fr);}
}
@media(max-width:640px){
  #afs-root .afs-tierrow{flex-direction:column;gap:0;}
  #afs-root .afs-tierrow__label{flex:none;padding:.35rem;}
  #afs-root .afs-item__summary{grid-template-columns:auto minmax(0,1fr) auto;}
  #afs-root .afs-item__facts{grid-column:1/-1;grid-row:2;}
  #afs-root .afs-item__body{padding:.75rem;}
}
`.trim();

const JS = `
(function(){
  function setOpen(item,open){
    if(!item)return;
    var btn=item.querySelector('.afs-item__summary');
    var body=item.querySelector('.afs-item__body');
    if(!btn||!body)return;
    btn.setAttribute('aria-expanded',open?'true':'false');
    body.hidden=!open;
  }
  function init(){
    var root=document.getElementById('afs-root');
    if(!root||root.dataset.afsInit)return;
    root.dataset.afsInit='1';
    root.querySelectorAll('.afs-item__summary').forEach(function(btn){
      btn.addEventListener('click',function(){
        var item=btn.closest('.afs-item');
        var expanded=btn.getAttribute('aria-expanded')==='true';
        setOpen(item,!expanded);
      });
    });
    root.querySelectorAll('.afs-chip').forEach(function(chip){
      chip.addEventListener('click',function(){
        var target=document.getElementById(this.dataset.target);
        if(!target)return;
        setOpen(target,true);
        target.scrollIntoView({behavior:'smooth',block:'start'});
      });
    });
    var expandBtn=document.getElementById('afs-expand-all');
    var collapseBtn=document.getElementById('afs-collapse-all');
    if(expandBtn){expandBtn.addEventListener('click',function(){
      root.querySelectorAll('.afs-item').forEach(function(item){setOpen(item,true);});
    });}
    if(collapseBtn){collapseBtn.addEventListener('click',function(){
      root.querySelectorAll('.afs-item').forEach(function(item){setOpen(item,false);});
    });}
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',init);
  } else {
    init();
  }
  document.addEventListener('astro:page-load',init);
})();
  `.trim();

const checkedDate = new Date(`${data.checkedAt}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
const reviewLinks = data.reviewSources.map((source) =>
  `<a href="${esc(source.url)}" ${EXTERNAL}>${esc(source.creator)}’s ${esc(source.type.toLowerCase())}</a>`
).join(" and ");

const BODY =
  `<h2>Path of Exile 2 1.0 currency farming tier list</h2>` +
  `<p>The best currency farms in patch 1.0, ranked S to F for softcore trade. Pick a strategy to see its Atlas Master, waystone, tablets, map targets and the evidence behind its tier.</p>` +
  (reviewLinks ? `<p class="afs-foot">This update draws on ${reviewLinks} alongside firsthand runs and trade prices.</p>` : "") +
  `<div class="afs-tierlist">${TIER_ORDER.map(renderTierRow).join("")}</div>` +
  `<div class="afs-bar"><div class="afs-legend">` +
  `<span>${stars("Difficulty", 3)} Difficulty: more stars are harder to run</span>` +
  `<span>${stars("Investment", 3)} Investment: more stars cost more to start</span>` +
  `</div><div class="afs-toolbar">` +
  `<button type="button" class="ui-action afs-toolbtn" id="afs-expand-all">Expand all</button>` +
  `<button type="button" class="ui-action afs-toolbtn" id="afs-collapse-all">Collapse all</button>` +
  `</div></div>` +
  `<div class="afs-list">${STRATEGIES.map(renderAccordionItem).join("")}</div>` +
  `<p class="afs-foot">Checked ${checkedDate} on patch ${esc(data.patch)}, in ${esc(data.league)}. Prices move daily. S and A need 1.0 results, footage or rankings from at least two independent people. The sources include creator guides and first-person Reddit reports. Figures marked as claimed are self-reported without a tracked sample.</p>`;

export function generateAtlasFarmingStrategies(_attrs: Record<string, string>, nonce?: string): string {
  return `<div id="afs-root"><style${nonceAttr(nonce)}>${CSS}</style>${BODY}<script${nonceAttr(nonce)}>${JS}</script></div>`;
}
