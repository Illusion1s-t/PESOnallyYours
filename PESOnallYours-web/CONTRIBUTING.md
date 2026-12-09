# Contributing to PESOnally Yours

How we work together on this project.

---

## Branching

- **One branch per task** — name it `feature/<short-name>` or `fix/<short-name>`
- Branch from `main` (not `master` — we use `main` as the default)
- Keep branches short-lived; open a PR when the task is done

---

## Commits

- **Small commits** — one logical change per commit
- Clear messages: `Add Smart Entry to Add Transaction modal`
- Don't commit secrets (`.env`, API keys, credentials)
- Don't commit `node_modules/`, `dist/`, or build output

---

## Pull Requests

1. Open a PR from your branch → `main`
2. **One teammate reviews** — approve or request changes
3. **Run tests before pushing** — `npm test` must pass (25 tests, includes module smoke test)
4. Merge after approval (squash or regular merge, either is fine)
5. Delete the branch after merge

---

## Never Do These

- ❌ Commit directly to `main` (or `master`)
- ❌ Commit secrets (API keys, passwords, tokens)
- ❌ Push without running `npm test`
- ❌ Hand-roll role checks — use `can(role, action)` from `js/lib/permissions.js`
- ❌ Concatenate user text into `innerHTML` — use `escapeHTML()` from `js/lib/format.js`
- ❌ Format money manually — use `formatPeso()` from `js/lib/format.js`

---

## Code Style

- **Plain JS ES modules** — no frameworks, no TypeScript, no build step
- **JSDoc typedefs** in `js/types.js` for type hints
- **Logic in `js/lib/`** — pure functions, no DOM
- **UI in `js/components/`** (shared) and `js/pages/` (one per route)
- **Mock data in `js/data.js`** — dates relative to `today`
- **Styles in `css/styles.css`** — custom properties, mobile-first, 480px breakpoint

---

## Adding a Page

1. Create `js/pages/NewPage.js` exporting `{ render(params), mount(root)?, unmount()? }`
2. Register in `js/app.js`: `defineRoute('/new-page', NewPage)`
3. Add nav link in `js/components/Sidebar.js` (desktop) and/or `js/components/BottomBar.js` (mobile)
4. Add permission guard in `js/app.js` if needed: `defineRoute('/new-page', NewPage, { permission: 'manage_budgets' })`

---

## Adding a Component

1. Create `js/components/NewComponent.js` with `render()` and `mount(root)?`
2. Import and use in pages or other components
3. Keep it self-contained — no direct store imports if possible (pass data via render params)

---

## Testing

- Tests live in `tests/` — `node --test` runner
- Test pure logic only (`js/lib/*.js`) — no DOM tests
- **Module smoke test** in `tests/smoke.test.js` — dynamically imports all `js/` modules to catch syntax/export errors
- Run `npm test` before every push

---

## AI Feature (Phase 7) — for Teammates

See `AI_HANDOFF.md` for the complete guide to building the Smart Entry parser and AI Coach.

Key rules:
- API key **only in Vercel env vars** — never in repo, never in client code
- User **must confirm** AI output before saving
- Coach receives **summary numbers only** — no names, no raw records
- Local fallback **must work** so demo never breaks

---

## Questions?

Ask in the group chat or open a GitHub issue.