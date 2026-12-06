# Game hub network: per-game subdomain hubs around orboro.net

2026-12-05 · Draft · Written from an interview with the user

## Problem and why

orboro.net mixes a personal blog with a growing set of game tools for World of Warcraft and Path of Exile 2, and Fallout 76 tools are coming. Every tool is a shortcode widget on a CMS page in one Worker, which limits how big a tool can grow. Every game also shares one look and one navigation, so someone who only plays WoW has to dig through everything else.

The network gives each game its own hub on its own subdomain (`wow.orboro.net`, `poe.orboro.net`, `fo76.orboro.net`), built in its own repo and deployed as its own Worker. That gives three things:

- **Room for bigger apps**, with their own data and bindings.
- **An individual look per game.**
- **A focused place for visitors who care about one game.**

orboro.net stays the network's main site: the blog, comments, member accounts and the launcher homepage. It becomes the shared sign-in for every hub ([#103](https://github.com/jmusick/orboro-net/issues/103)).

A good result is three hubs that each feel like their own site, existing tools moved over with no lost search traffic and no dead links, and orboro.net still showcasing the tools.

## Goals

- `wow.orboro.net`, `poe.orboro.net` and `fo76.orboro.net` are live. Each is an Astro 7 site on its own Worker, in its own repo (`jmusick/orboro-wow`, `jmusick/orboro-poe`, `jmusick/orboro-fo76`).
- Every WoW and PoE 2 tool on orboro.net today runs on its hub, keeping its current slug at the hub root:
  - WoW: Assisted Combat Analysis, the Midnight S2 M+ interrupt cheat sheet, the Spell Queue Window simulator, Useful WoW Links.
  - PoE 2: Atlas Farming Strategies, the Expedition Rumours cheat sheet, Useful POE2 Links.
- Every old URL returns exactly one 301 to its new home. This covers each moved tool page (`/pages/<slug>` goes to `<hub>/<slug>`) and the two hub pages (`/pages/world-of-warcraft` and `/pages/path-of-exile-ii` go to the hub home). A test proves it.
- Within about 8 weeks of each game's move, the moved tools' combined Google Search Console clicks are back to their level before the move. The baseline is recorded before the move.
- A shared package, `orboro-kit`, supplies the base that orboro.net and every hub use:
  - design tokens and fonts
  - the layout shell
  - the slim network bar
  - the consent banner and analytics loader
  - the security header and CSP middleware
- One consent choice covers every orboro.net site.
- orboro.net's homepage "Your toolkit", `/tools` and the Gaming menu list hub tools from each hub's manifest and link out to the hubs.

**Non-goals**

- **Moving blog posts.** The 10 WoW and 5 PoE 2 posts, and every future game post, stay on the orboro.net blog.
- **A CMS on the hubs.** Hub pages are Markdown/Astro in the hub repo and change by commit.
- **Comments on hubs.** These will be a later spec built on #103.
- **Shared sign-in itself.** That's #103. This spec only leaves a place for it in the network bar.
- **Redesigning the fo76 price guide.** Its features, data and API come from its own spec in the price-scout repo. This spec only fixes how it is built: on the fo76 hub, in Astro on the kit (D30).
- **Hubs for other games.** Grim Dawn and Enshrouded stay on orboro.net.
- **Any stack other than Astro on Workers** for a hub. A bigger app uses islands inside Astro.
- **Per-hub analytics properties.**
- **Fully bespoke hub designs** that share only the auth client.

**Anti-goals**

- Moved tools lose search ranking that doesn't come back, or an old link (bookmarks, Reddit or Discord posts, search results) ends in a 404 or a redirect chain.
- A hub's outage or bad manifest breaks or slows orboro.net's homepage, `/tools` or navigation.
- A hub ships with weaker security than orboro.net: no CSP nonce, missing headers, or a consent banner that loads GA before acceptance.
- Hubs drift until they no longer feel like one network: different consent behavior, a missing network bar, or token values copied by hand.

## Users and scenarios

There are two kinds of visitor: one who plays a single game and comes for its tools, and one who reads the blog and finds tools from it. There is one maintainer, JD, who builds and ships everything.

### Old links land on the moved tool (priority 1)

Every link to a moved tool, from search, a bookmark or a forum post, keeps working.

- **Given** the Spell Queue Window simulator has moved, **when** someone opens `orboro.net/pages/spell-queue-window-simulator`, **then** they get one 301 to `wow.orboro.net/spell-queue-window-simulator`, with any query string carried over.
- **Given** the WoW move is done, **when** someone opens `orboro.net/pages/world-of-warcraft`, **then** they get one 301 to `wow.orboro.net/`.
- **Given** a tool hasn't moved yet, **when** someone opens its orboro.net URL, **then** it renders on orboro.net as it does today.

### A visitor uses a game hub (priority 1)

- **Given** someone opens `wow.orboro.net/`, **then** they see, in order:
  - the WoW-themed hero with a short intro
  - every WoW tool as an art-backed tile
  - the latest WoW posts from orboro.net, linking to the blog
  - the slim network bar above the hub's header, linking to orboro.net and the other hubs
- **Given** orboro.net's posts API is unreachable, **when** the hub home renders, **then** the posts section is left out and the rest of the page renders normally.
- **Given** a visitor is on a tool page on the hub, **then** the tool works as it did on orboro.net. That includes server-rendered content for crawlers, behavior that survives navigation, and the same data.

### orboro.net keeps showcasing hub tools (priority 2)

- **Given** WoW's manifest marks two tools as featured, **when** someone opens the orboro.net homepage, **then** "Your toolkit" shows them, ordered WoW, then PoE, then fo76, then other, linking to the hub URLs.
- **Given** a new tool is added to a hub's manifest and deployed, **then** it appears in orboro.net's `/tools` and under that hub in the Gaming menu once the manifest cache expires, with no orboro-net commit.
- **Given** a hub is down or its manifest fails validation, **then** orboro.net uses the last good cached copy. With no cached copy, it leaves that hub's tiles and menu entries out, and the page still renders.

### One consent choice across the network (priority 2)

- **Given** a first-time visitor accepts analytics on `wow.orboro.net`, **when** they open `orboro.net` or `poe.orboro.net`, **then** no banner appears and GA loads under the same property.
- **Given** a visitor withdraws consent through Cookie preferences on any site, **then** the shared choice is cleared, GA cookies are removed from the host and parent domains, and no site loads GA until they accept again.
- **Given** a returning visitor has a saved choice in orboro.net's localStorage from before this change, **then** that choice carries over to the shared cookie once, and they aren't asked again.

### Moving between sites (priority 3)

- **Given** someone is on any hub or on orboro.net, **then** the network bar shows orboro.net and every hub that's live in the site's pinned kit version, with the current site marked. A hub that isn't live yet doesn't appear (D29).
- **Given** the WoW hub has just launched, **when** a site bumps to the kit release that marks WoW as live, **then** that site's bar lists WoW. Sites still on the older pin don't list it yet.
- **Given** #103 has shipped, **then** the network bar shows Sign in or the member's account on every site. Before #103, the bar has no account area.

### Updating the kit (priority 3)

- **Given** JD changes a token or the consent banner in `orboro-kit` and tags a release, **when** a site bumps its pinned version, **then** that site picks up the change. Sites that haven't bumped keep the older version.

## Decisions

| # | Decision | Why | Decided by |
| --- | --- | --- | --- |
| D1 | Each hub is on its own subdomain, in its own repo (`orboro-<game>`) and on its own Worker. | Room for bigger apps with their own data, an individual look and a single-game focus. | user |
| D2 | Every WoW and PoE 2 tool moves to its hub, with 301s from the old URLs. | Each hub opens with its game's whole toolkit, and tools for one game aren't split across two sites. | user |
| D3 | Game posts stay on the orboro.net blog. Hubs show their game's latest posts from the existing by-category posts API. | One CMS, one feed, and comments that already work. | user |
| D4 | Hub pages are Markdown/Astro in the hub repo, with no CMS on the hubs. | A single author, and prose ships with the code it describes. | user |
| D5 | `orboro-kit` supplies the shared base. Each hub overrides tokens (accent, surfaces, display font), uses its own artwork and can add its own components. | A distinct look per game on a shared layout, with shared accessibility and security standards. | user |
| D6 | Order: kit first (with orboro.net adopting it), then the fo76 hub with its price guide (D30), then the WoW move, then the PoE move. No deadline. | fo76 tests the kit with nothing to migrate. WoW has the most tools and posts. | user |
| D7 | Moved tools keep their slugs at the hub root, so `/pages/x` redirects to `<hub>/x`. The hub home is at `/`. | A mechanical redirect map. | user |
| D8 | Hubs launch without comments. Existing threads stay in D1. | Keeps the migration from waiting on #103 plus cross-site comments. | user |
| D9 | Each hub publishes `tools.json`, which also marks its featured tools and their order. orboro.net builds "Your toolkit", `/tools` and the Gaming menu's hub entries from those files. | Each hub owns its tool list, and a new tool needs no orboro-net change. | user |
| D10 | A slim network bar from the kit sits above every site's own header: the orboro.net mark, a hub switcher, and the account area once #103 lands. | Ties the network together without diluting each hub's focus. | user |
| D11 | The Path of Exile hub is `poe.orboro.net`, in the repo `orboro-poe`. | Still fits if PoE 1 is covered later, or once players stop saying "PoE 2". | user |
| D12 | One GA property covers every host, reported by hostname. | GA's cookie already sits on orboro.net, so a visitor who crosses sites counts once. | user |
| D13 | Every hub is Astro 7 with server output on a Cloudflare Worker. | The kit can ship real components and middleware. | user |
| D14 | One consent choice, stored in a cookie on `Domain=orboro.net`, covers every site. The banner says it applies across the network. | Visitors answer once, and withdrawing applies everywhere. | user |
| D15 | orboro.net adopts the kit for the shared pieces (tokens, fonts, consent, network bar, security middleware) and keeps its own components. | One source for everything that has to match across sites. | user |
| D16 | Success means no lost search traffic (clicks recover within about 8 weeks of each move) and no dead links (exactly one 301 per old URL, proven by a test). | | user |
| D17 | The kit is installed as a git dependency pinned to a tag (`github:jmusick/orboro-kit#vX.Y.Z`). | GitHub Packages would need an auth token in Workers Builds. The lockfile records the commit. This only works with no credentials because the kit is public (D31). | agent |
| D18 | Grim Dawn and Enshrouded stay on orboro.net with no hub. | Neither has tools that need room, and JD didn't name them as hubs. | agent |
| D19 | Redirects come from a versioned map in orboro-net middleware, checked before any page lookup and covered by a test. Cloudflare Bulk Redirects is not used. | The map can be reviewed and tested in the repo, and dashboard rules can't be seen from source. | agent |
| D20 | A moved tool's D1 row is set to draft rather than deleted. Its code, shortcode registration and data generator are removed from orboro-net once its redirect is live. | Keeps comments and history, while draft status takes it out of the nav, `/tools` and the sitemap. | agent |
| D21 | Before each redirect is switched on, each tool is checked on the hub's Workers preview URL against the orboro.net version. | Parity is proven before any traffic moves. | agent |
| D22 | orboro.net reads each hub's manifest through a service binding to that hub's Worker. Hubs read orboro.net's posts API through a service binding to `orboro-net`, the same binding #103 extends with `MemberAuth`. `tools.json` is also served publicly. | Avoids public-internet round trips between Workers on the same zone. | agent |
| D23 | Manifest data is validated and cached by orboro.net with the Workers Cache API, the same way bookmark data is today (schema, size caps, https URLs only, short timeout). A failure falls back to the last good copy, then to leaving that hub out. Never a 500. | A hub can't break or slow orboro.net. | agent |
| D24 | Each hub repo uses the shared `jmusick/ci` workflows and its own project library folder for research inputs. The data generators and their inputs move with their tools. | Matches orboro-net, and keeps each tool's pipeline with its code. | agent |
| D25 | Each hub builds its own sitemap, canonical URLs, robots rules and structured data from kit helpers. The orboro.net sitemap drops moved pages through their draft status. | Each hub is indexed as its own site. | agent |
| D26 | fo76 gets a `--game-fo76` tone on orboro.net, alongside `--game-wow` and `--game-poe`, used the same way: topic chips, tiles, kickers and banners only. | fo76 tiles and posts get their own color, inside the existing design rules. | agent |
| D27 | Search traffic is tracked in a Search Console Domain property for orboro.net, which covers every subdomain. A 28-day click baseline per moved URL is recorded just before each game's move. | One verification for every site, and a fixed number to compare against. | agent |
| D28 | `/category/world-of-warcraft` and the other category pages stay on orboro.net. The links that point to hubs (the `GAME_HUBS` entries and the related-tools block at the end of posts) go to the hub home and the hub's tool URLs. | Category pages list blog posts, which stay. | agent |

| D29 | The network bar's hub list is hardcoded in the kit, and each hub has a live flag. The bar shows only live hubs. Launching a hub means a kit release, and each site bumps its pin. | No runtime fetching just to draw a header, at the cost of a kit release about three times in total. | user |
| D30 | The fo76 hub launches with the price guide as its first tool. The fo76 phase sets up the single Worker the price-scout spec describes (landing page at `/`, `/prices`, the API under `/api/prices/`, and its D1), built in Astro on the kit. `/prices` is the first entry in fo76's `tools.json`. fo76 appears in the network bar and on orboro.net only once `/prices` works. | No empty hub and no unlisted mode. This settles the framework choice the price-scout spec left open (Astro, not React+Vite). | user |
| D31 | `jmusick/orboro-kit` is a public repo. | Workers Builds and CI install it with no credentials. Its security middleware is already public in orboro-net. | user |

`user` means JD chose it in the interview. `agent` means the interviewer made the call, so check those first.

### Manifest shape

```json
{
  "hub": "wow",
  "title": "World of Warcraft",
  "home": "https://wow.orboro.net/",
  "tools": [
    {
      "slug": "spell-queue-window-simulator",
      "title": "Spell Queue Window Guide",
      "url": "https://wow.orboro.net/spell-queue-window-simulator",
      "description": "One or two sentences for tiles and /tools.",
      "image": "https://wow.orboro.net/images/tools/spell-queue.webp",
      "featured": true,
      "order": 2
    }
  ]
}
```

`order` sorts tools within the hub, and `featured` picks the homepage tiles. Field names and limits can change during the build, but the manifest must carry each tool's title, description, URL, artwork, featured flag and order.

### Shared consent cookie

The choice moves from per-site localStorage to one cookie, `orboro_consent`, with:

- `Domain=orboro.net`, `Path=/`, `Secure` and `SameSite=Lax`
- no `HttpOnly`, because the banner script reads it
- a one-year lifetime
- a value of `granted` or `denied`, plus a version so the banner can ask again if its wording changes materially

Everything else in the existing consent rules stays as it is: GA loads only after acceptance, page views are sent manually, `page_location` has no query string, and admin and auth routes are excluded.

## Approaches considered

- **Separate repos with a shared kit (picked).** Each hub deploys, versions and tracks issues on its own, which fits orboro-net's existing release line and CI and the existing `orboro-fo76` repo.
- **A monorepo with workspaces.** It would make shared changes atomic, but it means restructuring orboro-net and mixing release tags and per-repo workflows. Rejected.
- **One Worker serving every subdomain by Host header.** It would share the CMS, but each subdomain would still need its own sign-in, plus per-host canonical URLs and CSP handling. It would also give up the room for bigger apps. Rejected.

## Constraints

- **Stack:** Astro 7 with server output on Cloudflare Workers, with Workers Builds deploying from GitHub `main`. Node and npm versions follow orboro-net.
- **orboro-net's conventions carry over to every hub and to the kit:**
  - an enforced CSP with per-request nonces and no `'unsafe-inline'`
  - no inline style attributes
  - no font CDN
  - scripts that survive View Transitions
  - server-rendered widget content
  - the dependency release-age policy
  - the Launcher design rules, themed per hub
- **CI:** the `jmusick/ci` shared workflows, with no deploy credentials in CI.
- **The sign-in boundary:** hubs never get the `orboro-db` binding. The only way into member data is the #103 RPC. Admin auth stays on orboro.net only.
- **Migration order:** a D1 migration goes local, then remote, before any code that reads it is deployed. Content changes to orboro.net, such as setting moved rows to draft, go in re-runnable seed scripts.
- **One maintainer:** each phase has to ship and settle before the next starts.

## Edge cases and failures

- **The manifest is unreachable, slow, too large or malformed:** orboro.net uses the last good cached copy, or leaves that hub out. Each failure is logged once per cache period.
- **A manifest entry has a non-https URL or image, or links outside its own hub:** that entry is dropped, and the rest of the manifest is used.
- **Two hubs' manifests give featured tools the same `order`:** hub order (WoW, then PoE, then fo76) decides first, then `order`, then title.
- **The posts API is down or returns nothing for a hub's category:** the hub home leaves out the posts section.
- **A redirect is requested for a tool whose hub version isn't live:** it can't be. A tool's redirect entry is added only in the release that follows its parity check (D21).
- **An old URL has a trailing slash, different capitalization or a query string:** it still gets one 301 to the canonical hub URL, with the query string kept.
- **An old URL already redirects to another old URL:** the map points it at the final hub URL, so there's never a chain.
- **A moved tool's page has comments in production:** the thread stays in D1 with the drafted row. The move is held for that tool until JD decides how to link the thread (see Open questions).
- **The consent cookie and an old localStorage choice disagree:** the cookie wins, and localStorage is cleared.
- **The kit gets a breaking change:** it's a major version tag, and each site upgrades on purpose. No site follows the latest tag automatically.
- **A hub needs a binding (D1, R2, a queue):** it's declared in that hub's own wrangler config. Hubs don't share orboro.net's bindings.
- **Someone opens a hub path that doesn't exist:** the hub's own themed 404.

## Open questions

- **Production comments on tool pages.** The local D1 has none, but production hasn't been checked. JD checks before each game's move. If a tool has a thread, JD decides whether to link it from the hub page, move it to a related orboro.net post, or wait for hub comments. Each affected tool's move is blocked until then.
- **Each hub's palette, display font and artwork.** These are settled in a design pass at the start of each hub. The kit's set of overridable tokens has to be fixed before the first hub (fo76).
- **GA hostname reporting.** It isn't confirmed that the current GA property needs no extra settings (such as unwanted-referral entries for the sibling hosts) to keep crossing visitors in one session. Check in the GA admin during the kit phase.

## Left to the builder

- The kit's internal structure and exports, and how its components are themed (CSS custom properties, slots or props), as long as each site can override tokens and add its own components.
- The exact manifest field names, size caps and cache TTL, within the shape above.
- How the Gaming menu attaches hub entries generated from manifests under its existing Gaming item. Grim Dawn stays as an ordinary nav item.
- The redirect map's format, and whether it lives as code or data in orboro-net.
- The network bar's exact markup and mobile behavior, within the design rules.
- Each hub's 404 page and its themed details.
