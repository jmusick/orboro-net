-- Issue #21: intro prose for "Atlas Farming Strategies". Idempotent; safe to re-run.
-- Adds visible intro text above the widget so the page gets a useful meta description.
-- The rest of the markdown is the production content as read on 2026-10-11. Intro updated for patch 1.0 on 2026-12-30.
-- Apply: npx wrangler d1 execute DB --remote --file=./scripts/content/intro-atlas-farming-strategies.sql
PRAGMA foreign_keys = ON;

INSERT INTO content (
  id,
  slug,
  title,
  markdown,
  page_type,
  status,
  author_id,
  published_at,
  created_at,
  updated_at,
  featured_image_url
)
VALUES (
  '3b00f95a-87f8-4db2-82d6-489aeeb8c023',
  'atlas-farming-strategies',
  'Atlas Farming Strategies',
  'Currency farming strategies for the Path of Exile 2 Atlas in patch 1.0, ranked S to F. Each entry expands to show its Atlas Master passives, waystone and tablet setup, map targets and the creators behind it, for players deciding what to run at endgame.

{{atlas_farming_strategies}}',
  'page',
  'published',
  (SELECT id FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1),
  CAST(strftime('%s', 'now') AS INTEGER) * 1000,
  CAST(strftime('%s', 'now') AS INTEGER) * 1000,
  CAST(strftime('%s', 'now') AS INTEGER) * 1000,
  NULL
)
ON CONFLICT(slug) DO UPDATE SET
  title = excluded.title,
  markdown = excluded.markdown,
  page_type = excluded.page_type,
  status = excluded.status,
  published_at = COALESCE(content.published_at, excluded.published_at),
  updated_at = excluded.updated_at;
