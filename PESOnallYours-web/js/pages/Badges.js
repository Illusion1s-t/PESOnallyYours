/**
 * Badges — gold badge gallery (group + member categories) with
 * locked/unlocked states, a 30-day on-track heatmap, and a one-time
 * celebration when a badge unlocks via the badge rules.
 */
import { store } from '../store.js';
import { evaluateBadges } from '../lib/badgeRules.js';
import { isOnTrackDay, addDays } from '../lib/challenges.js';
import { escapeHTML, formatDate, formatPeso } from '../lib/format.js';
import { todayString } from '../lib/calculations.js';
import { toast } from '../components/Toast.js';

const BADGE_ICONS = {
  Coin: '🪙', Flame: '🔥', Trophy: '🏆', Pig: '🐷', Vault: '🏦',
  Clip: '📋', Check: '✅', Eye: '👁', Award: '🎖',
};

function groupTransactions() {
  return store.transactions.filter(t => t.groupId === store.activeGroupId);
}

function myMember() {
  return store.members.find(m => m.userId === store.user.id) || null;
}

/** The signed-in member's on-track check-in days across the group's challenges. */
function userOnTrackDays() {
  const days = new Set();
  for (const c of store.challenges.filter(c => c.groupId === store.activeGroupId)) {
    for (const ci of c.userCheckIns) {
      if (isOnTrackDay(ci.amountSpent, c.dailyLimitAmount)) days.add(ci.date);
    }
  }
  return days;
}

/* ---------- Badge cards ---------- */

function badgeCardHtml(badge) {
  const icon = BADGE_ICONS[badge.icon] || '⭐';
  const unlocked = !!badge.isUnlocked;
  return `
    <div class="card badge-card ${unlocked ? 'unlocked' : 'locked'}" data-badge-id="${badge.id}">
      <div class="badge-card-head">
        <div class="badge-card-icon" aria-hidden="true">${icon}</div>
        <div>
          <div class="badge-card-title">${escapeHTML(badge.title)}</div>
          <div class="badge-card-sub">${unlocked && badge.unlockedAt
            ? `Unlocked ${formatDate(badge.unlockedAt.slice(0, 10))}`
            : badge.category === 'group' ? 'Group badge' : 'Member badge'}</div>
        </div>
      </div>
      <div class="badge-card-desc">${escapeHTML(badge.description)}</div>
      ${unlocked ? `
        <div class="badge-card-foot"><span class="badge-unlocked-tag">Unlocked ✓</span></div>
      ` : `
        <div class="badge-card-foot">
          <div class="progress-bar badge-progress" role="progressbar" aria-valuenow="${badge.progress ?? 0}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-fill progress-fill-badge" style="width: ${badge.progress ?? 0}%"></div>
          </div>
          <span class="badge-progress-pct text-muted">${badge.progress ?? 0}%</span>
        </div>
      `}
    </div>
  `;
}

/* ---------- 30-day heatmap ---------- */

function heatmapHtml() {
  const today = todayString();
  const onTrack = userOnTrackDays();
  const cells = [];
  // 30 days ending today, oldest first, flowing column-major down 7 rows.
  for (let i = 29; i >= 0; i--) {
    const day = addDays(today, -i);
    const hit = onTrack.has(day);
    const cls = `heatmap-cell ${hit ? 'on' : ''} ${day === today ? 'today' : ''}`;
    cells.push(`<span class="${cls}" title="${day}${hit ? ' — on track' : ''}"></span>`);
  }
  return `
    <div class="card heatmap-card">
      <div class="dash-card-header">
        <h2>Streak Heatmap</h2>
        <span class="dash-card-sub text-muted">Your on-track days · last 30 days</span>
      </div>
      <div class="heatmap" role="img" aria-label="Last 30 days of challenge check-ins">${cells.join('')}</div>
      <div class="heatmap-legend">
        <span>Less</span>
        <span class="heatmap-cell"></span>
        <span class="heatmap-cell on"></span>
        <span class="heatmap-cell today"></span>
        <span>Today · on-track check-ins light up a day</span>
      </div>
    </div>
  `;
}

/* ---------- Page ---------- */

export const Badges = {
  render() {
    const member = myMember();
    const streak = member?.streakCount ?? 0;
    const totalSaved = member?.totalSaved ?? 0;
    const unlocked = store.badges.filter(b => b.isUnlocked).length;
    const group = store.badges.filter(b => b.category === 'group');
    const mine = store.badges.filter(b => b.category === 'member');

    return `
      <div class="page badges-page">
        <div class="txn-title"><h1>Badges</h1></div>

        <div class="badge-summary">
          <div class="card badge-summary-stat">
            <div class="badge-summary-value">${unlocked} / ${store.badges.length}</div>
            <div class="badge-summary-label">Badges unlocked</div>
          </div>
          <div class="card badge-summary-stat">
            <div class="badge-summary-value">🔥 ${streak}</div>
            <div class="badge-summary-label">Current streak</div>
          </div>
          <div class="card badge-summary-stat">
            <div class="badge-summary-value">${formatPeso(totalSaved)}</div>
            <div class="badge-summary-label">You've saved</div>
          </div>
        </div>

        <h2 class="badges-section-title">Group badges</h2>
        <div class="badge-grid" id="badge-group-grid">${group.map(badgeCardHtml).join('')}</div>

        <h2 class="badges-section-title">Your badges</h2>
        <div class="badge-grid" id="badge-member-grid">${mine.map(badgeCardHtml).join('')}</div>

        ${heatmapHtml()}
      </div>
    `;
  },

  mount(root) {
    this._unsubscribe = store.subscribe(() => {
      if (!document.body.contains(root)) return;
      const g = root.querySelector('#badge-group-grid');
      const m = root.querySelector('#badge-member-grid');
      if (g) g.innerHTML = store.badges.filter(b => b.category === 'group').map(badgeCardHtml).join('');
      if (m) m.innerHTML = store.badges.filter(b => b.category === 'member').map(badgeCardHtml).join('');
    });

    // Evaluate the badge rules once on mount; celebrate any new unlocks.
    const streak = myMember()?.streakCount ?? 0;
    const evaluated = evaluateBadges(store.badges, groupTransactions(), streak);
    const prevUnlocked = new Set(store.badges.filter(b => b.isUnlocked).map(b => b.id));
    const fresh = evaluated.filter(b => b.isUnlocked && !prevUnlocked.has(b.id));
    if (fresh.length > 0) {
      store.unlockBadges(fresh.map(b => b.id));
      fresh.forEach(b => toast.success(`Badge unlocked: ${b.title}`));
      celebrate(fresh.map(b => b.id));
    }
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};

/** Small confetti burst, once per page visit, for freshly unlocked badges. */
function celebrate(ids) {
  const overlay = document.createElement('div');
  overlay.className = 'confetti-burst';
  overlay.setAttribute('aria-hidden', 'true');
  const colors = ['#f39c12', '#e74c3c', '#239a5b', '#3498db', '#f1c40f'];
  for (let i = 0; i < 48; i++) {
    const p = document.createElement('span');
    p.className = 'confetti-piece';
    p.style.left = `${Math.random() * 100}vw`;
    p.style.top = `${Math.random() * 40}vh`;
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${Math.random() * 0.4}s`;
    overlay.appendChild(p);
  }
  document.body.appendChild(overlay);
  window.setTimeout(() => overlay.remove(), 1800);

  // Pop the specific cards that just unlocked.
  ids.forEach(id => {
    const card = document.querySelector(`.badge-card[data-badge-id="${id}"]`);
    card?.classList.add('just-unlocked');
  });
}
