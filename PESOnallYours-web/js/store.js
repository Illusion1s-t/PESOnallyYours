import {
  MOCK_USER, MOCK_GROUPS, MOCK_MEMBERS, MOCK_TRANSACTIONS,
  MOCK_BUDGETS, MOCK_GOALS, MOCK_RECURRING, MOCK_CHALLENGES,
  MOCK_BADGES, MOCK_NOTIFICATIONS,
} from './data.js';
import { canWithdrawReserve } from './lib/calculations.js';
import { computePoints } from './lib/challenges.js';

const STORAGE_KEY = 'psoy-store-v1';
const STORAGE_VERSION = 3;

/** Default app settings (per group currency comes from groups). */
const DEFAULT_SETTINGS = () => ({
  defaultEntryType: 'expense',
  weekStartDay: 'Sunday',
  currency: 'PHP',
});

/** Default notification preferences. */
const DEFAULT_NOTIFICATION_PREFS = () => ({
  billReminders: true,
  budgetAlerts: true,
  weeklySummary: false,
});

/** Monotonic suffix so two ledger entries in the same ms keep unique ids. */
let ledgerSeq = 0;

/** Create initial state from mock data */
function createInitialState() {
  return {
    user: { ...MOCK_USER },
    groups: MOCK_GROUPS.map(g => ({ ...g })),
    activeGroupId: MOCK_GROUPS[0]?.id || null,
    members: MOCK_MEMBERS.map(m => ({ ...m })),
    transactions: MOCK_TRANSACTIONS.map(t => ({ ...t })),
    budgets: MOCK_BUDGETS.map(b => ({ ...b })),
    goals: MOCK_GOALS.map(g => ({ ...g })),
    recurringItems: MOCK_RECURRING.map(r => ({ ...r })),
    fundLedger: [],
    challenges: MOCK_CHALLENGES.map(c => ({ ...c, userCheckIns: [...(c.userCheckIns || [])] })),
    badges: MOCK_BADGES.map(b => ({ ...b })),
    notifications: MOCK_NOTIFICATIONS.map(n => ({ ...n })),
    settings: DEFAULT_SETTINGS(),
    notificationPrefs: DEFAULT_NOTIFICATION_PREFS(),
    publishedReports: seedPublishedReports(),
  };
}

/** The current month is seeded as published so Members have a report to see. */
function seedPublishedReports() {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return { [monthKey]: { publishedAt: new Date().toISOString(), by: 'Jose Reyes' } };
}

/**
 * Build one audit entry for the group fund ledger. Every goal or reserve
 * change appends one — nothing mutates funds without a record.
 */
function fundLedgerEntry(user, groupId, action, amount, note) {
  return {
    id: `fl${Date.now()}-${ledgerSeq++}`,
    groupId,
    action,
    amount: amount || 0,
    note: note || '',
    timestamp: new Date().toISOString(),
    userId: user.id,
    userName: user.name,
  };
}

/** Deep clone for safe persistence */
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/** Simple store object; persisted to localStorage under versioned key. */
const store = {
  ...createInitialState(),

  /** Subscribe to store changes */
  _listeners: new Set(),
  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  },
  _notify() {
    this._listeners.forEach(fn => fn(this));
    this._persist();
  },

  /** Persist current state to localStorage */
  _persist() {
    try {
      const payload = {
        version: STORAGE_VERSION,
        user: this.user,
        groups: this.groups,
        activeGroupId: this.activeGroupId,
        members: this.members,
        transactions: this.transactions,
        budgets: this.budgets,
        goals: this.goals,
        fundLedger: this.fundLedger,
        recurringItems: this.recurringItems,
        challenges: this.challenges,
        badges: this.badges,
        notifications: this.notifications,
        settings: this.settings,
        notificationPrefs: this.notificationPrefs,
        publishedReports: this.publishedReports,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('[store] Failed to persist:', e);
    }
  },

  /** Hydrate from localStorage if available and version matches */
  _hydrate() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const payload = JSON.parse(saved);
      if (payload.version !== STORAGE_VERSION) {
        console.log('[store] Version mismatch, using fresh data');
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      Object.assign(this, payload);
      // Ensure nested arrays are properly initialized
      this.challenges.forEach(c => { if (!c.userCheckIns) c.userCheckIns = []; });
      this.fundLedger = this.fundLedger || [];
      this.settings = this.settings || DEFAULT_SETTINGS();
      this.notificationPrefs = this.notificationPrefs || DEFAULT_NOTIFICATION_PREFS();
      this.publishedReports = this.publishedReports || {};
    } catch (e) {
      console.warn('[store] Failed to hydrate:', e);
      localStorage.removeItem(STORAGE_KEY);
    }
  },

  /** Reset to demo data (clears localStorage) */
  resetDemoData() {
    const initial = createInitialState();
    Object.assign(this, initial);
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    this._notify();
  },

  // --- Actions ---

  setActiveGroup(id) {
    this.activeGroupId = id;
    this._notify();
  },

  setRole(role) {
    this.user.currentRole = role;
    this._notify();
  },

  addTransaction(tx) {
    const id = `t${Date.now()}`;
    const newTx = {
      ...tx, id,
      auditTrail: [{
        id: `a${Date.now()}`,
        transactionId: id,
        timestamp: new Date().toISOString(),
        action: 'created',
        userId: this.user.id,
        userName: this.user.name,
        details: 'Created',
      }],
    };
    this.transactions.unshift(newTx);
    this._notify();
    return newTx;
  },

  updateTransaction(id, patch) {
    const tx = this.transactions.find(t => t.id === id);
    if (tx) {
      Object.assign(tx, patch);
      tx.auditTrail.push({
        id: `a${Date.now()}`,
        transactionId: id,
        timestamp: new Date().toISOString(),
        action: 'updated',
        userId: this.user.id,
        userName: this.user.name,
        details: Object.keys(patch).join(', '),
      });
      this._notify();
    }
  },

  deleteTransaction(id) {
    this.transactions = this.transactions.filter(t => t.id !== id);
    this._notify();
  },

  addBudget(b) {
    const newB = { ...b, id: `b${Date.now()}` };
    this.budgets.push(newB);
    this._notify();
    return newB;
  },

  updateBudget(id, patch) {
    const b = this.budgets.find(b => b.id === id);
    if (b) { Object.assign(b, patch); this._notify(); }
  },

  deleteBudget(id) {
    this.budgets = this.budgets.filter(b => b.id !== id);
    this._notify();
  },

  addGoal(g) {
    const newG = { ...g, id: `goal${Date.now()}` };
    this.goals.push(newG);
    this.fundLedger.unshift(fundLedgerEntry(this.user, g.groupId, 'goal_created', 0, `Goal created: ${g.title}`));
    this._notify();
    return newG;
  },

  updateGoal(id, patch) {
    const g = this.goals.find(g => g.id === id);
    if (g) {
      Object.assign(g, patch);
      const note = ['targetAmount', 'currentAmount']
        .filter(k => patch[k] !== undefined)
        .map(k => `${k}: ${patch[k]}`)
        .join(', ') || Object.keys(patch).join(', ');
      this.fundLedger.unshift(fundLedgerEntry(this.user, g.groupId, 'goal_updated', patch.currentAmount ?? 0, `Goal updated: ${g.title} (${note})`));
      this._notify();
    }
  },

  deleteGoal(id) {
    const g = this.goals.find(g => g.id === id);
    this.goals = this.goals.filter(x => x.id !== id);
    if (g) this.fundLedger.unshift(fundLedgerEntry(this.user, g.groupId, 'goal_deleted', 0, `Goal deleted: ${g.title}`));
    this._notify();
  },

  /**
   * Deposit to the group's reserve fund. Every change is ledgered.
   * @param {number} amount  positive amount in group currency
   * @param {string} [note]
   */
  depositReserve(amount, note) {
    const group = this.groups.find(g => g.id === this.activeGroupId);
    if (!group || !Number.isFinite(amount) || amount <= 0) return false;
    group.reserveBalance = (group.reserveBalance || 0) + amount;
    this.fundLedger.unshift(fundLedgerEntry(this.user, group.id, 'deposit', amount, note));
    this._notify();
    return true;
  },

  /**
   * Withdraw from the group's reserve. Blocked when the amount would
   * take the balance negative (see canWithdrawReserve).
   */
  withdrawReserve(amount, note) {
    const group = this.groups.find(g => g.id === this.activeGroupId);
    if (!group || !canWithdrawReserve(group.reserveBalance || 0, amount)) return false;
    group.reserveBalance = (group.reserveBalance || 0) - amount;
    this.fundLedger.unshift(fundLedgerEntry(this.user, group.id, 'withdraw', -amount, note));
    this._notify();
    return true;
  },

  /** Ledger entries for the active group, newest first. */
  fundLedgerForGroup(groupId = this.activeGroupId) {
    return this.fundLedger.filter(e => e.groupId === groupId);
  },

  addRecurring(r) {
    const newR = { ...r, id: `r${Date.now()}` };
    this.recurringItems.push(newR);
    this._notify();
    return newR;
  },

  updateRecurring(id, patch) {
    const r = this.recurringItems.find(r => r.id === id);
    if (r) { Object.assign(r, patch); this._notify(); }
  },

  deleteRecurring(id) {
    this.recurringItems = this.recurringItems.filter(r => r.id !== id);
    this._notify();
  },

  addChallenge(data) {
    const c = {
      ...data,
      id: `c${Date.now()}`,
      targetAmount: data.targetAmount ?? 0,
      isJoined: false,
      userCheckIns: [],
      userPoints: 0,
      participants: [],
    };
    this.challenges.push(c);
    this._notify();
    return c;
  },

  /**
   * Log (or replace) the signed-in member's check-in for a date. A day
   * counts toward the streak only when it stays within the limit; the
   * stored points are recomputed from the full history.
   * @returns {boolean} whether a challenge was found
   */
  checkInChallenge(challengeId, checkIn) {
    const c = this.challenges.find(x => x.id === challengeId);
    if (!c) return false;
    const kept = c.userCheckIns.filter(ci => ci.date !== checkIn.date);
    kept.push(checkIn);
    kept.sort((a, b) => a.date.localeCompare(b.date));
    c.userCheckIns = kept;
    c.userPoints = computePoints(kept, c.dailyLimitAmount);
    this._notify();
    return true;
  },

  /** Mark the challenge joined; seeds the participant list with the member. */
  joinChallenge(challengeId) {
    const c = this.challenges.find(x => x.id === challengeId);
    if (!c) return false;
    c.isJoined = true;
    if (!c.participants.some(p => p.memberId === this.user.id)) {
      c.participants.push({
        memberId: this.user.id,
        name: this.user.name,
        role: this.user.currentRole,
        streakCount: 0,
        checkIns: [],
      });
    }
    this._notify();
    return true;
  },

  /** Persist badge unlocks computed by evaluateBadges (id → unlockedAt). */
  unlockBadges(ids) {
    const now = new Date().toISOString();
    let changed = false;
    this.badges.forEach(b => {
      if (ids.includes(b.id) && !b.isUnlocked) {
        b.isUnlocked = true;
        b.progress = 100;
        b.unlockedAt = now;
        changed = true;
      }
    });
    if (changed) this._notify();
  },

  toggleReminder(recurringId, enabled) {
    const r = this.recurringItems.find(r => r.id === recurringId);
    if (r) {
      r.isReminderEnabled = enabled;
      this._notify();
    }
  },

  /** Record a month as published to members (Officer/Admin only — gate in UI). */
  publishReport(monthKey, monthLabel) {
    const now = new Date().toISOString();
    this.publishedReports = this.publishedReports || {};
    this.publishedReports[monthKey] = { publishedAt: now, by: this.user.name };
    this.notifications.unshift({
      id: `n${now}`,
      title: 'Report Published',
      message: `Monthly report for ${monthLabel || monthKey} is ready.`,
      timestamp: now,
      type: 'system',
      read: false,
    });
    this._notify();
  },

  /** Remove a month's published state (toggle off). Gated Officer/Admin in UI. */
  unpublishReport(monthKey) {
    if (!this.publishedReports[monthKey]) return;
    delete this.publishedReports[monthKey];
    this._notify();
  },

  /** Add a pending member by email (mock invite). Gated Admin-only in UI. */
  inviteMember(email, role) {
    const id = `m${Date.now()}`;
    const now = new Date().toISOString().split('T')[0];
    this.members.push({
      id,
      userId: `u${id.slice(1)}`,
      name: email.split('@')[0],
      email,
      avatar: '',
      role,
      joinedAt: now,
      status: 'pending',
      streakCount: 0,
      totalSaved: 0,
    });
    this._notify();
  },

  /** Update settings (partial patch). */
  updateSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    this._notify();
  },

  /** Update notification preferences (partial patch). */
  updateNotificationPrefs(patch) {
    this.notificationPrefs = { ...this.notificationPrefs, ...patch };
    this._notify();
  },

  markNotificationRead(id) {
    const n = this.notifications.find(n => n.id === id);
    if (n) { n.read = true; this._notify(); }
  },

  markAllNotificationsRead() {
    this.notifications.forEach(n => { n.read = true; });
    this._notify();
  },
};

// Hydrate on module load
store._hydrate();

export { store };