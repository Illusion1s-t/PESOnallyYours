/**
 * Challenges — active / upcoming / completed challenge cards with rule,
 * dates, and participant count. Officers and Admins (manage_challenges)
 * can create a challenge: title, description, optional daily spending
 * limit, and start/end dates.
 */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso, formatDate, calculatePercentage } from '../lib/format.js';
import { challengeProgressPercent, daysUntilDate } from '../lib/calculations.js';
import { deriveChallengeStatus, computeStreak } from '../lib/challenges.js';
import { openModal, alertModal } from '../components/Modal.js';
import { toast } from '../components/Toast.js';

function groupChallenges() {
  const gid = store.activeGroupId;
  return store.challenges.filter(c => c.groupId === gid);
}

function assertCanManageChallenges() {
  if (can(store.user.currentRole, 'manage_challenges')) return;
  alertModal('Read-only view', 'Only officers and admins can create challenges. Switch your role in the header to make changes.');
}

/* ---------- Status chips ---------- */

const STATUS_LABELS = { active: 'Active', upcoming: 'Upcoming', completed: 'Completed' };

function statusChip(status) {
  const cls = status === 'active' ? 'chip-income'
    : status === 'upcoming' ? 'chip-badge'
    : 'chip-expense';
  return `<span class="chip ${cls}">${STATUS_LABELS[status] || escapeHTML(status)}</span>`;
}

/* ---------- Card ---------- */

function challengeCardHtml(c) {
  const joined = c.isJoined;
  const pct = joined
    ? challengeProgressPercent(c.userCheckIns, c.durationDays, c.dailyLimitAmount)
    : 0;
  const streak = computeStreak(c.userCheckIns, c.dailyLimitAmount);
  const rule = c.dailyLimitAmount !== undefined
    ? `Limit ${formatPeso(c.dailyLimitAmount)}/day`
    : 'Savings type';
  const window = `${formatDate(c.startDate)} – ${formatDate(c.endDate)}`;

  return `
    <a class="card challenge-card" href="#/challenges/${encodeURIComponent(c.id)}" data-challenge-id="${c.id}">
      <div class="challenge-card-head">
        <div class="challenge-card-titles">
          <div class="challenge-card-title">${escapeHTML(c.title)}</div>
          <div class="challenge-card-sub text-muted">${escapeHTML(c.description)}</div>
        </div>
        ${statusChip(c.status)}
      </div>
      <div class="challenge-card-meta">
        <span class="text-muted">${window}</span>
        <span>· ${rule}</span>
        <span>· ${c.participants.length} participant${c.participants.length === 1 ? '' : 's'}</span>
      </div>
      ${joined ? `
        <div class="progress-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill progress-fill-badge" style="width: ${pct}%"></div>
        </div>
        <div class="challenge-card-foot text-muted">
          ${pct}% of ${c.durationDays} days · 🔥 ${streak}-day streak
        </div>
      ` : `
        <div class="challenge-card-foot">
          ${c.status === 'upcoming'
            ? `<span class="text-muted">Starts in ${daysUntilDate(c.startDate)} day${daysUntilDate(c.startDate) === 1 ? '' : 's'}</span>`
            : '<span class="btn btn-ghost btn-sm challenge-join" role="button" tabindex="0">Join</span>'}
        </div>
      `}
    </a>
  `;
}

function _listHtml() {
  const items = groupChallenges();
  if (items.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">No challenges yet</div>
        <div class="empty-state-text">Officers and admins can start one from the button above.</div>
      </div>
    `;
  }
  return `<div class="challenge-grid">${items.map(challengeCardHtml).join('')}</div>`;
}

/* ---------- Create form ---------- */

export function challengeFormContent(initial = {}) {
  return `
    <form id="challenge-form" class="challenge-form">
      <div class="input-wrapper">
        <label class="input-label" for="challenge-title">Title</label>
        <input type="text" class="input" id="challenge-title" name="title" maxlength="40" placeholder="e.g., Under ₱150" value="${escapeHTML(initial.title || '')}">
        <div class="input-error-text" id="challenge-title-error" hidden></div>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="challenge-description">Description</label>
        <input type="text" class="input" id="challenge-description" name="description" maxlength="80" placeholder="e.g., Limit spending" value="${escapeHTML(initial.description || '')}">
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="challenge-limit">Daily spending limit (₱)</label>
        <input type="number" class="input" id="challenge-limit" name="limit" min="0" step="0.01" inputmode="decimal" placeholder="Leave empty for a savings challenge" value="${initial.limit ?? ''}">
        <div class="input-hint">Leave empty for a savings-type challenge. 0 means no spending at all.</div>
      </div>

      <div class="challenge-date-row">
        <div class="input-wrapper">
          <label class="input-label" for="challenge-start">Start date</label>
          <input type="date" class="input" id="challenge-start" name="startDate" value="${escapeHTML(initial.startDate || '')}">
          <div class="input-error-text" id="challenge-start-error" hidden></div>
        </div>
        <div class="input-wrapper">
          <label class="input-label" for="challenge-end">End date</label>
          <input type="date" class="input" id="challenge-end" name="endDate" value="${escapeHTML(initial.endDate || '')}">
          <div class="input-error-text" id="challenge-end-error" hidden></div>
        </div>
      </div>
    </form>
  `;
}

/** Read + validate the create-challenge form. Returns data or false. */
export function collectChallengeForm(body) {
  const title = body.querySelector('#challenge-title').value.trim();
  const description = body.querySelector('#challenge-description').value.trim();
  const limitRaw = body.querySelector('#challenge-limit').value;
  const limit = limitRaw === '' ? undefined : parseFloat(limitRaw);
  const startDate = body.querySelector('#challenge-start').value;
  const endDate = body.querySelector('#challenge-end').value;
  let ok = true;
  const showError = (id, msg) => {
    const el = body.querySelector(`#${id}`);
    if (el) { el.textContent = msg; el.hidden = false; }
  };
  if (!title) { showError('challenge-title-error', 'Give the challenge a title.'); ok = false; }
  if (limitRaw !== '' && (!Number.isFinite(limit) || limit < 0)) {
    body.querySelector('#challenge-limit').classList.add('input-error');
    showError('challenge-title-error', 'Daily limit must be 0 or more.');
    ok = false;
  }
  if (!startDate) { showError('challenge-start-error', 'Pick a start date.'); ok = false; }
  if (!endDate) { showError('challenge-end-error', 'Pick an end date.'); ok = false; }
  if (startDate && endDate && endDate < startDate) {
    showError('challenge-end-error', 'End date must be on or after the start date.');
    ok = false;
  }
  if (!ok) return false;
  return {
    title,
    description: description || 'Keep the group on track.',
    dailyLimitAmount: limit,
    startDate,
    endDate,
  };
}

function openCreateChallengeModal() {
  if (!can(store.user.currentRole, 'manage_challenges')) {
    assertCanManageChallenges();
    return;
  }
  openModal({
    title: 'Create Challenge',
    content: challengeFormContent(),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Create', className: 'btn-primary', primary: true, onClick: () => saveChallenge() },
    ],
  });
}

function saveChallenge() {
  const body = document.querySelector('.modal-body');
  const data = collectChallengeForm(body);
  if (data === false) return false; // stay open with inline errors

  const days = daysUntilDate(data.endDate, data.startDate) + 1;
  const created = store.addChallenge({
    groupId: store.activeGroupId,
    ...data,
    durationDays: days,
    status: deriveChallengeStatus(data.startDate, data.endDate),
  });
  toast.success(`Challenge created: ${data.title}`);
  if (created.status === 'active') navigateDetail(created.id);
  return true;
}

function navigateDetail(id) {
  location.hash = `#/challenges/${encodeURIComponent(id)}`;
}

/* ---------- Page ---------- */

export const Challenges = {
  render() {
    const manage = can(store.user.currentRole, 'manage_challenges');
    return `
      <div class="page challenges-page">
        <div class="txn-title">
          <h1>Challenges</h1>
          ${manage ? '<button class="btn btn-primary" data-action="add-challenge">+ New Challenge</button>' : ''}
        </div>
        <div id="challenge-list">${_listHtml()}</div>
      </div>
    `;
  },

  mount(root) {
    root.querySelector('[data-action="add-challenge"]')
      ?.addEventListener('click', () => openCreateChallengeModal());

    // Join button lives inside the card link; stop propagation so the
    // card navigation doesn't fire.
    root.addEventListener('click', e => {
      const join = e.target.closest('.challenge-join');
      if (!join) return;
      e.preventDefault();
      e.stopPropagation();
      const card = e.target.closest('[data-challenge-id]');
      const c = store.challenges.find(x => x.id === card?.dataset.challengeId);
      if (!c) return;
      store.joinChallenge(c.id);
      toast.success(`Joined: ${c.title}`);
    });

    this._unsubscribe = store.subscribe(() => {
      if (!document.body.contains(root)) return;
      const el = root.querySelector('#challenge-list');
      if (el) el.innerHTML = _listHtml();
    });
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};
