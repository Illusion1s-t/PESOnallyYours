/**
 * JSDoc typedefs for the whole app. No runtime code lives here.
 *
 * @typedef {'Admin' | 'Officer' | 'Member'} UserRole
 *
 * @typedef {Object} User
 * @property {string} User.id
 * @property {string} User.name
 * @property {string} User.email
 * @property {string} User.avatar
 * @property {UserRole} User.currentRole
 *
 * @typedef {'student_org' | 'community' | 'team' | 'savings_circle'} GroupType
 *
 * @typedef {Object} Group
 * @property {string} Group.id
 * @property {string} Group.name
 * @property {GroupType} Group.type
 * @property {string} Group.currency
 * @property {string} Group.description
 * @property {string} Group.code
 * @property {number} Group.reserveBalance
 *
 * @typedef {Object} Member
 * @property {string} Member.id
 * @property {string} Member.userId
 * @property {string} Member.name
 * @property {string} Member.email
 * @property {string} Member.avatar
 * @property {UserRole} Member.role
 * @property {string} Member.joinedAt  ISO date (YYYY-MM-DD)
 * @property {number} Member.streakCount
 * @property {number} Member.totalSaved
 *
 * @typedef {'in' | 'out'} TransactionType
 *
 * @typedef {Object} AuditEntry
 * @property {string} AuditEntry.id
 * @property {string} AuditEntry.transactionId
 * @property {string} AuditEntry.timestamp  ISO datetime
 * @property {'created' | 'updated' | 'deleted'} AuditEntry.action
 * @property {string} AuditEntry.userId
 * @property {string} AuditEntry.userName
 * @property {string} AuditEntry.details
 *
 * @typedef {Object} Transaction
 * @property {string} Transaction.id
 * @property {string} Transaction.groupId
 * @property {TransactionType} Transaction.type
 * @property {number} Transaction.amount
 * @property {string} Transaction.category
 * @property {string=} Transaction.eventTag
 * @property {string} Transaction.notes
 * @property {string} Transaction.date  ISO date (YYYY-MM-DD)
 * @property {string} Transaction.createdByUserId
 * @property {string} Transaction.createdByName
 * @property {string=} Transaction.recurringId
 * @property {string=} Transaction.receiptUrl
 * @property {AuditEntry[]} Transaction.auditTrail
 *
 * @typedef {'on_track' | 'near_limit' | 'over'} BudgetStatus
 *
 * @typedef {Object} Budget
 * @property {string} Budget.id
 * @property {string} Budget.groupId
 * @property {string} Budget.title
 * @property {string} Budget.eventTag
 * @property {number} Budget.allocatedAmount
 * @property {number} Budget.spentAmount
 * @property {string} Budget.period  display label, e.g. "Dec 2026"
 * @property {BudgetStatus} Budget.status
 *
 * @typedef {Object} Goal
 * @property {string} Goal.id
 * @property {string} Goal.groupId
 * @property {string} Goal.title
 * @property {number} Goal.targetAmount
 * @property {number} Goal.currentAmount
 * @property {string} Goal.deadline  ISO date (YYYY-MM-DD)
 * @property {string} Goal.category
 *
 * @typedef {'weekly' | 'monthly' | 'yearly'} RecurringFrequency
 *
 * @typedef {Object} RecurringItem
 * @property {string} RecurringItem.id
 * @property {string} RecurringItem.groupId
 * @property {string} RecurringItem.title
 * @property {number} RecurringItem.amount
 * @property {string} RecurringItem.category
 * @property {RecurringFrequency} RecurringItem.frequency
 * @property {string} RecurringItem.nextDueDate  ISO date (YYYY-MM-DD)
 * @property {boolean} RecurringItem.isReminderEnabled
 * @property {boolean} RecurringItem.isExpense
 *
 * @typedef {Object} ChallengeCheckIn
 * @property {string} ChallengeCheckIn.date  YYYY-MM-DD
 * @property {number} ChallengeCheckIn.amountSpent  spent that day (0 for savings-type check-ins)
 * @property {string=} ChallengeCheckIn.note
 *
 * @typedef {Object} ChallengeParticipant
 * @property {string} ChallengeParticipant.memberId
 * @property {string} ChallengeParticipant.name
 * @property {UserRole} ChallengeParticipant.role
 * @property {number} ChallengeParticipant.streakCount
 * @property {ChallengeCheckIn[]} ChallengeParticipant.checkIns
 *
 * @typedef {'upcoming' | 'active' | 'completed'} ChallengeStatus
 *
 * @typedef {Object} Challenge
 * @property {string} Challenge.id
 * @property {string} Challenge.groupId
 * @property {string} Challenge.title
 * @property {string} Challenge.description
 * @property {number} Challenge.targetAmount
 * @property {number=} Challenge.dailyLimitAmount
 * @property {number} Challenge.durationDays
 * @property {string} Challenge.startDate  ISO date (YYYY-MM-DD)
 * @property {string} Challenge.endDate  ISO date (YYYY-MM-DD)
 * @property {ChallengeStatus} Challenge.status
 * @property {boolean} Challenge.isJoined
 * @property {ChallengeCheckIn[]} Challenge.userCheckIns  the signed-in user's own check-ins
 * @property {ChallengeParticipant[]} Challenge.participants
 *
 * @typedef {'group' | 'member'} BadgeCategory
 *
 * @typedef {Object} Badge
 * @property {string} Badge.id
 * @property {string} Badge.title
 * @property {string} Badge.description
 * @property {string} Badge.icon  icon name for the UI layer
 * @property {BadgeCategory} Badge.category
 * @property {boolean} Badge.isUnlocked
 * @property {string=} Badge.unlockedAt  ISO date (YYYY-MM-DD)
 * @property {number} Badge.progress  0..100
 * @property {string=} Badge.targetValue
 *
 * @typedef {'reminder' | 'budget_alert' | 'system' | 'challenge'} NotificationType
 *
 * @typedef {Object} AppNotification
 * @property {string} AppNotification.id
 * @property {string} AppNotification.title
 * @property {string} AppNotification.message
 * @property {string} AppNotification.timestamp  ISO datetime
 * @property {NotificationType} AppNotification.type
 * @property {boolean} AppNotification.read
 *
 * @typedef {'expense' | 'income'} DefaultEntryType
 *
 * @typedef {'Sunday' | 'Monday'} WeekStartDay
 *
 * @typedef {Object} AppSettings
 * @property {DefaultEntryType} AppSettings.defaultEntryType
 * @property {WeekStartDay} AppSettings.weekStartDay
 * @property {string} AppSettings.currency  ISO 4217 code, e.g. "PHP"
 *
 * @typedef {Object} NotificationPrefs
 * @property {boolean} NotificationPrefs.billReminders
 * @property {boolean} NotificationPrefs.budgetAlerts
 * @property {boolean} NotificationPrefs.weeklySummary
 *
 * @typedef {Object} PublishedReport
 * @property {string} PublishedReport.publishedAt  ISO datetime
 * @property {string} PublishedReport.by  name of the publisher
 *
 * @typedef {Object<string, PublishedReport>} PublishedReports
 *
 * @typedef {'add_group_transaction' | 'edit_group_transaction' | 'manage_budgets' | 'manage_goals' | 'manage_recurring' | 'manage_challenges' | 'publish_reports' | 'manage_members' | 'view_members_page' | 'view_private_challenge_entries'} AppPermissionAction
 */

export {};
