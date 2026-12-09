import test from 'node:test';
import assert from 'node:assert';
import { evaluateBadges } from '../js/lib/badgeRules.js';

test('evaluateBadges unlocks correctly', () => {
  const baseBadges = [
    { id: 'badge_first_tx', isUnlocked: false },
    { id: 'badge_saved_1k', isUnlocked: false }
  ];
  const transactions = [{ type: 'in', amount: 1500 }];
  const result = evaluateBadges(baseBadges, transactions, 0);
  assert.strictEqual(result.find(b => b.id === 'badge_first_tx').isUnlocked, true);
  assert.strictEqual(result.find(b => b.id === 'badge_saved_1k').isUnlocked, true);
});
