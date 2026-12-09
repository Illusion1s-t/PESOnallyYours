/**
 * Recurring — dues and fixed costs with next due dates, amounts, and a
 * working "Remind me" toggle (any role). Officers/Admins (manage_recurring)
 * can add, edit, and pause items. Upcoming items feed the Dashboard via
 * upcomingDues().
 */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso, formatDate } from '../lib/format.js';
import { daysUntilDate } from '../lib/calculations.js';
import { openModal, alertModal, confirmModal } from '../components/Modal.js';
import { toast } from '../components/Toast.js';

const FREQUENCIES = ['weekly', 'monthly', 'yearly'];

function groupRecurring() {
  const gid = store.activeGroupId;
  return store.recurringItems.filter(r => r.groupId === gid);
}

function assertCanManageRecurring() {
  if (can(store.user.currentRole, 'manage_recurring')) return;
  alertModal('Read-only view', 'Only officers and admins can add, edit, or pause recurring items. Switch your role in the header to make changes.');
}

function dueLabel(dateStr) {
  const days = daysUntilDate(dateStr);
  if (days === 0) return { text: 'Due today', overdue: true };
  if (days < 0) return { text: `${-days} day${days === -1 ? '' : 's'} overdue`, overdue: true };
  if (days === 1) return { text: 'Due tomorrow', overdue: false };
  return { text: `In ${days} days`, overdue: false };
}

/* ---------- List ---------- */

function recurringRowHtml(r) {
  const manage = can(store.user.currentRole, 'manage_recurring');
  const paused = Boolean(r.isPaused);
  const due = r.nextDueDate ? dueLabel(r.nextDueDate) : null;
  return `
    <div class="recurring-row ${paused ? 'recurring-paused' : ''} ${due?.overdue && !paused ? 'overdue' : ''}" data-recurring-id="${r.id}">
      <div class="list-row-content">
        <div class="list-row-title">
          ${escapeHTML(r.title)}
          ${r.isExpense ? '<span class="chip chip-expense recurring-paused-tag" style="margin-left:8px">Expense</span>' : ''}
          ${paused ? '<span class="chip recurring-paused-tag" style="margin-left:8px">Paused</span>' : ''}
        </div>
        <div class="list-row-subtitle">${escapeHTML(r.category || '—')} · ${escapeHTML(r.frequency || '—')}${r.nextDueDate ? ` · next due ${formatDate(r.nextDueDate)}` : ''}</div>
      </div>
      <div class="recurring-amount">${formatPeso(r.amount)}<span class="text-subtle">/ ${escapeHTML(r.frequency || '—')}</span></div>
      <div class="recurring-due ${due?.overdue && !paused ? 'overdue' : ''}">${due ? escapeHTML(due.text) : '—'}</div>
      <label class="remember-toggle" title="Remind me about this item">
        <input type="checkbox" class="recurring-reminder" data-recurring-id="${r.id}" ${r.isReminderEnabled ? 'checked' : ''}>
        <span class="switch" aria-hidden="true"></span>
        <span class="remember-toggle-label">Remind me</span>
      </label>
      ${manage ? `
        <div class="list-row-actions">
          ${paused
            ? `<button class="btn btn-ghost btn-sm recurring-resume" data-recurring-id="${r.id}">Resume</button>`
            : `<button class="btn btn-ghost btn-sm recurring-pause" data-recurring-id="${r.id}">Pause</button>`}
          <button class="btn btn-ghost btn-sm recurring-edit" data-recurring-id="${r.id}">Edit</button>
        </div>
      ` : ''}
    </div>
  `;
}

function groupUpcoming() {
  return groupRecurring()
    .filter(r => !r.isPaused && r.nextDueDate && daysUntilDate(r.nextDueDate) >= 0)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
    .slice(0, 4);
}

function _upcomingHtml(upcoming) {
  if (upcoming.length === 0) return '';
  return `
    <div class="dash-card-header">
      <h2>Coming up</h2>
      <span class="dash-card-sub text-muted">Also on your dashboard</span>
    </div>
    <div class="recurring-upcoming">
      ${upcoming.map(r => `
        <div class="card recurring-upcoming-card">
          <div class="recurring-upcoming-title">${escapeHTML(r.title)}</div>
          <div class="recurring-amount">${formatPeso(r.amount)}</div>
          <div class="list-row-subtitle">${formatDate(r.nextDueDate)} · ${escapeHTML(dueLabel(r.nextDueDate).text)}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function _listHtml(items) {
  if (items.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">No recurring items</div>
        <div class="empty-state-text">Add dues or fixed costs so the group knows what's coming up next.</div>
      </div>
    `;
  }
  return `<div class="recurring-list card">${items.map(recurringRowHtml).join('')}</div>`;
}

/* ---------- Add / Edit form ---------- */

export function recurringFormContent(initial = {}) {
  const isEdit = Boolean(initial.id);
  return `
    <form id="recurring-form" class="recurring-form">
      <div class="input-wrapper">
        <label class="input-label" for="recurring-title">Name</label>
        <input type="text" class="input" id="recurring-title" name="title" maxlength="40" placeholder="e.g., Dues" value="${escapeHTML(initial.title || '')}">
        <div class="input-error-text" id="recurring-title-error" hidden></div>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="recurring-amount">Amount (₱)</label>
        <input type="number" class="input" id="recurring-amount" name="amount" min="1" step="0.01" inputmode="decimal" placeholder="0.00" value="${initial.amount ?? ''}">
        <div class="input-error-text" id="recurring-amount-error" hidden></div>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="recurring-frequency">Frequency</label>
        <div class="select-wrapper">
          <select class="select" id="recurring-frequency" name="frequency">
            ${FREQUENCIES.map(f => `<option value="${f}" ${f === initial.frequency ? 'selected' : ''}>${f[0].toUpperCase() + f.slice(1)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="recurring-due">Next due date</label>
        <input type="date" class="input" id="recurring-due" name="nextDueDate" value="${escapeHTML(initial.nextDueDate || '')}">
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="recurring-category">Category</label>
        <input type="text" class="input" id="recurring-category" name="category" maxlength="30" placeholder="e.g., Contributions" value="${escapeHTML(initial.category || '')}">
      </div>

      <div class="input-wrapper">
        <label class="input-label">Type</label>
        <div class="recurring-type-row">
          <label class="radio"><input type="radio" name="isExpense" value="false" ${initial.isExpense ? '' : 'checked'}><span>Dues (income)</span></label>
          <label class="radio"><input type="radio" name="isExpense" value="true" ${initial.isExpense ? 'checked' : ''}><span>Fixed cost (expense)</span></label>
        </div>
      </div>
    </form>
  `;
}

/** Read + validate the form. Returns the data object or false. */
export function collectRecurringForm(body) {
  const title = body.querySelector('#recurring-title').value.trim();
  const amount = parseFloat(body.querySelector('#recurring-amount').value);
  const frequency = body.querySelector('#recurring-frequency').value;
  const nextDueDate = body.querySelector('#recurring-due').value;
  const category = body.querySelector('#recurring-category').value.trim();
  const isExpense = body.querySelector('input[name="isExpense"]:checked')?.value === 'true';
  let ok = true;
  const showError = (id, msg) => {
    const el = body.querySelector(`#${id}`);
    if (el) { el.textContent = msg; el.hidden = false; }
  };
  if (!title) { showError('recurring-title-error', 'Give the item a name.'); ok = false; }
  if (!Number.isFinite(amount) || amount <= 0) {
    body.querySelector('#recurring-amount').classList.add('input-error');
    showError('recurring-amount-error', 'Enter an amount greater than 0.');
    ok = false;
  }
  if (!ok) return false;
  return {
    title,
    amount,
    frequency,
    nextDueDate: nextDueDate || null,
    category: category || 'Misc',
    isExpense,
  };
}

export function openAddRecurringModal() {
  if (!can(store.user.currentRole, 'manage_recurring')) {
    assertCanManageRecurring();
    return;
  }
  openModal({
    title: 'Add Recurring Item',
    content: recurringFormContent(),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Save', className: 'btn-primary', primary: true, onClick: () => saveRecurring(null) },
    ],
  });
}

export function openEditRecurringModal(item) {
  if (!can(store.user.currentRole, 'manage_recurring')) {
    assertCanManageRecurring();
    return;
  }
  openModal({
    title: `Edit Recurring — ${item.title}`,
    content: recurringFormContent(item),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Save changes', className: 'btn-primary', primary: true, onClick: () => saveRecurring(item) },
    ],
  });
}

function saveRecurring(existing) {
  const body = document.querySelector('.modal-body');
  const data = collectRecurringForm(body);
  if (data === false) return false; // stay open with inline errors

  if (existing) {
    store.updateRecurring(existing.id, data);
    toast.success(`Recurring updated: ${data.title}`);
  } else {
    store.addRecurring({
      groupId: store.activeGroupId,
      ...data,
      isReminderEnabled: true,
      isPaused: false,
    });
    toast.success(`Recurring added: ${data.title}`);
  }
  return true;
}

/* ---------- Page ---------- */

export const Recurring = {
  render() {
    const items = groupRecurring();
    const manage = can(store.user.currentRole, 'manage_recurring');
    const upcoming = groupUpcoming();

    return `
      <div class="page recurring-page">
        <div class="txn-title">
          <h1>Recurring</h1>
          ${manage ? '<button class="btn btn-primary" data-action="add-recurring">+ Add Item</button>' : ''}
        </div>

        <div id="recurring-upcoming-wrap">${_upcomingHtml(upcoming)}</div>

        <div class="dash-card-header">
          <h2>Dues &amp; fixed costs</h2>
          <span class="dash-card-sub text-muted">${items.length} item${items.length === 1 ? '' : 's'}</span>
        </div>
        <div id="recurring-list">${_listHtml(items)}</div>
      </div>
    `;
  },

  mount(root) {
    root.querySelector('[data-action="add-recurring"]')
      ?.addEventListener('click', () => openAddRecurringModal());

    const list = root.querySelector('#recurring-list');

    // "Remind me" toggle — any role; writes straight to the store.
    list.addEventListener('change', e => {
      const input = e.target.closest('.recurring-reminder');
      if (!input) return;
      store.toggleReminder(input.dataset.recurringId, input.checked);
      toast.success(input.checked ? "We'll remind you before it's due." : 'Reminders off for this item.');
    });

    list.addEventListener('click', e => {
      const item = store.recurringItems.find(r => r.id === e.target.closest('[data-recurring-id]')?.dataset.recurringId);
      if (!item) return;

      const editBtn = e.target.closest('.recurring-edit');
      if (editBtn) { openEditRecurringModal(item); return; }

      const pauseBtn = e.target.closest('.recurring-pause');
      if (pauseBtn) {
        confirmModal('Pause item?', `“${item.title}” will be hidden from reminders and the dashboard until resumed.`, () => {
          store.updateRecurring(item.id, { isPaused: true });
          toast.success(`Paused: ${item.title}`);
        });
        return;
      }

      const resumeBtn = e.target.closest('.recurring-resume');
      if (resumeBtn) {
        store.updateRecurring(item.id, { isPaused: false });
        toast.success(`Resumed: ${item.title}`);
      }
    });

    this._unsubscribe = store.subscribe(() => {
      if (!document.body.contains(root)) return;
      const el = root.querySelector('#recurring-list');
      if (el) el.innerHTML = _listHtml(groupRecurring());
      const wrap = root.querySelector('#recurring-upcoming-wrap');
      if (wrap) wrap.innerHTML = _upcomingHtml(groupUpcoming());
    });
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};
