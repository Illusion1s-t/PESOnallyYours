# PESOnally Yours

Group finance tracker + financial literacy challenges. Front-end only, no backend.

## Conventions

- **Plain JS ES modules only.** No frameworks, no TypeScript, no build step, no Tailwind.
  Everything runs straight from `<script type="module">`.
- **Escape all user text before inserting it into HTML.** Use `escapeHTML()`
  from `js/lib/format.js`. Never concatenate user-supplied strings into innerHTML raw.
- **Money is formatted as ₱1,500.00** — always via `formatPeso()` from `js/lib/format.js`.
- **Roles are exactly `Admin`, `Officer`, `Member`.** Gate actions with `can(role, action)`
  from `js/lib/permissions.js`; never hand-roll role checks in pages.
- **Run locally:** `npx serve .` (needed for ES modules; opening index.html directly won't work).
- **Tests:** `npm test` (Node's built-in test runner, `node --test`, files in `/tests`).
- **Small commits** — one logical change per commit.
- **Reports to the user are 5 lines max.**
- **Don't take screenshots unless asked.**

## Layout

- `js/types.js` — JSDoc typedefs only (no runtime code)
- `js/lib/` — pure logic: calculations, permissions, badgeRules, format
- `js/data.js` — mock seed data (dates generated relative to today)
- `js/store.js` — app state; `js/router.js` — routing; `js/app.js` — entry point
- `js/pages/`, `js/components/` — UI (built in later phases)
- `api/` — reserved for the Phase 7 AI feature
- `_reference/` — old React/TS source, for porting only; not part of the app
