/**
 * Badge unlock rules. Evaluates against transactions and the member's
 * streak; returns new badge objects (never mutates the input).
 *
 * @param {import('../types.js').Badge[]} badges
 * @param {import('../types.js').Transaction[]} transactions
 * @param {number} streakCount
 * @returns {import('../types.js').Badge[]}
 */
export function evaluateBadges(badges, transactions, streakCount) {
  const updated = [...badges];

  const hasTransactions = transactions.length > 0;
  const totalSaved = transactions
    .filter((t) => t.type === 'in')
    .reduce((sum, t) => sum + t.amount, 0);

  return updated.map((badge) => {
    let unlocked = badge.isUnlocked;

    if (badge.id === 'badge_first_tx' && hasTransactions) {
      unlocked = true;
    } else if (badge.id === 'badge_streak_7' && streakCount >= 7) {
      unlocked = true;
    } else if (badge.id === 'badge_streak_30' && streakCount >= 30) {
      unlocked = true;
    } else if (badge.id === 'badge_saved_1k' && totalSaved >= 1000) {
      unlocked = true;
    } else if (badge.id === 'badge_saved_5k' && totalSaved >= 5000) {
      unlocked = true;
    }

    return {
      ...badge,
      isUnlocked: unlocked,
      unlockedAt: unlocked && !badge.isUnlocked ? new Date().toISOString() : badge.unlockedAt,
    };
  });
}
