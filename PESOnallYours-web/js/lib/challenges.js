/**
 * Pure streak and points logic for challenges. All date math works on
 * local YYYY-MM-DD strings; every function takes an explicit `today`
 * so it can be unit-tested against a fixed date.
 */

/** @param {Date} d @returns {string} local YYYY-MM-DD */
function toDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** @param {string} dateStr @returns {Date} */
function parseDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole-day offset on a YYYY-MM-DD string (local, no TZ drift). */
export function addDays(dateStr, n) {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

/**
 * A check-in is "on track" when the amount stayed within the daily limit.
 * Savings-type challenges (no limit) count every check-in as on track.
 * A limit of 0 ("no-spend") only counts a check-in of exactly 0.
 * @param {number} amountSpent
 * @param {number=} dailyLimitAmount
 */
export function isOnTrackDay(amountSpent, dailyLimitAmount) {
  if (dailyLimitAmount === undefined || dailyLimitAmount === null) return true;
  return amountSpent <= dailyLimitAmount;
}

/**
 * Current streak: consecutive on-track days ending at `today`.
 * An unrecorded `today` does not break the streak — the count walks
 * back from the most recent day (today if recorded, else yesterday).
 * A missed day or an over-limit day stops the count.
 * @param {import('../types.js').ChallengeCheckIn[]} checkIns
 * @param {number=} dailyLimitAmount
 * @param {string} [today]  YYYY-MM-DD, defaults to the actual today
 * @returns {number}
 */
export function computeStreak(checkIns, dailyLimitAmount, today) {
  const t = today || toDateStr(new Date());
  const onTrack = new Set(
    checkIns.filter(ci => isOnTrackDay(ci.amountSpent, dailyLimitAmount)).map(ci => ci.date),
  );
  let cursor = onTrack.has(t) ? t : addDays(t, -1);
  if (!onTrack.has(cursor)) return 0;
  let streak = 0;
  while (onTrack.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/**
 * Longest run of consecutive on-track days anywhere in the history.
 * @param {import('../types.js').ChallengeCheckIn[]} checkIns
 * @param {number=} dailyLimitAmount
 * @returns {number}
 */
export function longestStreak(checkIns, dailyLimitAmount) {
  const days = [...new Set(
    checkIns.filter(ci => isOnTrackDay(ci.amountSpent, dailyLimitAmount)).map(ci => ci.date),
  )].sort();
  let best = 0, run = 0, prev = null;
  for (const day of days) {
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/** Count of on-track check-in days (one check-in per day by construction). */
export function countOnTrackDays(checkIns, dailyLimitAmount) {
  return checkIns.filter(ci => isOnTrackDay(ci.amountSpent, dailyLimitAmount)).length;
}

/** Points scale: 10 per on-track day, plus a 5-point-per-day bonus on the longest streak. */
export const POINTS_PER_DAY = 10;
export const POINTS_PER_STREAK_DAY = 5;

/**
 * @param {import('../types.js').ChallengeCheckIn[]} checkIns
 * @param {number=} dailyLimitAmount
 * @returns {number}
 */
export function computePoints(checkIns, dailyLimitAmount) {
  return countOnTrackDays(checkIns, dailyLimitAmount) * POINTS_PER_DAY
    + longestStreak(checkIns, dailyLimitAmount) * POINTS_PER_STREAK_DAY;
}

/**
 * Status straight from the dates: completed once past the end date,
 * upcoming before the start date, active in between.
 * @param {string} startDate
 * @param {string} endDate
 * @param {string} [today]
 * @returns {import('../types.js').ChallengeStatus}
 */
export function deriveChallengeStatus(startDate, endDate, today) {
  const t = today || toDateStr(new Date());
  if (endDate && endDate < t) return 'completed';
  if (startDate && startDate > t) return 'upcoming';
  return 'active';
}
