# AI Feature — Phase 7 (DONE)

Guide for teammates building **Smart Entry** (Add Transaction modal) and **AI Coach** (Dashboard).

---

## Where the Code Goes

| Piece | Location | Purpose |
|-------|----------|---------|
| Serverless function | `api/ai.js` | Vercel endpoint: `POST /api/ai` — calls Google Gemini |
| Client helper | `js/lib/ai.js` | `parseTransaction(text)`, `getCoachAdvice(summary)` + local fallbacks |
| Smart Entry UI | `js/components/TransactionForm.js` | `<div id="smart-entry-slot">` — input + Parse button |
| AI Coach UI | `js/pages/Dashboard.js` | `<div id="ai-coach-card">` — advice, warnings, suggestions |

---

## Expected JSON Shapes

### Parse Mode (Smart Entry)

**Request:**
```json
{ "mode": "parse", "text": "Paid 500 for snacks yesterday" }
```

**Response:**
```json
{
  "type": "expense",
  "amount": 500,
  "category": "Food",
  "eventTag": "",
  "notes": "snacks",
  "date": "2026-12-05"
}
```

**Fields:**
- `type`: `"income"` | `"expense"`
- `amount`: number (pesos)
- `category`: one of the valid categories (see below)
- `eventTag`: string (optional)
- `notes`: string (optional)
- `date`: `"YYYY-MM-DD"` (relative to today)

**Valid Categories:**
- Income: `Contributions`, `Fundraiser`, `Sponsorship`, `Other Income`
- Expense: `Food`, `Venue`, `Transport`, `Supplies`, `Marketing`, `Utilities`, `Miscellaneous`, `Other Expense`

### Coach Mode (AI Coach)

**Request:**
```json
{
  "mode": "coach",
  "summary": {
    "totalIncome": 12000,
    "totalExpenses": 8500,
    "balance": 3500,
    "budgets": [{ "title": "Orientation", "allocatedAmount": 20000, "spentAmount": 16200, "status": "on_track" }],
    "goals": [{ "title": "Year-End Fund", "targetAmount": 50000, "currentAmount": 34000, "deadline": "2027-01-05" }]
  }
}
```

**Response:**
```json
{
  "advice": "Your balance is healthy — income covers expenses with a buffer.",
  "warnings": [],
  "suggestions": [
    "Keep tracking to maintain the streak",
    "Consider joining a savings challenge",
    "Publish a monthly report for transparency"
  ]
}
```

---

## Environment Variables (Vercel Dashboard Only)

| Variable | Value | Notes |
|----------|-------|-------|
| `GEMINI_API_KEY` | `AIza...` | Free key from https://aistudio.google.com/apikey — **never in repo** |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Optional; defaults to `gemini-3.8-flash`. Use any model your key can access |

**Never** commit these. Never put them in client-side code. They only exist in Vercel → Settings → Environment Variables.

---

## Rules (Non-Negotiable)

1. **API key only in Vercel env vars** — not in `.env`, not in repo, not in `js/lib/ai.js`.
2. **User confirms before save** — Smart Entry pre-fills the form; user must click "Save" in the modal.
3. **Coach gets summary numbers only** — no member names, no raw transactions, no emails.
4. **Local fallback always works** — `parseLocal()` and `coachLocal()` in `js/lib/ai.js` ensure the demo never breaks if the API fails or key is missing.
5. **Errors are silent to users** — `console.warn` + fallback; no toast/alert for AI failures.

---

## Current Implementation (Stubs Ready)

### `api/ai.js` — Serverless Function
- `POST /api/ai` with `{ mode, text?, summary? }`
- Calls the Gemini REST API (plain `fetch`) when `GEMINI_API_KEY` is set
- Falls back to `parseLocal()` / `coachLocal()` on any error
- CORS enabled for local `npx serve` testing

### `js/lib/ai.js` — Client Helper
- `parseTransaction(text)` → calls `/api/ai` (parse mode), falls back to `parseLocal(text)`
- `getCoachAdvice(summary)` → calls `/api/ai` (coach mode), falls back to `coachLocal(summary)`
- `parseLocal(text)` — synchronous keyword parser (Tagalog + English)
- `coachLocal(summary)` — rule-based advice based on balance/expense ratio

### `js/components/TransactionForm.js` — Smart Entry Slot
```html
<!-- AI: Smart Entry goes here (Phase 7) -->
<div id="smart-entry-slot" class="smart-entry-slot">
  <label class="smart-entry-label" for="smart-entry-input">
    <svg>...</svg> Smart Entry — describe it naturally
  </label>
  <div class="smart-entry-row">
    <input type="text" id="smart-entry-input" class="input" placeholder="Type or paste here...">
    <button type="button" id="smart-entry-btn" class="btn btn-primary" disabled>Parse</button>
  </div>
  <p class="smart-entry-hint">AI parsing — you'll confirm before saving</p>
</div>
```
- Button enables when input has text
- On click: calls `parseTransaction()`, applies result to form via `applyParsedToForm()`
- User reviews, then clicks "Save" in modal

### `js/pages/Dashboard.js` — AI Coach Card
```html
<div class="card" id="ai-coach-card">
  <div class="dash-card-header">
    <h2>AI Coach</h2>
    <span class="chip" id="ai-coach-status">Loading…</span>
  </div>
  <div id="ai-coach-content">…</div>
</div>
```
- Loads on `mount()` via `_loadCoachAdvice()`
- Builds summary from store (monthly totals, budgets, goals)
- Shows advice, warnings, suggestions
- Status chip: "Ready" (green), "Offline" (amber)

---

## Testing Checklist

### Smart Entry
- [ ] Type "Paid 500 for snacks" → Parse → form fills: expense, 500, Food, today's date
- [ ] Type "Received 2000 contributions from members" → Parse → income, 2000, Contributions
- [ ] Type "Spent 1500 on venue rental for career talk" → Parse → expense, 1500, Venue, eventTag="Career Talk"
- [ ] Empty input → Parse button disabled
- [ ] API fails (no key) → local fallback works, toast says "Parsed (offline)"
- [ ] User edits parsed fields before saving → changes persist
- [ ] Member role → Smart Entry still visible but Save blocked by permission

### AI Coach
- [ ] Dashboard loads → Coach card shows "Loading…" then "Ready" with advice
- [ ] Negative balance → warning shows, suggestions include "Collect pending contributions"
- [ ] Expenses > 80% income → warning shows, suggestions include "Review budget status cards"
- [ ] Healthy balance → encouraging advice, suggestions include savings challenge
- [ ] API fails → status "Offline", message about Vercel env vars
- [ ] No raw member names or transaction details in coach prompt/response

### Integration
- [ ] `npm test` passes (23 tests)
- [ ] `npx serve .` → app runs, no console errors
- [ ] Deploy to Vercel preview → AI features work with env vars set
- [ ] Deploy to Vercel preview → AI features gracefully degrade without env vars

---

## Extending the Parser (If Needed)

Edit `PARSE_SYSTEM_PROMPT` in `api/ai.js` and `parseLocal()` in `js/lib/ai.js` together.

Add categories by updating:
1. `PARSE_SYSTEM_PROMPT` category list
2. `INCOME_CATEGORIES` / `EXPENSE_CATEGORIES` in `js/components/TransactionForm.js`
3. `parseLocal()` keyword mapping

---

## Extending the Coach (If Needed)

Edit `COACH_SYSTEM_PROMPT` in `api/ai.js` and `coachLocal()` in `js/lib/ai.js` together.

Add more summary fields by updating:
1. `_loadCoachAdvice()` in `js/pages/Dashboard.js` — build richer `summary` object
2. `COACH_SYSTEM_PROMPT` — describe new fields
3. `coachLocal()` — add rules for new fields

---

## Files You'll Touch

| File | What to Do |
|------|------------|
| `api/ai.js` | Refine prompts, add models, handle edge cases |
| `js/lib/ai.js` | Improve `parseLocal()`, `coachLocal()`, add caching |
| `js/components/TransactionForm.js` | Polish Smart Entry UX (history, recent, voice?) |
| `js/pages/Dashboard.js` | Enhance Coach card (charts, actions, dismiss) |
| `css/styles.css` | Style `.smart-entry-slot`, `#ai-coach-card`, `.ai-coach-*` |

---

## Questions?

- API integration: check `api/ai.js` console logs in Vercel Functions tab
- Client errors: browser console → look for `[ai]` prefix
- Prompt tuning: test in Google AI Studio first, then paste into `api/ai.js`

Good luck! 🚀

---

## Final Implementation Notes

- **No SDK.** `api/ai.js` calls `https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent` with `fetch`, sends the key in the `x-goog-api-key` header, and asks for JSON using `responseMimeType` + `responseSchema`. Output is still validated by `sanitizeParsed` / `sanitizeCoach`. No `package.json` dependency needed.
- **Model:** default `gemini-3.8-flash`, overridable with `GEMINI_MODEL`. Model names change often, so if requests start failing with 404, pick a current free-tier model in Google AI Studio.
- **Privacy:** on Google's free tier, prompts and responses may be used to improve Google's products. Smart Entry sends only the sentence the user typed; the Coach sends only aggregate numbers. Do not type real personal or financial details during the demo.
- **One shared brain:** `js/lib/aiShared.js` holds the offline parser, coach rules, and validators. Both the browser and `api/ai.js` import it, so the fallback matches the server.
- **Dates:** the browser sends its local `today`, so "yesterday" is correct in Philippine time (not UTC).
- **Validation:** model output is never trusted. Unknown categories, bad dates, negative amounts, and wrong-type categories are corrected in `sanitizeParsed()`.
- **Privacy:** the Coach payload is built by `buildCoachSummary()` (percentages, totals, top 3 categories, budget/goal/challenge progress). `sanitizeSummary()` re-filters it on the server, so rows, ids, names and emails cannot get through.
- **UI:** Smart Entry has Enter-to-fill and a mic button (Web Speech API, hidden if unsupported). Toast says "Parsed (offline)" when the fallback answered. AI Coach runs only when "Get tips" is pressed (saves API cost); chip shows `AI` or `Offline tips`.
- **Tests:** `npm test` now includes `tests/ai.test.js` (33 tests).
