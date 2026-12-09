import test from 'node:test';
import assert from 'node:assert';
import {
  calculateTotals, calculateBudgetStatus,
  filterByPeriod, upcomingDues, adjustBudgetForExpense, budgetSummary,
  canWithdrawReserve, daysUntilDate,
} from '../js/lib/calculations.js';

test('calculateTotals calculates correctly', () => {
  const transactions = [
    { type: 'in', amount: 5000 },
    { type: 'out', amount: 1500 }
  ];
  const { totalIncome, totalExpenses, balance } = calculateTotals(transactions);
  assert.strictEqual(totalIncome, 5000);
  assert.strictEqual(totalExpenses, 1500);
  assert.strictEqual(balance, 3500);
});

test('calculateBudgetStatus returns correct status', () => {
  assert.strictEqual(calculateBudgetStatus(10000, 7000), 'on_track');
  assert.strictEqual(calculateBudgetStatus(10000, 9000), 'near_limit');
  assert.strictEqual(calculateBudgetStatus(10000, 10000), 'over');
});

const tx = (id, date, type, amount, extra = {}) => ({ id, date, type, amount, ...extra });

test('filterByPeriod buckets daily/weekly/monthly/yearly', () => {
  // Wednesday 2026-12-02 -> week = Mon 2026-11-30 .. Sun 2026-12-06
  const all = [
    tx('d', '2026-12-02', 'in', 10),
    tx('yesterday', '2026-12-01', 'out', 1),
    tx('monday', '2026-11-30', 'out', 2),
    tx('sunday', '2026-12-06', 'out', 3),
    tx('last-month', '2026-11-15', 'out', 4),
    tx('older-year', '2025-12-02', 'out', 5),
  ];
  assert.deepStrictEqual(filterByPeriod(all, 'daily', '2026-12-02').map(t => t.id), ['d']);
  assert.deepStrictEqual(
    filterByPeriod(all, 'weekly', '2026-12-02').map(t => t.id),
    ['d', 'yesterday', 'monday', 'sunday'],
  );
  assert.deepStrictEqual(
    filterByPeriod(all, 'monthly', '2026-12-02').map(t => t.id),
    ['d', 'yesterday', 'sunday'],
  );
  assert.deepStrictEqual(
    filterByPeriod(all, 'yearly', '2026-12-02').map(t => t.id),
    ['d', 'yesterday', 'monday', 'sunday', 'last-month'],
  );
  // Week boundary: Sunday belongs to the week that STARTS Monday before it
  assert.deepStrictEqual(
    filterByPeriod(all, 'weekly', '2026-12-06').map(t => t.id),
    ['d', 'yesterday', 'monday', 'sunday'],
  );
  assert.deepStrictEqual(filterByPeriod(all, 'weekly', '2026-12-07').map(t => t.id), []);
});

test('filterByPeriod week crosses month boundary', () => {
  // 2026-12-29 is a Tuesday; its week = Mon 2026-12-28 .. Sun 2027-01-03
  const all = [
    tx('in', '2026-12-28', 'in', 1),
    tx('out', '2027-01-01', 'out', 2),
    tx('late', '2027-01-03', 'out', 3),
    tx('after', '2027-01-04', 'out', 4),
  ];
  assert.deepStrictEqual(
    filterByPeriod(all, 'weekly', '2026-12-29').map(t => t.id),
    ['in', 'out', 'late'],
  );
});

test('upcomingDues sorts and caps', () => {
  const items = [
    { id: 'r1', nextDueDate: '2026-12-15' },
    { id: 'r2', nextDueDate: '2026-12-07' },
    { id: 'r3', nextDueDate: '2026-11-30' }, // in the past
    { id: 'r4' }, // no date
  ];
  const due = upcomingDues(items, 2, '2026-12-06');
  assert.deepStrictEqual(due.map(r => r.id), ['r2', 'r1']);
});

test('budgetSummary aggregates and caps the ring slices', () => {
  const budgets = [
    { allocatedAmount: 100, spentAmount: 90 },
    { allocatedAmount: 100, spentAmount: 130 }, // 30 over
  ];
  const s = budgetSummary(budgets);
  assert.strictEqual(s.allocated, 200);
  assert.strictEqual(s.spent, 220);
  assert.strictEqual(s.spentWithin, 200); // capped at allocation
  assert.strictEqual(s.over, 20); // 220 - 200
  assert.strictEqual(s.unspent, 0);
  assert.strictEqual(s.percentUsed, 110); // uncapped, rounds up past 100
});

test('budgetSummary handles empty and zero-allocation cases', () => {
  assert.deepStrictEqual(
    budgetSummary([]),
    { allocated: 0, spent: 0, spentWithin: 0, over: 0, unspent: 0, percentUsed: 0 },
  );
  const s = budgetSummary([{ allocatedAmount: 0, spentAmount: 40 }]);
  assert.strictEqual(s.spentWithin, 0);
  assert.strictEqual(s.over, 40);
  assert.strictEqual(s.unspent, 0);
  assert.strictEqual(s.percentUsed, 0); // no allocation -> 0%, no divide-by-zero
});

test('canWithdrawReserve guards the reserve balance', () => {
  assert.strictEqual(canWithdrawReserve(1000, 1000), true); // exactly the balance
  assert.strictEqual(canWithdrawReserve(1000, 999.99), true);
  assert.strictEqual(canWithdrawReserve(1000, 1000.01), false); // exceeds
  assert.strictEqual(canWithdrawReserve(1000, 0), false); // must be positive
  assert.strictEqual(canWithdrawReserve(1000, -5), false);
  assert.strictEqual(canWithdrawReserve(1000, NaN), false);
  assert.strictEqual(canWithdrawReserve(null, 10), false); // missing balance
  assert.strictEqual(canWithdrawReserve(0, 10), false);
});

test('daysUntilDate counts whole local days', () => {
  assert.strictEqual(daysUntilDate('2026-12-06', '2026-12-06'), 0);
  assert.strictEqual(daysUntilDate('2026-12-09', '2026-12-06'), 3);
  assert.strictEqual(daysUntilDate('2026-11-28', '2026-12-06'), -8);
  assert.strictEqual(daysUntilDate('2027-01-06', '2026-12-06'), 31); // crosses month
  assert.strictEqual(daysUntilDate(''), 0); // no deadline
});

test('adjustBudgetForExpense only touches matching budgets', () => {
  const budgets = [
    { id: 'b1', groupId: 'g1', eventTag: 'Halloween', allocatedAmount: 100, spentAmount: 90 },
    { id: 'b2', groupId: 'g1', eventTag: 'Team', allocatedAmount: 100, spentAmount: 10 },
    { id: 'b3', groupId: 'g2', eventTag: 'Halloween', allocatedAmount: 100, spentAmount: 0 },
  ];
  const updates = adjustBudgetForExpense(budgets, { groupId: 'g1', eventTag: 'Halloween', amount: 20 });
  assert.deepStrictEqual(updates, [
    { id: 'b1', spentAmount: 110, status: 'over' },
  ]);
  // No eventTag -> no budgets touched
  assert.deepStrictEqual(
    adjustBudgetForExpense(budgets, { groupId: 'g1', amount: 20 }),
    [],
  );
});
