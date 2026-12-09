/**
 * Module Smoke Test
 * Dynamically imports every .js file under /js to catch syntax errors and missing exports.
 * Stubs browser globals (document, window, location, localStorage, navigator) for Node.
 */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

// --- Stub browser globals BEFORE any module imports ---
const originalGlobals = {};

function stubGlobals() {
  // document stub
  const mockElement = {
    classList: {
      add: () => {},
      remove: () => {},
      toggle: () => {},
      contains: () => false,
    },
    appendChild: () => {},
    remove: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    createElement: () => mockElement,
    addEventListener: () => {},
    removeEventListener: () => {},
    contains: () => false,
  };

  globalThis.document = {
    getElementById: () => mockElement,
    querySelector: () => mockElement,
    querySelectorAll: () => [],
    createElement: () => mockElement,
    get body() { return mockElement; },
    get head() { return mockElement; },
    addEventListener: () => {},
    removeEventListener: () => {},
    contains: () => false,
  };

  // window stub
  globalThis.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    location: { hash: '' },
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      clear: () => {},
    },
    Chart: undefined,
    navigator: {
      userAgent: 'node',
    },
  };

  // location stub
  globalThis.location = { hash: '' };

  // localStorage stub (Node 20+ has experimental localStorage but needs flag)
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
  };

  // navigator stub — Node 21+ defines it as a getter-only global,
  // so use defineProperty instead of plain assignment
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: 'node' },
    configurable: true,
    writable: true,
  });

  // Chart stub (used in Dashboard.js, Budgets.js)
  globalThis.Chart = undefined;
}

function restoreGlobals() {
  for (const [key, value] of Object.entries(originalGlobals)) {
    if (value === undefined) {
      delete globalThis[key];
    } else {
      globalThis[key] = value;
    }
  }
}

// Run stubs immediately
stubGlobals();

// List of all JS modules to test
const MODULE_PATHS = [
  'js/types.js',
  'js/data.js',
  'js/lib/format.js',
  'js/lib/calculations.js',
  'js/lib/challenges.js',
  'js/lib/badgeRules.js',
  'js/lib/permissions.js',
  'js/lib/ai.js',
  'js/store.js',
  'js/router.js',
  'js/components/Modal.js',
  'js/components/Toast.js',
  'js/components/Header.js',
  'js/components/Sidebar.js',
  'js/components/BottomBar.js',
  'js/components/TransactionForm.js',
  'js/pages/Onboarding.js',
  'js/pages/Login.js',
  'js/pages/Register.js',
  'js/pages/Groups.js',
  'js/pages/Menu.js',
  'js/pages/Dashboard.js',
  'js/pages/Transactions.js',
  'js/pages/TransactionDetail.js',
  'js/pages/Budgets.js',
  'js/pages/Goals.js',
  'js/pages/Recurring.js',
  'js/pages/Challenges.js',
  'js/pages/ChallengeDetail.js',
  'js/pages/Badges.js',
  'js/pages/Reports.js',
  'js/pages/Members.js',
  'js/pages/Notifications.js',
  'js/pages/Settings.js',
  'js/app.js',
];

// Expected exports for each module (for verification)
const EXPECTED_EXPORTS = {
  'js/types.js': [], // JSDoc only, no runtime exports
  'js/data.js': ['MOCK_USER', 'MOCK_GROUPS', 'MOCK_MEMBERS', 'MOCK_TRANSACTIONS', 'MOCK_BUDGETS', 'MOCK_GOALS', 'MOCK_RECURRING', 'MOCK_CHALLENGES', 'MOCK_BADGES', 'MOCK_NOTIFICATIONS'],
  'js/lib/format.js': ['formatPeso', 'formatDate', 'formatDateTime', 'calculatePercentage', 'escapeHTML'],
  'js/lib/calculations.js': ['calculateTotals', 'calculateBudgetStatus', 'groupExpensesByCategory', 'countDaysOnTrack', 'challengeProgressPercent', 'todayString', 'filterByPeriod', 'upcomingDues', 'adjustBudgetForExpense', 'budgetSummary', 'canWithdrawReserve', 'daysUntilDate'],
  'js/lib/challenges.js': ['addDays', 'isOnTrackDay', 'computeStreak', 'longestStreak', 'countOnTrackDays', 'POINTS_PER_DAY', 'POINTS_PER_STREAK_DAY', 'computePoints', 'deriveChallengeStatus'],
  'js/lib/badgeRules.js': ['evaluateBadges'],
  'js/lib/permissions.js': ['can'],
  'js/lib/ai.js': ['parseTransaction', 'getCoachAdvice', 'parseLocal'],
  'js/store.js': ['store'],
  'js/router.js': ['defineRoute', 'render', 'navigate'],
  'js/components/Modal.js': ['openModal', 'closeModal', 'alertModal', 'confirmModal'],
  'js/components/Toast.js': ['showToast', 'toast'],
  'js/components/Header.js': ['Header'],
  'js/components/Sidebar.js': ['Sidebar'],
  'js/components/BottomBar.js': ['BottomBar'],
  'js/components/TransactionForm.js': ['INCOME_CATEGORIES', 'EXPENSE_CATEGORIES', 'assertCanEditGroupTransactions', 'txnFormContent', 'mountTxnForm', 'collectTxnForm', 'openAddTransactionModal', 'openEditTransactionModal', 'deleteTransactionAndSync', 'applyParsedToForm'],
  'js/pages/Onboarding.js': ['Onboarding'],
  'js/pages/Login.js': ['Login'],
  'js/pages/Register.js': ['Register'],
  'js/pages/Groups.js': ['Groups'],
  'js/pages/Menu.js': ['Menu'],
  'js/pages/Dashboard.js': ['Dashboard'],
  'js/pages/Transactions.js': ['Transactions'],
  'js/pages/TransactionDetail.js': ['TransactionDetail'],
  'js/pages/Budgets.js': ['Budgets', 'budgetFormContent', 'collectBudgetForm', 'openAddBudgetModal', 'openEditBudgetModal'],
  'js/pages/Goals.js': ['Goals', 'goalFormContent', 'collectGoalForm', 'openAddGoalModal', 'openEditGoalModal'],
  'js/pages/Recurring.js': ['Recurring', 'recurringFormContent', 'collectRecurringForm', 'openAddRecurringModal', 'openEditRecurringModal'],
  'js/pages/Challenges.js': ['Challenges', 'challengeFormContent', 'collectChallengeForm'],
  'js/pages/ChallengeDetail.js': ['ChallengeDetail'],
  'js/pages/Badges.js': ['Badges'],
  'js/pages/Reports.js': ['Reports'],
  'js/pages/Members.js': ['Members'],
  'js/pages/Notifications.js': ['Notifications'],
  'js/pages/Settings.js': ['Settings'],
  'js/app.js': [], // App entry point, no named exports expected
};

test('smoke test: all modules import without syntax errors', async () => {
  const failures = [];

  for (const modulePath of MODULE_PATHS) {
    const fullPath = path.resolve(modulePath);

    // Verify file exists
    if (!fs.existsSync(fullPath)) {
      failures.push({ module: modulePath, error: 'File not found' });
      continue;
    }

    try {
      // Dynamic import - this will throw on syntax errors
      const module = await import('file://' + fullPath);

      // Verify expected exports exist
      const expected = EXPECTED_EXPORTS[modulePath] || [];
      for (const exportName of expected) {
        if (!(exportName in module)) {
          failures.push({ module: modulePath, error: `Missing expected export: ${exportName}` });
        }
      }

      // Verify module is an object (ES module)
      if (typeof module !== 'object' || module === null) {
        failures.push({ module: modulePath, error: 'Module did not evaluate to an object' });
      }

    } catch (err) {
      failures.push({ module: modulePath, error: err.message });
    }
  }

  // Report results
  if (failures.length > 0) {
    console.error('\n=== SMOKE TEST FAILURES ===');
    for (const f of failures) {
      console.error(`  ${f.module}: ${f.error}`);
    }
    assert.fail(`${failures.length} module(s) failed to import`);
  } else {
    console.log(`\n✓ All ${MODULE_PATHS.length} modules imported successfully`);
  }
});

test('smoke test: verify critical shared exports are functions/objects', async () => {
  // Import critical modules and verify their exports are callable/usable
  const format = await import('file://' + path.resolve('js/lib/format.js'));
  const calculations = await import('file://' + path.resolve('js/lib/calculations.js'));
  const permissions = await import('file://' + path.resolve('js/lib/permissions.js'));
  const ai = await import('file://' + path.resolve('js/lib/ai.js'));
  const store = await import('file://' + path.resolve('js/store.js'));
  const router = await import('file://' + path.resolve('js/router.js'));

  // format.js
  assert.strictEqual(typeof format.formatPeso, 'function');
  assert.strictEqual(typeof format.formatDate, 'function');
  assert.strictEqual(typeof format.escapeHTML, 'function');

  // calculations.js
  assert.strictEqual(typeof calculations.calculateTotals, 'function');
  assert.strictEqual(typeof calculations.filterByPeriod, 'function');
  assert.strictEqual(typeof calculations.upcomingDues, 'function');

  // permissions.js
  assert.strictEqual(typeof permissions.can, 'function');

  // ai.js
  assert.strictEqual(typeof ai.parseTransaction, 'function');
  assert.strictEqual(typeof ai.getCoachAdvice, 'function');
  assert.strictEqual(typeof ai.parseLocal, 'function');

  // store.js
  assert.ok(store.store);
  assert.strictEqual(typeof store.store.transactions, 'object');
  assert.strictEqual(typeof store.store.budgets, 'object');

  // router.js
  assert.strictEqual(typeof router.defineRoute, 'function');
  assert.strictEqual(typeof router.navigate, 'function');
  assert.strictEqual(typeof router.render, 'function');
});