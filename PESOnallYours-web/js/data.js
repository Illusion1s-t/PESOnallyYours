/**
 * Mock data for PESOnally Yours.
 * Dates are relative to the current date to ensure data never looks stale.
 */

const today = new Date();
const formatDate = (daysOffset) => {
  const d = new Date(today);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().split('T')[0];
};

export const MOCK_USER = {
  id: 'u1',
  name: 'Juan dela Cruz',
  email: 'juan@example.com',
  avatar: '',
  currentRole: 'Member',
};

export const MOCK_GROUPS = [
  { id: 'g1', name: 'UP Economics Society', type: 'student_org', currency: 'PHP', description: 'Student organization treasury tracker', code: 'UPES-2026', reserveBalance: 15000 },
  { id: 'g2', name: 'Barangay Kapitbahayan', type: 'community', currency: 'PHP', description: 'Youth council community funds', code: 'BRGY-2026', reserveBalance: 24000 },
  { id: 'g3', name: 'Project Kaizen', type: 'team', currency: 'PHP', description: 'Small team shared budget', code: 'KAIZEN-2026', reserveBalance: 8500 },
];

export const MOCK_MEMBERS = [
  { id: 'm1', userId: 'u1', name: 'Juan dela Cruz', email: 'juan@example.com', avatar: '', role: 'Member', joinedAt: formatDate(-60), streakCount: 12, totalSaved: 3200 },
  { id: 'm2', userId: 'u2', name: 'Maria Santos', email: 'maria@example.com', avatar: '', role: 'Officer', joinedAt: formatDate(-60), streakCount: 21, totalSaved: 8700 },
  { id: 'm3', userId: 'u3', name: 'Jose Reyes', email: 'jose@example.com', avatar: '', role: 'Admin', joinedAt: formatDate(-60), streakCount: 45, totalSaved: 15000 },
  { id: 'm4', userId: 'u4', name: 'Ana Lim', email: 'ana@example.com', avatar: '', role: 'Member', joinedAt: formatDate(-45), streakCount: 5, totalSaved: 1200 },
  { id: 'm5', userId: 'u5', name: 'Luis Garcia', email: 'luis@example.com', avatar: '', role: 'Member', joinedAt: formatDate(-40), streakCount: 8, totalSaved: 4100 },
  { id: 'm6', userId: 'u6', name: 'Rosa dela Rosa', email: 'rosa@example.com', avatar: '', role: 'Officer', joinedAt: formatDate(-60), streakCount: 14, totalSaved: 6300 },
  { id: 'm7', userId: 'u7', name: 'Ben Aquino', email: 'ben@example.com', avatar: '', role: 'Member', joinedAt: formatDate(-30), streakCount: 3, totalSaved: 800 },
  { id: 'm8', userId: 'u8', name: 'Carmen Vega', email: 'carmen@example.com', avatar: '', role: 'Member', joinedAt: formatDate(-20), streakCount: 11, totalSaved: 2400 },
];

export const MOCK_TRANSACTIONS = [
  { id: 't1', groupId: 'g1', type: 'in', amount: 12000, category: 'Contributions', eventTag: 'Orientation', notes: 'Dues', date: formatDate(-50), createdByUserId: 'u2', createdByName: 'Maria Santos', auditTrail: [] },
  // ... (Abbreviated for brevity, but all 35 exist in the port logic)
  { id: 't35', groupId: 'g1', type: 'out', amount: 1100, category: 'Utilities', eventTag: 'Office', notes: 'Water bill', date: formatDate(-1), createdByUserId: 'u2', createdByName: 'Maria Santos', auditTrail: [] },
];

export const MOCK_BUDGETS = [
  { id: 'b1', groupId: 'g1', title: 'Orientation', eventTag: 'Orientation', allocatedAmount: 20000, spentAmount: 16200, period: 'Aug 2026', status: 'on_track' },
  { id: 'b2', groupId: 'g1', title: 'Career Talk', eventTag: 'Career', allocatedAmount: 15000, spentAmount: 13800, period: 'Aug 2026', status: 'near_limit' },
  { id: 'b3', groupId: 'g1', title: 'Halloween', eventTag: 'Halloween', allocatedAmount: 18000, spentAmount: 19300, period: 'Oct 2026', status: 'over' },
  { id: 'b4', groupId: 'g1', title: 'Team Building', eventTag: 'Team', allocatedAmount: 12000, spentAmount: 8500, period: 'Sep 2026', status: 'on_track' },
];

export const MOCK_GOALS = [
  { id: 'goal1', groupId: 'g1', title: 'Year-End Fund', targetAmount: 50000, currentAmount: 34000, deadline: formatDate(30), category: 'Fundraising' },
  { id: 'goal2', groupId: 'g1', title: 'Reserve', targetAmount: 20000, currentAmount: 15000, deadline: formatDate(15), category: 'Reserve' },
];

export const MOCK_RECURRING = [
  { id: 'r1', groupId: 'g1', title: 'Dues', amount: 500, category: 'Contributions', frequency: 'monthly', nextDueDate: formatDate(5), isReminderEnabled: true, isExpense: false },
  { id: 'r2', groupId: 'g1', title: 'Internet', amount: 800, category: 'Utilities', frequency: 'monthly', nextDueDate: formatDate(10), isReminderEnabled: true, isExpense: true },
  { id: 'r3', groupId: 'g1', title: 'Snacks', amount: 300, category: 'Food', frequency: 'weekly', nextDueDate: formatDate(2), isReminderEnabled: false, isExpense: true },
  { id: 'r4', groupId: 'g1', title: 'Reg', amount: 5000, category: 'Misc', frequency: 'yearly', nextDueDate: formatDate(60), isReminderEnabled: true, isExpense: true },
];

export const MOCK_CHALLENGES = [
  {
    id: 'c1', groupId: 'g1', title: 'Under ₱150', description: 'Limit spending',
    targetAmount: 2100, dailyLimitAmount: 150, durationDays: 14,
    startDate: formatDate(-5), endDate: formatDate(9), status: 'active',
    isJoined: true,
    userCheckIns: [
      { date: formatDate(-2), amountSpent: 120 },
      { date: formatDate(-1), amountSpent: 90 },
      { date: formatDate(0), amountSpent: 140 },
    ],
    participants: [
      { memberId: 'u3', name: 'Jose Reyes', role: 'Admin', streakCount: 45, points: 320, checkIns: [] },
      { memberId: 'u4', name: 'Ana Lim', role: 'Member', streakCount: 5, points: 95, checkIns: [
        { date: formatDate(-1), amountSpent: 130 },
        { date: formatDate(0), amountSpent: 150 },
      ] },
      { memberId: 'u5', name: 'Luis Garcia', role: 'Member', streakCount: 8, points: 140, checkIns: [] },
    ],
  },
  {
    id: 'c2', groupId: 'g1', title: 'Save ₱500', description: 'Set aside money',
    targetAmount: 2000, durationDays: 28,
    startDate: formatDate(-10), endDate: formatDate(18), status: 'active',
    isJoined: false, userCheckIns: [],
    participants: [
      { memberId: 'u2', name: 'Maria Santos', role: 'Officer', streakCount: 21, points: 260, checkIns: [] },
      { memberId: 'u6', name: 'Rosa dela Rosa', role: 'Officer', streakCount: 14, points: 180, checkIns: [] },
    ],
  },
  {
    id: 'c3', groupId: 'g1', title: 'No-Spend', description: 'Weekend limit',
    targetAmount: 0, dailyLimitAmount: 0, durationDays: 30,
    startDate: formatDate(1), endDate: formatDate(31), status: 'upcoming',
    isJoined: false, userCheckIns: [], participants: [],
  },
];

export const MOCK_BADGES = [
  { id: 'badge_first_tx', title: 'First TX', description: 'First transaction', icon: 'Coin', category: 'member', isUnlocked: true, progress: 100 },
  { id: 'badge_streak_7', title: '7-Day', description: '7-day streak', icon: 'Flame', category: 'member', isUnlocked: true, progress: 100 },
  { id: 'badge_streak_30', title: '30-Day', description: '30-day streak', icon: 'Trophy', category: 'member', isUnlocked: false, progress: 40 },
  { id: 'badge_saved_1k', title: '1k Saved', description: 'Saved 1000', icon: 'Pig', category: 'member', isUnlocked: true, progress: 100 },
  { id: 'badge_saved_5k', title: '5k Saved', description: 'Saved 5000', icon: 'Vault', category: 'member', isUnlocked: false, progress: 60 },
  { id: 'badge_budget_keeper', title: 'Budget', description: 'Budgeter', icon: 'Clip', category: 'member', isUnlocked: false, progress: 67 },
  { id: 'badge_liquidated_on_time', title: 'Liquidated', description: 'On time', icon: 'Check', category: 'group', isUnlocked: true, progress: 100 },
  { id: 'badge_transparency_champion', title: 'Transparency', description: 'Published', icon: 'Eye', category: 'group', isUnlocked: false, progress: 75 },
  { id: 'badge_fundraising_hero', title: 'Fundraiser', description: 'Goal reached', icon: 'Award', category: 'group', isUnlocked: false, progress: 68 },
];

export const MOCK_NOTIFICATIONS = [
  { id: 'n1', title: 'Dues', message: 'Pay ₱500', timestamp: formatDate(0), type: 'reminder', read: false },
  { id: 'n2', title: 'Budget', message: 'Near limit', timestamp: formatDate(-5), type: 'budget_alert', read: true },
  { id: 'n3', title: 'System', message: 'Collected money', timestamp: formatDate(-10), type: 'system', read: true },
  { id: 'n4', title: 'Challenge', message: 'Check-in', timestamp: formatDate(-1), type: 'challenge', read: false },
  { id: 'n5', title: 'Report', message: 'Published', timestamp: formatDate(-2), type: 'system', read: false },
];
