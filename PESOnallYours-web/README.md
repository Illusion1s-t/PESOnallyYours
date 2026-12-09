# PESOnally Yours

A **group finance tracker + financial literacy challenges** for Filipino student organizations, community groups, and small teams. Front-end only — no backend required.

---

## Features by Role

| Feature | Admin | Officer | Member |
|---------|-------|---------|--------|
| View Dashboard | ✅ | ✅ | ✅ |
| Add/Edit Transactions | ✅ | ✅ | ❌ (view only) |
| Manage Budgets | ✅ | ✅ | ❌ |
| Manage Goals | ✅ | ✅ | ❌ |
| Manage Recurring Items | ✅ | ✅ | ❌ |
| Create/Manage Challenges | ✅ | ✅ | ❌ |
| Join Challenges & Check-in | ✅ | ✅ | ✅ |
| View Badges | ✅ | ✅ | ✅ |
| View Reports | ✅ | ✅ | ✅ (published only) |
| Publish/Unpublish Reports | ✅ | ✅ | ❌ |
| Manage Members (invite, roles) | ✅ | ❌ | ❌ |
| View Members Page | ✅ | ❌ | ❌ |
| Notification Preferences | ✅ | ✅ | ✅ |
| Switch Demo Role (header) | ✅ | ✅ | ✅ |
| AI Smart Entry (Phase 7) | ✅ | ✅ | ✅ |
| AI Coach (Phase 7) | ✅ | ✅ | ✅ |

---

## Tech Stack

- **Vanilla JS (ES Modules)** — no frameworks, no TypeScript, no build step
- **Chart.js 4.4** (via CDN) — donut charts on Dashboard & Budgets
- **CSS Custom Properties** — dark navy theme, responsive to 480px
- **localStorage** — demo persistence (versioned)
- **Vercel Serverless Functions** — `/api/ai` for Smart Entry + AI Coach (Phase 7)

---

## Run Locally

```bash
# From repo root
npx serve .
# Open http://localhost:3000 (or the port shown)
```

> ES modules require a local server — opening `index.html` directly won't work.

---

## Run Tests

```bash
npm test
# Uses Node's built-in test runner (node --test)
```

---

## Deploy to Vercel

1. **Import the GitHub repo** in Vercel
2. **Framework Preset**: "Other"
3. **Build Command**: *leave empty* (no build step)
4. **Output Directory**: *leave empty* (static root is `/`)
5. **Environment Variables** (add in Vercel dashboard → Settings → Environment Variables):

| Variable | Description | Required |
|----------|-------------|----------|
| `GEMINI_API_KEY` | Free key from https://aistudio.google.com/apikey | For AI features only |
| `GEMINI_MODEL` | e.g., `gemini-3.8-flash` | Optional (defaults to `gemini-3.8-flash`; use any model your key can access) |

6. **Deploy** — the `api/` folder is automatically detected as serverless functions.

---

## What's Mocked vs. Real Backend

| Area | Current (Mock) | Real Backend Would Replace |
|------|----------------|----------------------------|
| Auth | Role switcher in header | JWT/session, OAuth, SSO |
| Data Persistence | `localStorage` (per-browser) | Database (Postgres, etc.) |
| Multi-user | Single `MOCK_USER` | Real accounts, invitations |
| Groups | 3 hard-coded groups | Create/join via invite code |
| Transactions | Seeded + local adds | API + audit trail |
| Notifications | In-app list only | Push/email/SMS |
| AI (Phase 7) | Local fallback + `/api/ai` | Same, but with real API key |

---

## Project Structure

```
├── api/                    # Vercel serverless functions (Phase 7: ai.js)
├── css/
│   └── styles.css         # All styles (custom properties, mobile-first)
├── js/
│   ├── app.js             # Entry point: layout + route registration
│   ├── router.js          # Hash router with permission guards
│   ├── store.js           # Central state + actions + localStorage sync
│   ├── data.js            # Mock seed data (dates relative to today)
│   ├── types.js           # JSDoc typedefs only (no runtime code)
│   ├── lib/               # Pure logic (no DOM)
│   │   ├── format.js      # escapeHTML, formatPeso, formatDate
│   │   ├── calculations.js# Totals, budgets, streaks, filters
│   │   ├── challenges.js  # Streak/points logic
│   │   ├── badgeRules.js  # Badge unlock evaluation
│   │   ├── permissions.js # can(role, action) — single source of truth
│   │   └── ai.js          # Client AI helper (parseTransaction, getCoachAdvice)
│   ├── components/        # Reusable UI (Header, Sidebar, Modal, Toast, etc.)
│   └── pages/             # One file per route (Dashboard, Transactions, etc.)
├── tests/                 # Node --test files (lib logic only)
├── archive/               # Old React/TS reference (not part of the app)
├── index.html             # Shell: header, sidebar, main, bottombar
├── package.json           # { "type": "module", "scripts": { "test": "node --test tests/*.js" } }
├── .env.example           # Env var names only (no real values)
├── .gitignore
├── CLAUDE.md              # Project conventions for AI assistants
├── PLAN.md                # Build phases checklist
├── README.md              # This file
├── CONTRIBUTING.md        # Team workflow
├── AI_HANDOFF.md          # Guide for AI feature teammates
└── PROJECT_SUMMARY.md     # Route-by-route status + TODOs
```

---

## Conventions (from CLAUDE.md)

- **Plain JS ES modules only** — `<script type="module">` in `index.html`
- **Escape all user text** — use `escapeHTML()` from `js/lib/format.js`
- **Money format** — always `formatPeso()` → `₱1,500.00`
- **Roles** — exactly `Admin`, `Officer`, `Member`; gate with `can(role, action)`
- **Small commits** — one logical change per commit
- **Tests before push** — `npm test` must pass