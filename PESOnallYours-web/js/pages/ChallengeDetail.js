/**
 * Challenge Detail (#/challenges/:id) — rule, description, and window;
 * a leaderboard of points and streaks; and a daily check-in for the
 * signed-in member. Personal check-in amounts are private: expanding
 * any participant only reveals *your own* entries, never others'.
 * Invalid ids render a friendly not-found state.
 */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso, formatDate } from '../lib/format.js';
import { daysUntilDate, todayString } from '../lib/calculations.js';
import { computeStreak, computePoints, longestStreak, deriveChallengeStatus } from '../lib/challenges.js';
import { toast } from '../components/Toast.js';

/* ---------- Helpers ---------- */

function findChallenge(id) {
  return store.challenges.find(c => c.id === id && c.groupId === store.activeGroupId);
}

/** Leaderboard row for the signed-in member, computed live. */
function userRow(c) {
  return {
    memberId: store.user.id,
    name: store.user.name,
    role: store.user.currentRole,
    streakCount: computeStreak(c.userCheckIns, c.dailyLimitAmount),
    points: c.userPoints ?? computePoints(c.userCheckIns, c.dailyLimitAmount),
    isYou: true,
  };
}

function leaderboardRows(c) {
  const rows = c.participants
    .filter(p => p.memberId !== store.user.id)
    .map(p => ({
      memberId: p.memberId,
      name: p.name,
      role: p.role,
      streakCount: p.streakCount ?? 0,
      points: p.points ?? 0,
      isYou: false,
    }));
  if (c.isJoined) rows.push(userRow(c));
  return rows.sort((a, b) => b.points - a.points || b.streakCount - a.streakCount);
}

function rankClass(i) {
  return i === 0 ? 'lb-rank-1' : i === 1 ? 'lb-rank-2' : i === 2 ? 'lb-rank-3' : '';
}

function leaderboardHtml(c) {
  const rows = leaderboardRows(c);
  if (rows.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">No scores yet</div>
        <div class="empty-state-text">${c.isJoined ? 'Check in to post your first points.' : 'Join the challenge to start scoring.'}</div>
      </div>
    `;
  }
  return `
    <ol class="leaderboard">
      ${rows.map((p, i) => `
        <li class="leaderboard-row ${p.isYou ? 'leaderboard-you' : ''}">
          <span class="leaderboard-rank ${rankClass(i)}">${i + 1}</span>
          <div class="leaderboard-name">
            ${escapeHTML(p.name)}${p.isYou ? ' <span class="text-muted">(you)</span>' : ''}
            <span class="text-muted leaderboard-role">${escapeHTML(p.role || '')}</span>
          </div>
          <span class="leaderboard-streak" title="Current streak">🔥 ${p.streakCount}</span>
          <span class="leaderboard-points" title="Points">${p.points} pts</span>
        </li>
      `).join('')}
    </ol>
  `;
}

/* ---------- Check-in (private) ---------- */

/**
 * The signed-in member's own check-in entries. Amounts here are the
 * user's private data; the leaderboard never exposes others' amounts.
 */
function renderHistory(c) {
  if (c.userCheckIns.length === 0) return '';
  return `
    <details class="checkin-history">
      <summary>History · ${c.userCheckIns.length} entr${c.userCheckIns.length === 1 ? 'y' : 'ies'}</summary>
      <ul class="checkin-list">
        ${[...c.userCheckIns].reverse().map(ci => {
          const onTrack = c.dailyLimitAmount === undefined || ci.amountSpent <= c.dailyLimitAmount;
          return `
            <li class="checkin-row ${onTrack ? 'on-track' : 'off-track'}">
              <span class="checkin-date">${formatDate(ci.date)}</span>
              <span class="checkin-amount">${c.dailyLimitAmount !== undefined ? formatPeso(ci.amountSpent) : '—'}</span>
              <span class="checkin-tag chip ${onTrack ? 'chip-income' : 'chip-expense'}">${onTrack ? 'On track' : 'Over'}</span>
            </li>
          `;
        }).join('')}
      </ul>
    </details>
  `;
}

function myCheckInsHtml(c) {
  if (!c.isJoined) return '';
  const today = todayString();
  const hasToday = c.userCheckIns.some(ci => ci.date === today);
  return `
    <div class="card checkin-card">
      <div class="dash-card-header">
        <h2>Your Progress</h2>
        <span class="dash-card-sub text-muted">
          🔥 ${computeStreak(c.userCheckIns, c.dailyLimitAmount)}-day streak · ${longestStreak(c.userCheckIns, c.dailyLimitAmount)} best
        </span>
      </div>

      ${c.dailyLimitAmount !== undefined ? `
        <div class="checkin-limit">
          Today's limit: <strong>${formatPeso(c.dailyLimitAmount)}</strong>
          <span class="text-muted">— stay at or under it to extend your streak</span>
        </div>
      ` : ''}

      ${c.status === 'active' ? `
        <div id="checkin-status">
          ${hasToday ? `
            <div class="checkin-done text-income">Checked in today ✓</div>
            <div class="checkin-hint text-muted">You can update today's entry below.</div>
          ` : `
            <div class="checkin-hint text-muted">No check-in yet today.</div>
          `}
        </div>
        <form id="checkin-form" class="checkin-form">
          <div class="input-wrapper">
            <label class="input-label" for="checkin-amount">Spent today (₱)</label>
            <input type="number" class="input" id="checkin-amount" name="amount" min="0" step="0.01" inputmode="decimal" placeholder="0.00">
            <div class="input-error-text" id="checkin-amount-error" hidden></div>
          </div>
          <button class="btn btn-primary checkin-submit" type="submit">Log check-in</button>
        </form>
      ` : '<div class="checkin-hint text-muted">This challenge has ended — the leaderboard stands.</div>'}

      ${renderHistory(c)}
    </div>
  `;
}

function joinHtml(c) {
  if (c.isJoined) return '';
  return `
    <div class="card checkin-card">
      <div class="dash-card-header"><h2>Your Progress</h2></div>
      <div class="checkin-hint text-muted">You haven't joined this challenge yet.</div>
      <button class="btn btn-primary" data-action="join-challenge">Join challenge</button>
    </div>
  `;
}

/* ---------- Page ---------- */

export const ChallengeDetail = {
  _id: null,

  render(params) {
    const id = params?.id;
    this._id = id;
    const c = id ? findChallenge(id) : null;

    if (!c) {
      return `
        <div class="page challenge-page">
          <div class="empty-state">
            <div class="empty-state-title">Challenge not found.</div>
            <div class="empty-state-text">Looking for "${escapeHTML(id || '…')}" — it may belong to another group or no longer exists.</div>
            <a class="btn btn-primary" href="#/challenges">Back to Challenges</a>
          </div>
        </div>
      `;
    }

    const active = c.status === 'active';
    const daysLeft = active ? Math.max(0, daysUntilDate(c.endDate)) : 0;
    const rule = c.dailyLimitAmount !== undefined
      ? `Daily spending limit: <strong>${formatPeso(c.dailyLimitAmount)}</strong>`
      : 'Rule: savings challenge — every check-in counts.';

    return `
      <div class="page challenge-page">
        <div class="txn-title">
          <a class="challenge-back text-muted" href="#/challenges">← Challenges</a>
          <h1>${escapeHTML(c.title)}</h1>
        </div>

        <div class="dash-main">
          <div>
            <div class="card">
              <div class="dash-card-header">
                <h2>Rules</h2>
                <span class="dash-card-sub text-muted">${c.status === 'active' ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : c.status}</span>
              </div>
              <p class="challenge-description">${escapeHTML(c.description)}</p>
              <div class="challenge-rule-box">${rule}</div>
              <div class="challenge-dates text-muted">
                ${formatDate(c.startDate)} → ${formatDate(c.endDate)} · ${c.participants.length} participant${c.participants.length === 1 ? '' : 's'}
              </div>
            </div>

            <div class="card">
              <div class="dash-card-header">
                <h2>Leaderboard</h2>
                <span class="dash-card-sub text-muted">Points and streaks only — check-in amounts stay private</span>
              </div>
              <div id="challenge-leaderboard">${leaderboardHtml(c)}</div>
            </div>
          </div>

          <div>
            ${myCheckInsHtml(c)}
            ${joinHtml(c)}
          </div>
        </div>
      </div>
    `;
  },

  mount(root) {
    const id = this._id;
    const c = id ? findChallenge(id) : null;

    // Join
    root.querySelector('[data-action="join-challenge"]')
      ?.addEventListener('click', () => {
        if (!c) return;
        store.joinChallenge(c.id);
        toast.success(`Joined: ${c.title}`);
      });

    // Check-in form
    const form = root.querySelector('#checkin-form');
    if (form && c) {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const input = form.querySelector('#checkin-amount');
        const err = form.querySelector('#checkin-amount-error');
        const amount = parseFloat(input.value);
        if (!Number.isFinite(amount) || amount < 0) {
          input.classList.add('input-error');
          if (err) { err.textContent = 'Enter 0 or more.'; err.hidden = false; }
          return;
        }
        const ok = store.checkInChallenge(c.id, {
          date: todayString(),
          amountSpent: amount,
        });
        if (ok) {
          const onTrack = c.dailyLimitAmount === undefined || amount <= c.dailyLimitAmount;
          const streak = computeStreak(c.userCheckIns, c.dailyLimitAmount);
          if (onTrack) {
            toast.success(`On track! Streak extended to ${streak} day${streak === 1 ? '' : 's'}.`);
          } else {
            toast.error(`Over the ${formatPeso(c.dailyLimitAmount)} limit — your streak resets to ${streak}.`);
          }
          input.value = '';
          const status = root.querySelector('#checkin-status');
          if (status) {
            status.innerHTML = `
              <div class="checkin-done text-income">Checked in today ✓</div>
              <div class="checkin-hint text-muted">You can update today's entry below.</div>
            `;
          }
          // Reflect the new entry in the expandable history + leaderboard.
          const history = root.querySelector('.checkin-history');
          if (history) history.outerHTML = c.userCheckIns.length > 0
            ? renderHistory(c) : '';
          const lb = root.querySelector('#challenge-leaderboard');
          if (lb) lb.innerHTML = leaderboardHtml(c);
        }
      });
    }
  },

  unmount() {},
};
