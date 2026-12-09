/**
 * Funds and Goals — fundraising goal cards with progress meters and
 * deadlines, a group reserve fund with deposit/withdraw modals, and a
 * fund audit ledger. Every goal or reserve change writes a ledger
 * entry; all changes are gated behind manage_goals (Officer/Admin).
 */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso, formatDate, formatDateTime, calculatePercentage } from '../lib/format.js';
import { canWithdrawReserve, daysUntilDate } from '../lib/calculations.js';
import { openModal, alertModal } from '../components/Modal.js';
import { toast } from '../components/Toast.js';

const CATEGORIES = ['Fundraising', 'Reserve', 'Savings', 'Event'];

function activeGroup() {
  return store.groups.find(g => g.id === store.activeGroupId);
}

function groupGoals() {
  const gid = store.activeGroupId;
  return store.goals.filter(g => g.groupId === gid);
}

function assertCanManageGoals() {
  if (can(store.user.currentRole, 'manage_goals')) return;
  alertModal('Read-only view', 'Only officers and admins can change goals or the reserve. Switch your role in the header to make changes.');
}

function deadlineLabel(dateStr) {
  const days = daysUntilDate(dateStr);
  if (days > 0) return `${days} day${days === 1 ? '' : 's'} left`;
  if (days === 0) return 'Due today';
  return `${-days} day${days === -1 ? '' : 's'} overdue`;
}

/* ---------- Goal card ---------- */

function goalCardHtml(g) {
  const pct = calculatePercentage(g.currentAmount, g.targetAmount);
  const reached = g.targetAmount > 0 && g.currentAmount >= g.targetAmount;
  const fillCls = reached ? 'progress-fill-income' : pct >= 80 ? 'progress-fill-badge' : 'progress-fill-income';
  const overdue = g.deadline && daysUntilDate(g.deadline) < 0;
  const manage = can(store.user.currentRole, 'manage_goals');
  return `
    <div class="card goal-card" data-goal-id="${g.id}">
      <div class="goal-card-head">
        <div>
          <div class="goal-card-title">${escapeHTML(g.title)}</div>
          <div class="goal-card-sub text-muted">${escapeHTML(g.category || '—')}</div>
        </div>
        ${reached ? '<span class="chip chip-income">Reached</span>' : ''}
      </div>
      <div class="progress-bar goal-progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Goal progress">
        <div class="progress-fill ${fillCls}" style="width: ${pct}%"></div>
      </div>
      <div class="goal-card-numbers">
        <span>${formatPeso(g.currentAmount)} of ${formatPeso(g.targetAmount)}</span>
        ${g.deadline ? `<span class="${overdue ? 'text-expense' : 'text-muted'}">${formatDate(g.deadline)} · ${escapeHTML(deadlineLabel(g.deadline))}</span>` : '<span class="text-muted">No deadline</span>'}
      </div>
      ${manage ? `<button class="btn btn-ghost btn-sm goal-edit" data-goal-id="${g.id}">Edit</button>` : ''}
    </div>
  `;
}

function _goalsHtml(goals) {
  if (goals.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">No goals yet</div>
        <div class="empty-state-text">Add a fundraising goal with a target and deadline to start tracking it here.</div>
      </div>
    `;
  }
  return `<div class="goal-list">${goals.map(goalCardHtml).join('')}</div>`;
}

/* ---------- Goal modal ---------- */

export function goalFormContent(initial = {}) {
  const isEdit = Boolean(initial.id);
  return `
    <form id="goal-form" class="goal-form">
      <div class="input-wrapper">
        <label class="input-label" for="goal-title">Goal name</label>
        <input type="text" class="input" id="goal-title" name="title" maxlength="40" placeholder="e.g., Year-End Fund" value="${escapeHTML(initial.title || '')}">
        <div class="input-error-text" id="goal-title-error" hidden></div>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="goal-category">Category</label>
        <div class="select-wrapper">
          <select class="select" id="goal-category" name="category">
            ${CATEGORIES.map(c => `<option value="${c}" ${c === initial.category ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="goal-target">Target amount (₱)</label>
        <input type="number" class="input" id="goal-target" name="target" min="1" step="0.01" inputmode="decimal" placeholder="0.00" value="${initial.targetAmount ?? ''}">
        <div class="input-error-text" id="goal-target-error" hidden></div>
      </div>

      ${isEdit ? `
        <div class="input-wrapper">
          <label class="input-label" for="goal-current">Collected so far</label>
          <input type="number" class="input" id="goal-current" name="current" min="0" step="0.01" inputmode="decimal" value="${initial.currentAmount ?? 0}">
          <div class="input-error-text" id="goal-current-error" hidden></div>
        </div>
      ` : ''}

      <div class="input-wrapper">
        <label class="input-label" for="goal-deadline">Deadline</label>
        <input type="date" class="input" id="goal-deadline" name="deadline" value="${escapeHTML(initial.deadline || '')}">
        <div class="input-hint">Optional — shown as days left or overdue.</div>
      </div>
    </form>
  `;
}

/** Read + validate the goal form. Returns the data object or false. */
export function collectGoalForm(body) {
  const title = body.querySelector('#goal-title').value.trim();
  const category = body.querySelector('#goal-category').value;
  const target = parseFloat(body.querySelector('#goal-target').value);
  const currentEl = body.querySelector('#goal-current');
  const current = currentEl ? parseFloat(currentEl.value) : 0;
  const deadline = body.querySelector('#goal-deadline').value;
  let ok = true;
  const showError = (id, msg) => {
    const el = body.querySelector(`#${id}`);
    if (el) { el.textContent = msg; el.hidden = false; }
  };
  if (!title) { showError('goal-title-error', 'Give the goal a name.'); ok = false; }
  if (!Number.isFinite(target) || target <= 0) {
    body.querySelector('#goal-target').classList.add('input-error');
    showError('goal-target-error', 'Enter a target amount greater than 0.');
    ok = false;
  }
  if (currentEl && (!Number.isFinite(current) || current < 0)) {
    currentEl.classList.add('input-error');
    showError('goal-current-error', 'Collected must be 0 or more.');
    ok = false;
  }
  if (!ok) return false;
  return {
    title,
    category,
    targetAmount: target,
    currentAmount: current,
    deadline: deadline || null,
  };
}

export function openAddGoalModal() {
  if (!can(store.user.currentRole, 'manage_goals')) {
    assertCanManageGoals();
    return;
  }
  openModal({
    title: 'Add Goal',
    content: goalFormContent(),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Save', className: 'btn-primary', primary: true, onClick: () => saveGoal(null) },
    ],
  });
}

export function openEditGoalModal(goal) {
  if (!can(store.user.currentRole, 'manage_goals')) {
    assertCanManageGoals();
    return;
  }
  openModal({
    title: `Edit Goal — ${goal.title}`,
    content: goalFormContent(goal),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Save changes', className: 'btn-primary', primary: true, onClick: () => saveGoal(goal) },
    ],
  });
}

function saveGoal(existing) {
  const body = document.querySelector('.modal-body');
  const data = collectGoalForm(body);
  if (data === false) return false; // stay open with inline errors

  if (existing) {
    store.updateGoal(existing.id, { ...data, currentAmount: data.currentAmount ?? existing.currentAmount });
    toast.success(`Goal updated: ${data.title}`);
  } else {
    store.addGoal({
      groupId: store.activeGroupId,
      title: data.title,
      category: data.category,
      targetAmount: data.targetAmount,
      currentAmount: 0,
      deadline: data.deadline,
    });
    toast.success(`Goal added: ${data.title} · target ${formatPeso(data.targetAmount)}`);
  }
  return true;
}

/* ---------- Reserve modals ---------- */

function reserveFormContent(kind, balance) {
  return `
    <form id="reserve-form" class="goal-form">
      <div class="input-wrapper">
        <label class="input-label" for="reserve-amount">${kind === 'withdraw' ? 'Withdraw amount' : 'Deposit amount'} (₱)</label>
        <input type="number" class="input" id="reserve-amount" name="amount" min="1" step="0.01" inputmode="decimal" placeholder="0.00"${kind === 'withdraw' ? ` max="${balance}"` : ''}>
        <div class="input-error-text" id="reserve-amount-error" hidden></div>
      </div>
      <div class="input-wrapper">
        <label class="input-label" for="reserve-note">Note</label>
        <input type="text" class="input" id="reserve-note" name="note" maxlength="80" placeholder="e.g., Year-end contributions">
      </div>
      <div class="input-hint">${kind === 'withdraw' ? `Available: ${formatPeso(balance)}` : 'Deposits go straight to the group reserve.'}</div>
    </form>
  `;
}

function openReserveModal(kind) {
  if (!can(store.user.currentRole, 'manage_goals')) {
    assertCanManageGoals();
    return;
  }
  const group = activeGroup();
  openModal({
    title: kind === 'withdraw' ? 'Withdraw from Reserve' : 'Deposit to Reserve',
    content: reserveFormContent(kind, group?.reserveBalance || 0),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: kind === 'withdraw' ? 'Withdraw' : 'Deposit', className: 'btn-primary', primary: true, onClick: () => submitReserve(kind) },
    ],
  });
}

function submitReserve(kind) {
  const body = document.querySelector('.modal-body');
  const amount = parseFloat(body.querySelector('#reserve-amount').value);
  const note = body.querySelector('#reserve-note').value.trim();
  const group = activeGroup();
  const balance = group?.reserveBalance || 0;
  const ok = kind === 'deposit'
    ? Number.isFinite(amount) && amount > 0
    : canWithdrawReserve(balance, amount);
  if (!ok) {
    const err = body.querySelector('#reserve-amount-error');
    err.textContent = kind === 'deposit'
      ? 'Enter an amount greater than 0.'
      : `Withdrawals can't exceed the ${formatPeso(balance)} balance.`;
    err.hidden = false;
    body.querySelector('#reserve-amount').classList.add('input-error');
    return false;
  }
  if (kind === 'deposit') {
    if (!store.depositReserve(amount, note)) return false;
    toast.success(`Deposited ${formatPeso(amount)} to the reserve`);
  } else {
    if (!store.withdrawReserve(amount, note)) return false;
    toast.success(`Withdrew ${formatPeso(amount)} from the reserve`);
  }
  return true;
}

/* ---------- Audit ledger ---------- */

const LEDGER_ICONS = {
  deposit: '+',
  withdraw: '−',
  goal_created: '★',
  goal_updated: '✎',
  goal_deleted: '✕',
};

function ledgerRowHtml(entry) {
  const isFund = entry.action === 'deposit' || entry.action === 'withdraw';
  const amountCls = entry.action === 'deposit' ? 'text-income'
    : entry.action === 'withdraw' ? 'text-expense' : 'text-muted';
  const amount = isFund ? formatPeso(entry.amount) : '—';
  return `
    <li class="list-row fund-ledger-row">
      <div class="list-row-icon">${LEDGER_ICONS[entry.action] || '•'}</div>
      <div class="list-row-content">
        <div class="list-row-title">${escapeHTML(entry.action.replace('_', ' '))}${entry.note ? ` · ${escapeHTML(entry.note)}` : ''}</div>
        <div class="list-row-subtitle">${escapeHTML(entry.userName)} · ${formatDateTime(entry.timestamp)}</div>
      </div>
      <span class="list-row-actions ${amountCls}">${amount}</span>
    </li>
  `;
}

function _ledgerHtml(entries) {
  if (entries.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">No fund entries yet</div>
        <div class="empty-state-text">Deposits, withdrawals, and goal changes show up here as audit entries.</div>
      </div>
    `;
  }
  return `<ul class="list fund-ledger">${entries.slice(0, 20).map(ledgerRowHtml).join('')}</ul>`;
}

/* ---------- Page ---------- */

export const Goals = {
  render() {
    const group = activeGroup();
    const balance = group?.reserveBalance || 0;
    const manage = can(store.user.currentRole, 'manage_goals');
    const entries = store.fundLedgerForGroup();

    return `
      <div class="page goals-page">
        <div class="txn-title">
          <h1>Funds and Goals</h1>
          ${manage ? '<button class="btn btn-primary" data-action="add-goal">+ Add Goal</button>' : ''}
        </div>

        <div class="dash-main">
          <div class="card">
            <div class="dash-card-header">
              <h2>Goals</h2>
              <span class="dash-card-sub text-muted">${group ? escapeHTML(group.name) : ''}</span>
            </div>
            <div id="goal-list">${_goalsHtml(groupGoals())}</div>
          </div>

          <div>
            <div class="card">
              <div class="dash-card-header">
                <h2>Reserve fund</h2>
              </div>
              <div class="reserve-balance-label">Current balance</div>
              <div class="dash-tile-value reserve-balance" id="reserve-balance">${formatPeso(balance)}</div>
              ${manage ? `
                <div class="reserve-actions">
                  <button class="btn btn-ghost" data-action="deposit">+ Deposit</button>
                  <button class="btn btn-danger" data-action="withdraw">− Withdraw</button>
                </div>
              ` : ''}
            </div>

            <div class="card">
              <div class="dash-card-header">
                <h2>Audit</h2>
                <span class="dash-card-sub text-muted">Last 20 entries</span>
              </div>
              <div id="fund-ledger">${_ledgerHtml(entries)}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  mount(root) {
    root.querySelector('[data-action="add-goal"]')
      ?.addEventListener('click', () => openAddGoalModal());
    root.querySelector('[data-action="deposit"]')
      ?.addEventListener('click', () => openReserveModal('deposit'));
    root.querySelector('[data-action="withdraw"]')
      ?.addEventListener('click', () => openReserveModal('withdraw'));

    root.querySelector('#goal-list').addEventListener('click', e => {
      const btn = e.target.closest('.goal-edit');
      if (!btn) return;
      const g = store.goals.find(x => x.id === btn.dataset.goalId);
      if (g) openEditGoalModal(g);
    });

    // Re-render lists + balance when goals/reserve change.
    this._unsubscribe = store.subscribe(() => {
      if (!document.body.contains(root)) return;
      const goalsEl = root.querySelector('#goal-list');
      if (goalsEl) goalsEl.innerHTML = _goalsHtml(groupGoals());
      const balanceEl = root.querySelector('#reserve-balance');
      if (balanceEl) balanceEl.textContent = formatPeso(activeGroup()?.reserveBalance || 0);
      const ledgerEl = root.querySelector('#fund-ledger');
      if (ledgerEl) ledgerEl.innerHTML = _ledgerHtml(store.fundLedgerForGroup());
    });
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};
