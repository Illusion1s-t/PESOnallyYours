import { calculatePercentage } from './format.js';

/**
 * Sums income and expenses across transactions.
 * @param {import('../types.js').Transaction[]} transactions
 * @returns {{ totalIncome: number, totalExpenses: number, balance: number }}
 */
export function calculateTotals(transactions) {
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const tx of transactions) {
    if (tx.type === 'in') {
      totalIncome += tx.amount;
    } else {
      totalExpenses += tx.amount;
    }
  }

  return {
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
  };
}

/**
 * Budget status thresholds: over at >= 100% of allocation,
 * near_limit at >= 80%, otherwise on_track. Zero/negative
 * allocation is always on_track.
 * @param {number} allocated
 * @param {number} spent
 * @returns {import('../types.js').BudgetStatus}
 */
export function calculateBudgetStatus(allocated, spent) {
  if (allocated <= 0) return 'on_track';
  const ratio = spent / allocated;
  if (ratio >= 1.0) return 'over';
  if (ratio >= 0.8) return 'near_limit';
  return 'on_track';
}

/**
 * Groups expense (type 'out') transactions by category.
 * @param {import('../types.js').Transaction[]} transactions
 * @returns {{ name: string, value: number }[]}
 */
export function groupExpensesByCategory(transactions) {
  const categories = {};

  for (const tx of transactions) {
    if (tx.type === 'out') {
      categories[tx.category] = (categories[tx.category] || 0) + tx.amount;
    }
  }

  return Object.entries(categories).map(([name, value]) => ({ name, value }));
}

/**
 * Progress within a challenge = days checked in out of the total duration.
 * For daily-limit challenges, a day counts as "won" when the participant
 * stayed at or under the limit; savings-type challenges count every check-in.
 * @param {import('../types.js').ChallengeCheckIn[]} checkIns
 * @param {number=} dailyLimitAmount
 * @returns {number}
 */
export function countDaysOnTrack(checkIns, dailyLimitAmount) {
  if (dailyLimitAmount === undefined) return checkIns.length;
  return checkIns.filter((ci) => ci.amountSpent <= dailyLimitAmount).length;
}

/**
 * @param {import('../types.js').ChallengeCheckIn[]} checkIns
 * @param {number} durationDays
 * @param {number=} dailyLimitAmount
 * @returns {number} 0..100
 */
export function challengeProgressPercent(checkIns, durationDays, dailyLimitAmount) {
  if (durationDays <= 0) return 0;
  return Math.min(100, calculatePercentage(countDaysOnTrack(checkIns, dailyLimitAmount), durationDays));
}

/* ======================================================================
   Phase 3 helpers — period bucketing, upcoming dues, budget sync
   ====================================================================== */

function toDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Today as a local YYYY-MM-DD string. */
export function todayString() {
  return toDateStr(new Date());
}

/**
 * Filter transactions into the period bucket (daily / weekly / monthly /
 * yearly) containing refDate. Weekly runs Monday to Sunday.
 * @param {import('../types.js').Transaction[]} transactions
 * @param {'daily'|'weekly'|'monthly'|'yearly'} period
 * @param {string=} refDate  YYYY-MM-DD, defaults to today
 * @returns {import('../types.js').Transaction[]}
 */
export function filterByPeriod(transactions, period, refDate = todayString()) {
  const [y, m] = refDate.split('-').map(Number);
  const date = new Date(y, m - 1, Number(refDate.slice(8, 10)));
  switch (period) {
    case 'daily':
      return transactions.filter(t => t.date.startsWith(toDateStr(date)));
    case 'weekly': {
      const monday = new Date(date);
      monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      const lo = toDateStr(monday);
      const hi = toDateStr(sunday);
      return transactions.filter(t => t.date >= lo && t.date <= hi);
    }
    case 'monthly':
      return transactions.filter(t => t.date.startsWith(toDateStr(date).slice(0, 7)));
    case 'yearly':
      return transactions.filter(t => t.date.startsWith(String(y)));
    default:
      return [...transactions];
  }
}

/**
 * Recurring items due on or after refDate, soonest first.
 * @param {import('../types.js').RecurringItem[]} items
 * @param {number=} limit
 * @param {string=} refDate  YYYY-MM-DD, defaults to today
 * @returns {import('../types.js').RecurringItem[]}
 */
export function upcomingDues(items, limit = 5, refDate = todayString()) {
  return items
    .filter(r => r.nextDueDate && r.nextDueDate >= refDate)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
    .slice(0, limit);
}

/**
 * Compute updated values for the budgets an expense delta touches.
 * Pure: returns [{ id, spentAmount, status }] ready for store.updateBudget().
 * amount may be negative (e.g. undoing a previously recorded expense on edit).
 * @param {import('../types.js').Budget[]} budgets
 * @param {{ groupId: string, eventTag: string, amount: number }} tx
 * @returns {{ id: string, spentAmount: number, status: import('../types.js').BudgetStatus }[]}
 */
export function adjustBudgetForExpense(budgets, tx) {
  if (!tx.eventTag) return [];
  return budgets
    .filter(b => b.groupId === tx.groupId && b.eventTag === tx.eventTag)
    .map(b => {
      const spent = b.spentAmount + tx.amount;
      return { id: b.id, spentAmount: spent, status: calculateBudgetStatus(b.allocatedAmount, spent) };
    });
}

/* ======================================================================
   Phase 4 helpers — budgets overview, goal/reserve, recurring schedule
   ====================================================================== */

/**
 * Aggregate a group's budgets for the overview ring.
 * spentWithin caps spent at the allocation so the ring can show
 * { spent, over, unspent } as three disjoint slices.
 * @param {import('../types.js').Budget[]} budgets
 * @returns {{ allocated: number, spent: number, spentWithin: number, over: number, unspent: number, percentUsed: number }}
 */
export function budgetSummary(budgets) {
  let allocated = 0;
  let spent = 0;
  for (const b of budgets) {
    allocated += b.allocatedAmount || 0;
    spent += b.spentAmount || 0;
  }
  const spentWithin = Math.min(spent, allocated);
  return {
    allocated,
    spent,
    spentWithin,
    over: Math.max(0, spent - allocated),
    unspent: Math.max(0, allocated - spent),
    // Uncapped: over-allocation should read as > 100%, not clamp to it.
    percentUsed: allocated > 0 ? Math.round((spent / allocated) * 100) : 0,
  };
}

/** True when a withdrawal of `amount` keeps the reserve balance non-negative. */
export function canWithdrawReserve(balance, amount) {
  return Number.isFinite(amount) && amount > 0 && amount <= (balance || 0);
}

/** Whole days from refDate to dateStr (negative = in the past). Both local YYYY-MM-DD. */
export function daysUntilDate(dateStr, refDate = todayString()) {
  if (!dateStr) return 0;
  const parse = s => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  return Math.round((parse(dateStr) - parse(refDate)) / 86400000);
}
