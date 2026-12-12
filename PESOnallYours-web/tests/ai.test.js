import test from 'node:test';
import assert from 'node:assert';
import {
  parseLocal, sanitizeParsed, extractAmount, extractDate,
  buildCoachSummary, sanitizeSummary, coachLocal, sanitizeCoach,
} from '../js/lib/aiShared.js';

const TODAY = '2026-12-06'; // a Sunday

test('Smart Entry demo sentence', () => {
  const r = parseLocal('paid 350 for tarpaulin for foundation week yesterday', TODAY);
  assert.equal(r.type, 'expense');
  assert.equal(r.amount, 350);
  assert.equal(r.category, 'Marketing');
  assert.equal(r.eventTag, 'Foundation Week');
  assert.equal(r.date, '2026-12-05');
});

test('income and Taglish', () => {
  const r = parseLocal('Received 2,000 contributions from members', TODAY);
  assert.equal(r.type, 'income');
  assert.equal(r.amount, 2000);
  assert.equal(r.category, 'Contributions');
  assert.equal(parseLocal('nagbayad ako ng 120 pamasahe kahapon', TODAY).category, 'Transport');
  assert.equal(parseLocal('bumili ng 500 pagkain kahapon', TODAY).date, '2026-12-05');
});

test('amount parsing', () => {
  assert.equal(extractAmount('spent ₱1,500.50 on venue'), 1500.5);
  assert.equal(extractAmount('got 2k from sponsor'), 2000);
  assert.equal(extractAmount('no number here'), 0);
});

test('relative dates', () => {
  assert.equal(extractDate('3 days ago', TODAY), '2026-12-03');
  assert.equal(extractDate('last friday', TODAY), '2026-12-04');
  assert.equal(extractDate('on dec 1', TODAY), '2026-12-01');
  assert.equal(extractDate('nothing', TODAY), TODAY);
});

test('sanitizeParsed rejects bad model output', () => {
  const r = sanitizeParsed({ type: 'income', amount: '-5', category: 'Food', date: 'tomorrow-ish', eventTag: 'x'.repeat(99) }, TODAY);
  assert.equal(r.amount, 0);
  assert.equal(r.category, 'Other Income'); // Food is not an income category
  assert.equal(r.date, TODAY);
  assert.equal(r.eventTag.length, 40);
  assert.equal(sanitizeParsed(null, TODAY).type, 'expense');
});

test('coach summary is aggregate only', () => {
  const s = buildCoachSummary({
    month: { totalIncome: 10000, totalExpenses: 8000 },
    expenseByCategory: [{ name: 'Food', value: 5000 }, { name: 'Venue', value: 3000 }],
    budgets: [{ id: 'b1', groupId: 'g1', title: 'Orientation', allocatedAmount: 20000, spentAmount: 18400 }],
    goals: [{ id: 'g', title: 'Fund', targetAmount: 50000, currentAmount: 25000, daysLeft: 20 }],
    challenge: { title: 'Under 150', progressPercent: 21.4, daysLeft: 9 },
  });
  assert.equal(s.spendingRatioPercent, 80);
  assert.deepEqual(s.topCategories[0], { category: 'Food', percentOfExpenses: 63 });
  assert.equal(s.budgets[0].percentUsed, 92);
  const json = JSON.stringify(s);
  assert.ok(!json.includes('groupId') && !json.includes('"id"'));
});

test('sanitizeSummary strips unknown fields (names, emails, rows)', () => {
  const s = sanitizeSummary({ totalIncome: 1, members: [{ name: 'Juan', email: 'j@x.com' }], transactions: [1, 2], budgets: [{ title: 'A', percentUsed: 50, secret: 'x' }] });
  const json = JSON.stringify(s);
  assert.ok(!json.includes('Juan') && !json.includes('j@x.com') && !json.includes('secret') && !json.includes('transactions'));
});

test('coachLocal and sanitizeCoach', () => {
  const r = coachLocal({ totalIncome: 1000, totalExpenses: 2000, balance: -1000, budgets: [{ title: 'Halloween', percentUsed: 107 }] });
  assert.ok(r.warnings.length >= 1);
  assert.ok(r.suggestions.length >= 2 && r.suggestions.length <= 3);
  assert.equal(sanitizeCoach({ advice: '', suggestions: [] }), null);
  assert.equal(sanitizeCoach({ advice: 'ok', suggestions: ['a', 'b', 'c', 'd'] }).suggestions.length, 3);
});

// --- Smart Entry offline parser: direction words and Taglish ---
import { parseLocal as _pl } from '../js/lib/aiShared.js';
import test2 from 'node:test';
import assert2 from 'node:assert/strict';
const T = '2026-12-12';
test2('offline: "money in, 500 from my ninong" is income', () => {
  const r = _pl('money in, 500 from my ninong', T);
  assert2.equal(r.type, 'income'); assert2.equal(r.amount, 500);
  assert2.ok(!/money in/i.test(r.notes), r.notes);
});
test2('offline: "money out 200 for snacks" is expense', () => {
  const r = _pl('money out 200 for snacks', T);
  assert2.equal(r.type, 'expense'); assert2.equal(r.category, 'Food');
});
test2('offline: allowance / gift / aguinaldo are income', () => {
  for (const t of ['got 1000 allowance', 'received gift 300', 'aguinaldo 2000']) assert2.equal(_pl(t, T).type, 'income', t);
});
test2('offline: "bought snacks from jollibee 200" stays expense', () => {
  assert2.equal(_pl('bought snacks from jollibee 200', T).type, 'expense');
  assert2.equal(_pl('snacks from jollibee 200', T).type, 'expense');
});
test2('offline: "500 for miscellaneous" maps to Miscellaneous', () => {
  const r = _pl('500 for miscellaneous', T);
  assert2.equal(r.type, 'expense'); assert2.equal(r.category, 'Miscellaneous');
});
