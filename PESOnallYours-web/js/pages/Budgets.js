/**
 * Budgets — per event/project budget cards with progress bars and status
 * tags, an overall summary ring, and an Add/Edit Budget modal.
 * Budget changes are gated behind manage_budgets (Officer/Admin only).
 */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso, calculatePercentage } from '../lib/format.js';
import { calculateBudgetStatus, budgetSummary } from '../lib/calculations.js';
import { openModal, alertModal } from '../components/Modal.js';
import { toast } from '../components/Toast.js';

const STATUS_LABELS = { on_track: 'On Track', near_limit: 'Near Limit', over: 'Over' };

/* Palette validated against the dark surface (#121826) with the dataviz
   validator: spent green #239a5b, over badge #f39c12, unspent expense
   #e74c3c. Three series, so the legend is always shown — identity is
   never color-alone. */
const CHART_COLORS = {
  spent: '#239a5b',
  over: '#f39c12',
  unspent: '#e74c3c',
};

function groupBudgets() {
  const gid = store.activeGroupId;
  return store.budgets.filter(b => b.groupId === gid);
}

function assertCanManageBudgets() {
  if (can(store.user.currentRole, 'manage_budgets')) return;
  alertModal('Read-only view', 'Only officers and admins can add or edit budgets. Switch your role in the header to make changes.');
}

/**
 * Form body for the Add / Edit Budget modal. `initial` pre-fills for
 * edit mode; the spent field is read-only there (it moves with
 * transactions, not with the budget row).
 */
export function budgetFormContent(initial = {}) {
  const spent = initial.spentAmount ?? 0;
  const isEdit = Boolean(initial.id);
  return `
    <form id="budget-form" class="budget-form">
      <div class="input-wrapper">
        <label class="input-label" for="budget-title">Event / Project</label>
        <input type="text" class="input" id="budget-title" name="title" placeholder="e.g., Orientation" maxlength="40" value="${escapeHTML(initial.title || '')}">
        <div class="input-error-text" id="budget-title-error" hidden></div>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="budget-allocated">Limit amount (₱)</label>
        <input type="number" class="input" id="budget-allocated" name="allocated" min="1" step="0.01" inputmode="decimal" placeholder="0.00" value="${initial.allocatedAmount ?? ''}">
        <div class="input-error-text" id="budget-allocated-error" hidden></div>
      </div>

      ${isEdit ? `
        <div class="input-wrapper">
          <label class="input-label" for="budget-spent">Spent so far</label>
          <input type="number" class="input" id="budget-spent" value="${spent}" disabled>
          <div class="input-hint">Moves automatically when transactions are recorded.</div>
        </div>
      ` : ''}
    </form>
  `;
}

/** Read + validate the form. Returns { title, allocatedAmount } or false. */
export function collectBudgetForm(body) {
  const title = body.querySelector('#budget-title').value.trim();
  const allocated = parseFloat(body.querySelector('#budget-allocated').value);
  let ok = true;
  const showError = (id, msg) => {
    const el = body.querySelector(`#${id}`);
    if (el) { el.textContent = msg; el.hidden = false; }
  };
  if (!title) { showError('budget-title-error', 'Give the budget a name.'); ok = false; }
  if (!Number.isFinite(allocated) || allocated <= 0) {
    body.querySelector('#budget-allocated').classList.add('input-error');
    showError('budget-allocated-error', 'Enter a limit amount greater than 0.');
    ok = false;
  }
  if (ok) body.querySelector('#budget-allocated').classList.remove('input-error');
  if (!ok) return false;
  return { title, allocatedAmount: allocated };
}

/** Open the Add-Budget modal. Returns the handle; undefined for Members. */
export function openAddBudgetModal() {
  if (!can(store.user.currentRole, 'manage_budgets')) {
    assertCanManageBudgets();
    return;
  }
  const handle = openModal({
    title: 'Add Budget',
    content: budgetFormContent(),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Save', className: 'btn-primary', primary: true, onClick: () => saveBudget(null) },
    ],
  });
  return handle;
}

/** Open the Edit-Budget modal for an existing budget row. */
export function openEditBudgetModal(budget) {
  if (!can(store.user.currentRole, 'manage_budgets')) {
    assertCanManageBudgets();
    return;
  }
  const handle = openModal({
    title: `Edit Budget — ${budget.title}`,
    content: budgetFormContent(budget),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Save changes', className: 'btn-primary', primary: true, onClick: () => saveBudget(budget) },
    ],
  });
  return handle;
}

function saveBudget(existing) {
  const body = document.querySelector('.modal-body');
  const data = collectBudgetForm(body);
  if (data === false) return false; // stay open with inline errors

  if (existing) {
    const spent = existing.spentAmount;
    store.updateBudget(existing.id, {
      ...data,
      eventTag: data.title,
      status: calculateBudgetStatus(data.allocatedAmount, spent),
    });
    toast.success(`Budget updated: ${data.title} · limit ${formatPeso(data.allocatedAmount)}`);
  } else {
    store.addBudget({
      groupId: store.activeGroupId,
      title: data.title,
      eventTag: data.title,
      allocatedAmount: data.allocatedAmount,
      spentAmount: 0,
      period: '—',
      status: 'on_track',
    });
    toast.success(`Budget added: ${data.title} · limit ${formatPeso(data.allocatedAmount)}`);
  }
  return true;
}

function statusChip(status) {
  const cls = status === 'on_track' ? 'chip-income' : status === 'near_limit' ? 'chip-badge' : 'chip-expense';
  return `<span class="chip ${cls} budget-status-chip">${STATUS_LABELS[status]}</span>`;
}

function budgetCardHtml(b) {
  const status = calculateBudgetStatus(b.allocatedAmount, b.spentAmount);
  const pct = calculatePercentage(b.spentAmount, b.allocatedAmount);
  const fillCls = status === 'on_track' ? 'progress-fill-income'
    : status === 'near_limit' ? 'progress-fill-badge' : 'progress-fill-expense';
  const remaining = b.allocatedAmount - b.spentAmount;
  const manage = can(store.user.currentRole, 'manage_budgets');
  return `
    <div class="card budget-card" data-budget-id="${b.id}">
      <div class="budget-card-head">
        <div>
          <div class="budget-card-title">${escapeHTML(b.title)}</div>
          <div class="budget-card-sub text-muted">${escapeHTML(b.period || '—')}${b.eventTag && b.eventTag !== b.title ? ` · ${escapeHTML(b.eventTag)}` : ''}</div>
        </div>
        ${statusChip(status)}
      </div>
      <div class="progress-bar budget-progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Budget used">
        <div class="progress-fill ${fillCls}" style="width: ${pct}%"></div>
      </div>
      <div class="budget-card-numbers">
        <span class="text-muted">Spent ${formatPeso(b.spentAmount)} of ${formatPeso(b.allocatedAmount)}</span>
        <span class="${remaining >= 0 ? 'text-income' : 'text-expense'}">${remaining >= 0 ? `${formatPeso(remaining)} left` : `${formatPeso(-remaining)} over`}</span>
      </div>
      ${manage ? `<button class="btn btn-ghost btn-sm budget-edit" data-budget-id="${b.id}">Edit</button>` : ''}
    </div>
  `;
}

function _cardsHtml(budgets) {
  if (budgets.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">No budgets yet</div>
        <div class="empty-state-text">Add a budget for an event or project to start tracking its limit and spending.</div>
      </div>
    `;
  }
  return `<div class="budget-grid">${budgets.map(budgetCardHtml).join('')}</div>`;
}

function _ringHtml(budgets, rootId) {
  const s = budgetSummary(budgets);
  if (budgets.length === 0 || s.allocated === 0 && s.spent === 0) {
    return `<div class="empty-state compact chart-empty"><div class="empty-state-title">Nothing to summarize</div><div class="empty-state-text">The overview ring fills in once budgets exist.</div></div>`;
  }
  return `
    <div class="chart-container ring-smaller">
      <canvas id="${rootId}" aria-label="Budget overview: spent, over allocation, and unspent"></canvas>
    </div>
    <div class="ring-legend">
      <div class="ring-legend-row"><span class="ring-swatch" style="background:${CHART_COLORS.spent}"></span><span>Spent</span><strong>${formatPeso(s.spentWithin)}</strong></div>
      <div class="ring-legend-row"><span class="ring-swatch" style="background:${CHART_COLORS.over}"></span><span>Over</span><strong>${formatPeso(s.over)}</strong></div>
      <div class="ring-legend-row"><span class="ring-swatch" style="background:${CHART_COLORS.unspent}"></span><span>Unspent</span><strong>${formatPeso(s.unspent)}</strong></div>
    </div>
    <div class="ring-used text-muted">${s.percentUsed}% of total allocation used</div>
  `;
}

/** Build the ring canvas. Returns the chart instance or null when there's
    no data or Chart is unavailable (the HTML already shows a fallback). */
function buildRing(canvas, budgets) {
  const s = budgetSummary(budgets);
  if (!canvas || typeof Chart === 'undefined') return null;
  const values = [s.spentWithin, s.over, s.unspent];
  if (values.every(v => v === 0)) return null;
  return new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['Spent', 'Over', 'Unspent'],
      datasets: [{
        data: values,
        backgroundColor: [CHART_COLORS.spent, CHART_COLORS.over, CHART_COLORS.unspent],
        borderWidth: 0,
        spacing: 2, // gap between slices, works on any (glass) surface
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${formatPeso(ctx.parsed)}`,
          },
        },
      },
    },
  });
}

export const Budgets = {
  chart: null,

  /** Render the cards only (used after add/edit without re-mounting). */
  _cards(budgets) {
    return _cardsHtml(budgets);
  },

  render() {
    const budgets = groupBudgets();
    const s = budgetSummary(budgets);
    const manage = can(store.user.currentRole, 'manage_budgets');
    const totalAlloc = s.allocated;
    const totalSpent = s.spent;

    return `
      <div class="page budgets-page">
        <div class="txn-title">
          <h1>Budgets</h1>
          ${manage ? '<button class="btn btn-primary" data-action="add-budget">+ Add Budget</button>' : ''}
        </div>

        <div class="dash-main">
          <div class="card">
            <div class="dash-card-header">
              <h2>Overview</h2>
              <span class="dash-card-sub text-muted">${s.percentUsed}% used</span>
            </div>
            ${_ringHtml(budgets, 'budget-ring')}
          </div>

          <div class="card">
            <div class="dash-card-header">
              <h2>Totals</h2>
            </div>
            <div class="budget-totals">
              <div>
                <div class="dash-tile-label">Total allocated</div>
                <div class="dash-tile-value">${formatPeso(totalAlloc)}</div>
              </div>
              <div>
                <div class="dash-tile-label">Total spent</div>
                <div class="dash-tile-value text-expense">${formatPeso(totalSpent)}</div>
              </div>
              <div>
                <div class="dash-tile-label">Remaining</div>
                <div class="dash-tile-value ${totalAlloc - totalSpent >= 0 ? 'text-income' : 'text-expense'}">${formatPeso(totalAlloc - totalSpent)}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="dash-card-header">
          <h2>Budgets by event</h2>
        </div>
        <div id="budget-cards">${_cardsHtml(budgets)}</div>
      </div>
    `;
  },

  mount(root) {
    root.querySelector('[data-action="add-budget"]')
      ?.addEventListener('click', () => openAddBudgetModal());

    root.querySelector('#budget-cards').addEventListener('click', e => {
      const btn = e.target.closest('.budget-edit');
      if (!btn) return;
      const b = store.budgets.find(x => x.id === btn.dataset.budgetId);
      if (b) openEditBudgetModal(b);
    });

    const canvas = root.querySelector('#budget-ring');
    if (canvas) this.chart = buildRing(canvas, groupBudgets());

    // Refresh the cards + ring whenever budgets change (add/edit/delete).
    this._unsubscribe = store.subscribe(() => {
      if (!document.body.contains(root)) return;
      const budgets = groupBudgets();
      const cardsEl = root.querySelector('#budget-cards');
      if (cardsEl) cardsEl.innerHTML = _cardsHtml(budgets);
      if (this.chart) {
        const s = budgetSummary(budgets);
        this.chart.data.datasets[0].data = [s.spentWithin, s.over, s.unspent];
        this.chart.update();
        const used = root.querySelector('.ring-used');
        if (used) used.textContent = `${s.percentUsed}% of total allocation used`;
      }
    });
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  },
};
