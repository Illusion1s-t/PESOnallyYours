import test from 'node:test';
import assert from 'node:assert';
import {
  addDays, isOnTrackDay, computeStreak, longestStreak,
  countOnTrackDays, computePoints, deriveChallengeStatus,
  POINTS_PER_DAY, POINTS_PER_STREAK_DAY,
} from '../js/lib/challenges.js';

const TODAY = '2026-12-06';
const d = (n) => addDays(TODAY, n); // relative to a fixed today

test('addDays walks local dates without TZ drift', () => {
  assert.strictEqual(addDays('2026-02-27', 1), '2026-02-28');
  assert.strictEqual(addDays('2026-01-31', 1), '2026-02-01');
  assert.strictEqual(addDays('2026-12-31', -1), '2026-12-30');
  assert.strictEqual(addDays(TODAY, 0), TODAY);
});

test('isOnTrackDay respects the daily limit', () => {
  assert.strictEqual(isOnTrackDay(150, 150), true);
  assert.strictEqual(isOnTrackDay(151, 150), false);
  // No limit (savings type) → every check-in counts.
  assert.strictEqual(isOnTrackDay(999, undefined), true);
  // A 0 limit ("no-spend") only accepts exactly 0.
  assert.strictEqual(isOnTrackDay(0, 0), true);
  assert.strictEqual(isOnTrackDay(1, 0), false);
});

test('computeStreak counts consecutive on-track days ending at today', () => {
  // Three straight on-track days up to and including today.
  const checkIns = [
    { date: d(-2), amountSpent: 100 },
    { date: d(-1), amountSpent: 100 },
    { date: d(0), amountSpent: 100 },
  ];
  assert.strictEqual(computeStreak(checkIns, 150, TODAY), 3);
});

test('computeStreak: an over-limit day resets it', () => {
  const checkIns = [
    { date: d(-3), amountSpent: 100 },
    { date: d(-2), amountSpent: 999 }, // over limit → break
    { date: d(-1), amountSpent: 100 },
    { date: d(0), amountSpent: 100 },
  ];
  // Walk back from today: 2 consecutive on-track days (yesterday, today).
  assert.strictEqual(computeStreak(checkIns, 150, TODAY), 2);
});

test('computeStreak: a missed day resets it', () => {
  const checkIns = [
    { date: d(-5), amountSpent: 100 },
    { date: d(-1), amountSpent: 100 }, // gap from -5 to -1
    { date: d(0), amountSpent: 100 },
  ];
  assert.strictEqual(computeStreak(checkIns, 150, TODAY), 2);
});

test('computeStreak: today not recorded does not break the run', () => {
  // Last on-track day was yesterday; streak of 2 still stands.
  const checkIns = [
    { date: d(-2), amountSpent: 100 },
    { date: d(-1), amountSpent: 100 },
  ];
  assert.strictEqual(computeStreak(checkIns, 150, TODAY), 2);
});

test('computeStreak: nothing on track → 0', () => {
  assert.strictEqual(computeStreak([], 150, TODAY), 0);
  assert.strictEqual(
    computeStreak([{ date: d(0), amountSpent: 500 }], 150, TODAY), 0,
  );
});

test('longestStreak finds the best run anywhere in history', () => {
  const checkIns = [
    { date: d(-9), amountSpent: 100 },
    { date: d(-8), amountSpent: 100 },
    { date: d(-1), amountSpent: 100 },
    { date: d(0), amountSpent: 100 },
  ];
  // Two separate runs of length 2 → longest is 2.
  assert.strictEqual(longestStreak(checkIns, 150), 2);

  const checkIns2 = [
    { date: d(-4), amountSpent: 100 },
    { date: d(-3), amountSpent: 100 },
    { date: d(-2), amountSpent: 100 },
    { date: d(0), amountSpent: 100 },
  ];
  assert.strictEqual(longestStreak(checkIns2, 150), 3);
});

test('countOnTrackDays counts days within the limit', () => {
  const checkIns = [
    { date: d(-2), amountSpent: 100 },
    { date: d(-1), amountSpent: 200 },
    { date: d(0), amountSpent: 50 },
  ];
  assert.strictEqual(countOnTrackDays(checkIns, 150), 2);
});

test('computePoints applies the base + streak bonus', () => {
  // 3 on-track days → 30 base; longest streak of 3 → +15 bonus = 45.
  const checkIns = [
    { date: d(-2), amountSpent: 100 },
    { date: d(-1), amountSpent: 100 },
    { date: d(0), amountSpent: 100 },
  ];
  const expected = 3 * POINTS_PER_DAY + 3 * POINTS_PER_STREAK_DAY;
  assert.strictEqual(computePoints(checkIns, 150), expected);
  assert.strictEqual(computePoints([], 150), 0);
});

test('deriveChallengeStatus buckets by dates', () => {
  assert.strictEqual(deriveChallengeStatus(d(1), d(31), TODAY), 'upcoming');
  assert.strictEqual(deriveChallengeStatus(d(-5), d(9), TODAY), 'active');
  assert.strictEqual(deriveChallengeStatus(d(-31), d(-1), TODAY), 'completed');
  // Missing dates fall through to active.
  assert.strictEqual(deriveChallengeStatus(null, null, TODAY), 'active');
});
