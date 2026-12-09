# Project Summary — PESOnally Yours

**Status as of 2026-12-06** — Phase 6 complete, Phase 7 (AI) implemented, Phase 8 (Deploy/QA) pending.

---

## Route-by-Route Status

| Route | Page | Status | Notes |
|-------|------|--------|-------|
| `/onboarding` | Onboarding.js | ✅ Complete | First-time flow, group picker |
| `/login` | Login.js | ✅ Complete | Demo role switcher |
| `/register` | Register.js | ✅ Complete | Mock registration |
| `/groups` | Groups.js | ✅ Complete | Group cards, switch group |
| `/menu` | Menu.js | ✅ Complete | Dashboard, Transactions, Budgets, Goals, Recurring, Challenges, Badges, Reports, Notifications, Settings |
| `/dashboard` | Dashboard.js | ✅ Complete | Balance tiles, donut, recent activity, upcoming dues, challenge teaser, **AI Coach card (button, summary numbers only)** |
| `/transactions` | Transactions.js | ✅ Complete | Tabs (All/Income/Expense), search, filters, sort, FAB add |
| `/transactions/:id` | TransactionDetail.js | ✅ Complete | Audit trail, edit/delete (Officer/Admin) |
| `/budgets` | Budgets.js | ✅ Complete | Status cards, overview ring, add/edit modal |
| `/goals` | Goals.js | ✅ Complete | Goal meters, reserve deposit/withdraw, fund audit ledger |
| `/recurring` | Recurring.js | ✅ Complete | Dues/fixed costs, remind-me toggle, pause/add/edit, upcoming teaser |
| `/challenges` | Challenges.js | ✅ Complete | List + create/join, private check-ins, leaderboard |
| `/challenges/:id` | ChallengeDetail.js | ✅ Complete | Detail, check-in, streak heatmap, participant list |
| `/badges` | Badges.js | ✅ Complete | Gallery with lock states, 30-day heatmap, unlock celebration |
| `/reports` | Reports.js | ✅ Complete | Monthly summary, CSV export, publish to members (Officer/Admin) |
| `/members` | Members.js | ✅ Complete | Admin-only list, invite-by-email modal |
| `/notifications` | Notifications.js | ✅ Complete | Reminder toggles + history list |
| `/settings` | Settings.js | ✅ Complete | Defaults, demo reset, version, role switcher |
| `/api/ai` | api/ai.js | ✅ Complete | Google Gemini via fetch (no SDK); offline fallback; set `GEMINI_API_KEY` on Vercel |

**Legend:** ✅ Complete = verified working · 🟡 Stubbed = structure in place, needs API key to fully work · ❌ Missing = not implemented

---

## Known Issues

1. **No .gitignore originally** — now added (covers node_modules, .env*, dist, .vercel, screenshots, OS/editor files)
2. **Old React reference in `_reference/`** — moved to `archive/react-reference/` (not part of the app)
3. **No API keys in repo** — verified clean; `.env.example` has variable names only
4. **AI features need Vercel deploy** — local `npx serve` uses fallback parsers; full AI needs `GEMINI_API_KEY` in Vercel
5. **Single `master` branch** — should be `main` for team workflow (see CONTRIBUTING.md)
6. **No README/CONTRIBUTING/AI_HANDOFF** — now created

---

## TODO List

### (a) Remaining Non-AI Work

| Task | Priority | Notes |
|------|----------|-------|
| Rename `master` → `main` branch | High | Align with CONTRIBUTING.md |
| Add Vercel deploy verification | High | Test `api/ai` with real env vars |
| Cross-browser pass (Chrome, Firefox, Safari) | Medium | Phase 8 |
| Mobile 480px responsive check | Medium | Phase 6 did this; verify |
| Accessibility audit (focus styles, ARIA) | Medium | Phase 6 added focus styles |
| Add favicon + PWA manifest | Low | Nice to have |

### (b) AI Work for Teammates

| Task | Priority | File(s) |
|------|----------|---------|
| Refine `PARSE_SYSTEM_PROMPT` for better Tagalog/English parsing | High | `api/ai.js`, `js/lib/ai.js` |
| Improve `parseLocal()` keyword coverage | High | `js/lib/ai.js` |
| Enhance AI Coach advice with budget/goal specifics | Medium | `api/ai.js`, `js/pages/Dashboard.js` |
| Add "Recent parses" history to Smart Entry | Medium | `js/components/TransactionForm.js` |
| Style `.smart-entry-slot` and `#ai-coach-card` | Medium | `css/styles.css` |
| Add loading skeletons for AI calls | Low | `js/components/TransactionForm.js`, `js/pages/Dashboard.js` |
| Voice input for Smart Entry (Web Speech API) | Low | `js/components/TransactionForm.js` |
| Coach "dismiss" + "show again later" | Low | `js/pages/Dashboard.js` |

---

## Test Status

```
npm test → 23 tests passing (lib logic: calculations, challenges, badges, permissions)
```

All tests pass. No DOM tests (by design — logic only).

---

## Quick Start for Teammates

```bash
git clone <repo>
cd PESOnallYours-web
npx serve .           # http://localhost:3000
npm test              # verify logic
```

For AI features: deploy to Vercel, add `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in Vercel dashboard.