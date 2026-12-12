/**
 * Shared AI logic — pure functions, no DOM, no network.
 * Imported by BOTH the browser (js/lib/ai.js) and the Vercel function
 * (api/ai.js), so the offline fallback and the validation rules can never
 * drift apart between the two.
 */

export const INCOME_CATEGORIES = ['Contributions', 'Fundraiser', 'Sponsorship', 'Other Income'];
export const EXPENSE_CATEGORIES = ['Food', 'Venue', 'Transport', 'Supplies', 'Marketing', 'Utilities', 'Miscellaneous', 'Other Expense'];

export const MAX_TEXT_LENGTH = 300;

/* ------------------------------------------------------------------ */
/* Dates (plain YYYY-MM-DD math, no timezone drift)                    */
/* ------------------------------------------------------------------ */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function shiftDate(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ */
/* Offline parser (English + Tagalog/Taglish)                          */
/* ------------------------------------------------------------------ */

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const WEEKDAYS = { sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3, thursday: 4, thu: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6 };

/** Pull the first money amount out of text: handles ₱, "php", 1,500.50, "2k". */
export function extractAmount(text) {
  const m = String(text || '').match(/(?:₱|php|p)?\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(k\b)?/i);
  if (!m) return 0;
  let n = parseFloat(m[1].replace(/,/g, ''));
  if (m[2]) n *= 1000;
  return Number.isFinite(n) ? n : 0;
}

/** Resolve relative/explicit dates against `today` (YYYY-MM-DD). */
export function extractDate(text, today) {
  const lower = String(text || '').toLowerCase();
  if (/\b(kahapon|yesterday|kagabi)\b/.test(lower)) return shiftDate(today, -1);
  if (/\b(kamakalawa|day before yesterday)\b/.test(lower)) return shiftDate(today, -2);
  if (/\b(today|ngayon|kanina|this morning|tonight)\b/.test(lower)) return today;

  const ago = lower.match(/(\d+)\s*days?\s*ago/);
  if (ago) return shiftDate(today, -Number(ago[1]));

  const wd = lower.match(/\b(?:last\s+)?(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thu|friday|fri|saturday|sat)\b/);
  if (wd) {
    const target = WEEKDAYS[wd[1]];
    const [y, m, d] = today.split('-').map(Number);
    const current = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    let diff = (current - target + 7) % 7;
    if (diff === 0) diff = 7; // "last friday" said on a Friday = a week ago
    return shiftDate(today, -diff);
  }

  const md = lower.match(/\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sept|sep|september|oct|october|nov|november|dec|december)\.?\s+(\d{1,2})\b/);
  if (md) {
    const year = Number(today.slice(0, 4));
    const candidate = `${year}-${String(MONTHS[md[1]]).padStart(2, '0')}-${String(md[2]).padStart(2, '0')}`;
    if (isValidDateString(candidate)) {
      // A date that lands in the future almost always means last year.
      return candidate > today ? shiftDate(candidate, -365) : candidate;
    }
  }
  return today;
}

const INCOME_HINT = /\b(received|receive|got|collected|collect|income|earned|earn|contribution|contributions|dues|donation|donated|sponsor|sponsorship|raised|sold|gift|gifted|allowance|salary|sahod|aguinaldo|regalo|padala|pinadala|inabot|nakuha|nakolekta|tinanggap|dumating|binayaran|nagbayad ng dues|kita|kinita|nabenta)\b/;
const EXPENSE_HINT = /\b(paid|pay|bought|buy|spent|spend|expense|cost|purchased|bayad|binayad|nagbayad|bili|binili|gastos|ginastos)\b/;
// Explicit direction words beat everything else: "money in, 500 ..." / "cash out 200 ...".
const EXPLICIT_IN = /\b(money|cash)\s*[- ]?\s*in\b/;
const EXPLICIT_OUT = /\b(money|cash)\s*[- ]?\s*out\b/;
// "from <someone>" usually means money coming in, but only when nothing else says otherwise.
const WEAK_INCOME = /\b(from|galing kay|galing sa|mula kay|mula sa|kay ninong|ninong|ninang|tita|tito|lola|lolo|nanay|tatay|mama|papa)\b/;

const EXPENSE_RULES = [
  ['Food', /\b(food|snack|snacks|meal|meals|lunch|dinner|breakfast|merienda|eat|water|drinks?|pizza|rice|kain|pagkain|baon)\b/],
  ['Transport', /\b(transport|ride|grab|bus|jeep|jeepney|taxi|tricycle|trike|fare|gas|gasoline|toll|pamasahe|sakay)\b/],
  ['Venue', /\b(venue|rent|rental|hall|gym|court|room|upa|lugar)\b/],
  ['Marketing', /\b(tarp|tarpaulin|poster|posters|flyer|flyers|banner|tarpulin|print|printing|promo|ads?|marketing|shirt|shirts|tshirt|lanyard|id lace)\b/],
  ['Supplies', /\b(suppl(?:y|ies)|material|materials|paper|bond paper|ink|marker|markers|glue|tape|cartolina|pen|pens|folder|folders|extension|suplay)\b/],
  ['Utilities', /\b(utilit(?:y|ies)|electric|electricity|water bill|internet|wifi|wi-fi|load|meralco|bill|bills|kuryente|tubig)\b/],
  ['Miscellaneous', /\b(misc|miscellaneous|others?|iba pa|sari-?sari)\b/],
];

const INCOME_RULES = [
  ['Sponsorship', /\b(sponsor|sponsorship|donation|donated|donor|patron)\b/],
  ['Fundraiser', /\b(fundrais\w*|raffle|bake sale|sold|selling|benta|sale)\b/],
  ['Contributions', /\b(contribution|contributions|dues|member|members|kontribusyon|bayarin|membership)\b/],
];

function matchCategory(rules, lower, fallback) {
  for (const [name, re] of rules) if (re.test(lower)) return name;
  return fallback;
}

/** Best-effort event tag: the last "for X" / "para sa X" phrase that names an event, not an item. */
export function extractEventTag(text) {
  const ITEM = /^(snacks?|food|lunch|dinner|meal|merienda|rent|fare|ride|water|load|bill|bills|gas|printing|supplies|materials?)$/i;
  const re = /\b(?:for|para sa)\s+(?:the\s+)?((?:(?!\b(?:for|para sa|yesterday|today|kahapon|ngayon|kanina|kagabi|last|on|at)\b)[A-Za-z0-9'-]+\s*){1,4})/gi;
  const found = [...String(text || '').matchAll(re)]
    .map(m => m[1].trim())
    .filter(t => t && !ITEM.test(t));
  const tag = found.length ? found[found.length - 1] : '';
  return titleCase(tag).slice(0, 40);
}

function titleCase(s) {
  return s.replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

/** Short note: the item described, without the amount/date noise. */
function extractNotes(text) {
  let t = String(text || '').trim();
  t = t.replace(/\b(money|cash)\s*[- ]?\s*(in|out)\b[\s,:;-]*/gi, '')
    .replace(/\b(paid|bought|spent|received|got|collected|nakuha|nagbayad|binili|bayad)\b/gi, '')
    .replace(/(?:₱|php)?\s*\d[\d,]*(?:\.\d+)?\s*k?\b/gi, '')
    .replace(/\b(yesterday|today|kahapon|ngayon|kanina|kagabi)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.:;-]+/, '')
    .replace(/^\s*(for|para sa|ng|sa)\s+/i, '')
    .trim();
  return (t || String(text || '').trim()).slice(0, 200);
}

/**
 * Offline parser. Same output shape as the API so the UI never cares which
 * one answered.
 * @param {string} text
 * @param {string} today YYYY-MM-DD
 */
export function parseLocal(text, today) {
  const raw = String(text || '').slice(0, MAX_TEXT_LENGTH);
  const lower = raw.toLowerCase();
  const expenseCategoryHit = EXPENSE_RULES.some(([, re]) => re.test(lower));
  let type;
  if (EXPLICIT_IN.test(lower) && !EXPLICIT_OUT.test(lower)) type = 'income';
  else if (EXPLICIT_OUT.test(lower) && !EXPLICIT_IN.test(lower)) type = 'expense';
  else if (INCOME_HINT.test(lower) && !EXPENSE_HINT.test(lower)) type = 'income';
  else if (WEAK_INCOME.test(lower) && !EXPENSE_HINT.test(lower) && !expenseCategoryHit) type = 'income';
  else type = 'expense';
  const category = type === 'income'
    ? matchCategory(INCOME_RULES, lower, 'Other Income')
    : matchCategory(EXPENSE_RULES, lower, 'Other Expense');

  return {
    type,
    amount: extractAmount(raw),
    category,
    eventTag: extractEventTag(raw),
    notes: extractNotes(raw),
    date: extractDate(raw, today),
  };
}

/* ------------------------------------------------------------------ */
/* Validation: never trust model output                                */
/* ------------------------------------------------------------------ */

/**
 * Coerce anything (model JSON, bad input) into a safe parsed transaction.
 * Unknown categories fall back to "Other ..."; bad dates fall back to today.
 */
export function sanitizeParsed(obj, today) {
  const o = obj && typeof obj === 'object' ? obj : {};
  const type = o.type === 'income' ? 'income' : 'expense';
  const cats = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  let amount = Number(o.amount);
  if (!Number.isFinite(amount) || amount < 0) amount = 0;
  amount = Math.round(amount * 100) / 100;
  const category = cats.includes(o.category) ? o.category : (type === 'income' ? 'Other Income' : 'Other Expense');
  const date = isValidDateString(o.date) ? o.date : today;
  return {
    type,
    amount,
    category,
    eventTag: String(o.eventTag || '').trim().slice(0, 40),
    notes: String(o.notes || '').trim().slice(0, 200),
    date,
  };
}

/* ------------------------------------------------------------------ */
/* AI Coach                                                            */
/* ------------------------------------------------------------------ */

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

/**
 * Build the coach payload from numbers the app already computes.
 * Output is aggregate only: no transaction rows, no member names, no ids.
 * @param {object} p
 * @param {{totalIncome:number,totalExpenses:number}} p.month
 * @param {{name:string,value:number}[]} p.expenseByCategory
 * @param {{title:string,allocatedAmount:number,spentAmount:number}[]} p.budgets
 * @param {{title:string,targetAmount:number,currentAmount:number,daysLeft?:number}[]} p.goals
 * @param {{title:string,progressPercent:number,daysLeft?:number}|null} p.challenge
 */
export function buildCoachSummary({ month, expenseByCategory = [], budgets = [], goals = [], challenge = null }) {
  const totalIncome = Math.round(month?.totalIncome || 0);
  const totalExpenses = Math.round(month?.totalExpenses || 0);
  const topCategories = [...expenseByCategory]
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map(c => ({ category: c.name, percentOfExpenses: pct(c.value, totalExpenses) }));

  return {
    period: 'this month',
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
    spendingRatioPercent: pct(totalExpenses, totalIncome),
    topCategories,
    budgets: budgets.slice(0, 6).map(b => ({
      title: String(b.title).slice(0, 40),
      percentUsed: pct(b.spentAmount, b.allocatedAmount),
    })),
    goals: goals.slice(0, 4).map(g => ({
      title: String(g.title).slice(0, 40),
      percentFunded: pct(g.currentAmount, g.targetAmount),
      ...(Number.isFinite(g.daysLeft) ? { daysLeft: g.daysLeft } : {}),
    })),
    challenge: challenge
      ? {
          title: String(challenge.title).slice(0, 40),
          progressPercent: Math.round(challenge.progressPercent || 0),
          ...(Number.isFinite(challenge.daysLeft) ? { daysLeft: challenge.daysLeft } : {}),
        }
      : null,
  };
}

/** Re-shape whatever the client sent to the known-safe fields only. */
export function sanitizeSummary(s) {
  const o = s && typeof s === 'object' ? s : {};
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const str = v => String(v ?? '').slice(0, 40);
  const arr = v => (Array.isArray(v) ? v : []);
  return {
    period: 'this month',
    totalIncome: num(o.totalIncome),
    totalExpenses: num(o.totalExpenses),
    balance: num(o.balance),
    spendingRatioPercent: num(o.spendingRatioPercent),
    topCategories: arr(o.topCategories).slice(0, 3).map(c => ({ category: str(c?.category), percentOfExpenses: num(c?.percentOfExpenses) })),
    budgets: arr(o.budgets).slice(0, 6).map(b => ({ title: str(b?.title), percentUsed: num(b?.percentUsed) })),
    goals: arr(o.goals).slice(0, 4).map(g => ({ title: str(g?.title), percentFunded: num(g?.percentFunded), ...(g?.daysLeft != null ? { daysLeft: num(g.daysLeft) } : {}) })),
    challenge: o.challenge && typeof o.challenge === 'object'
      ? { title: str(o.challenge.title), progressPercent: num(o.challenge.progressPercent), ...(o.challenge.daysLeft != null ? { daysLeft: num(o.challenge.daysLeft) } : {}) }
      : null,
  };
}

/** Rule-based tips from the same summary (offline / API-failure fallback). */
export function coachLocal(summary) {
  const s = sanitizeSummary(summary);
  const tips = [];
  const warnings = [];

  const over = s.budgets.filter(b => b.percentUsed >= 100);
  const near = s.budgets.filter(b => b.percentUsed >= 80 && b.percentUsed < 100);
  if (s.balance < 0) warnings.push('The fund is overdrawn this month: expenses are higher than collections.');
  else if (s.totalIncome > 0 && s.spendingRatioPercent > 80) warnings.push(`Spending is already ${s.spendingRatioPercent}% of this month's collections.`);
  if (over.length) warnings.push(`${over[0].title} is over budget (${over[0].percentUsed}% used).`);

  if (s.balance < 0) tips.push('Collect pending contributions before approving new expenses.');
  if (near.length) tips.push(`${near[0].title} is at ${near[0].percentUsed}% of its budget, so hold new spending there.`);
  if (s.topCategories[0] && s.topCategories[0].percentOfExpenses >= 40) {
    tips.push(`${s.topCategories[0].category} takes ${s.topCategories[0].percentOfExpenses}% of expenses. Look for a cheaper option there first.`);
  }
  const goal = s.goals.find(g => g.percentFunded < 100);
  if (goal) tips.push(`${goal.title} is ${goal.percentFunded}% funded${goal.daysLeft != null ? ` with ${goal.daysLeft} days left` : ''}. Set aside a fixed amount each week.`);
  if (s.challenge) tips.push(`Your challenge "${s.challenge.title}" is ${s.challenge.progressPercent}% done. Keep the daily check-ins going.`);
  if (!tips.length) tips.push('Keep logging every transaction so the monthly report stays accurate.');
  if (tips.length < 2) tips.push('Publish the monthly report so members can see where the money went.');

  let advice;
  if (s.balance < 0) advice = 'This month is running at a deficit. Prioritise collections and pause non-essential spending.';
  else if (s.totalIncome === 0 && s.totalExpenses === 0) advice = 'No activity yet this month. Log your first transactions to unlock tips.';
  else if (s.spendingRatioPercent > 80) advice = 'Spending is high compared with what came in. Check budgets before the next purchase.';
  else advice = 'Finances look healthy this month: collections are covering expenses with a buffer.';

  return { advice, warnings: warnings.slice(0, 3), suggestions: tips.slice(0, 3) };
}

/** Coerce model output to the shape the UI renders. */
export function sanitizeCoach(obj) {
  const o = obj && typeof obj === 'object' ? obj : {};
  const list = (v, n) => (Array.isArray(v) ? v : []).map(x => String(x || '').trim().slice(0, 240)).filter(Boolean).slice(0, n);
  const advice = String(o.advice || '').trim().slice(0, 400);
  const suggestions = list(o.suggestions, 3);
  if (!advice || !suggestions.length) return null; // caller falls back to coachLocal
  return { advice, warnings: list(o.warnings, 3), suggestions };
}
