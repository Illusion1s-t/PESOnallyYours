/**
 * Reports — monthly summary: collections, expenses, net balance, breakdowns
 * by category and by event, CSV/PDF export, and a publish-to-members toggle.
 * Officers/Admins see every month and control publishing; Members see only
 * months that have been published.
 */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso, formatDate, calculatePercentage } from '../lib/format.js';
import { calculateTotals, groupExpensesByCategory } from '../lib/calculations.js';
import { toast } from '../components/Toast.js';

/** Last six month keys (YYYY-MM), oldest first, ending at the current month. */
function lastSixMonthKeys() {
  const now = new Date();
  const keys = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

/** "2026-12" → "December 2026" */
function monthKeyToLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
}

/** Month key for today. */
function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Transactions of the active group inside one month. */
function monthTransactions(monthKey) {
  if (!monthKey) return [];
  const gid = store.activeGroupId;
  return store.transactions.filter(t => t.groupId === gid && t.date.startsWith(monthKey));
}

/**
 * CSV for one month's transactions. Cell escaping keeps commas/quotes safe.
 * @param {import('../types.js').Transaction[]} txs
 */
function buildCsv(txs) {
  const cell = v => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const header = ['date', 'type', 'category', 'event', 'notes', 'amount', 'recorded_by'];
  const rows = txs.map(t => [
    t.date,
    t.type,
    t.category,
    t.eventTag || '',
    t.notes || '',
    t.type === 'in' ? t.amount : -t.amount,
    t.createdByName || '',
  ]);
  return [header, ...rows].map(r => r.map(cell).join(',')).join('\n');
}

function downloadCsv(monthKey, monthLabel) {
  const csv = buildCsv(monthTransactions(monthKey));
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `report-${monthKey}-${monthLabel.replace(' ', '-')}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${monthLabel} report (CSV)`);
}

/* ---------- Region builders ---------- */

/** Month selector options; `this._selected` is owned by the page. */
function monthOptions() {
  const keys = visibleMonthKeys();
  const valid = this._selected && keys.includes(this._selected) ? this._selected : (keys[0] || '');
  return `
    <div class="input-wrapper reports-month">
      <label class="input-label" for="report-month">Month</label>
      ${keys.length === 0
        ? '<div class="input-hint">No published reports yet.</div>'
        : `
      <select id="report-month" class="input select">
        ${keys.map(k => `<option value="${k}" ${k === valid ? 'selected' : ''}>${monthKeyToLabel(k)}</option>`).join('')}
      </select>`}
    </div>
  `;
}

function tilesHtml(monthKey) {
  const txs = monthTransactions(monthKey);
  const { totalIncome, totalExpenses, balance } = calculateTotals(txs);
  const netClass = balance > 0 ? 'text-income' : balance < 0 ? 'text-expense' : 'text-muted';
  return `
    <div class="dash-tiles">
      <div class="dash-tile">
        <span class="dash-tile-label">Collections</span>
        <span class="dash-tile-value text-income">${formatPeso(totalIncome)}</span>
        <span class="dash-tile-sub text-muted">${txs.filter(t => t.type === 'in').length} income entry${txs.filter(t => t.type === 'in').length === 1 ? '' : 'ies'}</span>
      </div>
      <div class="dash-tile">
        <span class="dash-tile-label">Expenses</span>
        <span class="dash-tile-value text-expense">${formatPeso(totalExpenses)}</span>
        <span class="dash-tile-sub text-muted">${txs.filter(t => t.type === 'out').length} expense entry${txs.filter(t => t.type === 'out').length === 1 ? '' : 'ies'}</span>
      </div>
      <div class="dash-tile dash-tile-balance">
        <span class="dash-tile-label">Net balance</span>
        <span class="dash-tile-value ${netClass}">${formatPeso(balance)}</span>
        <span class="dash-tile-sub text-muted">${txs.length} transaction${txs.length === 1 ? '' : 's'} this month</span>
      </div>
    </div>
  `;
}

/** One label + amount + share bar; text carries the identity, color is reinforcement only. */
function barRow(label, value, total, fillClass, amountClass) {
  const pct = calculatePercentage(value, total);
  return `
    <div class="report-bar-row">
      <div class="report-bar-head">
        <span class="report-bar-label">${escapeHTML(label)}</span>
        <span class="report-bar-value ${amountClass}">${formatPeso(value)}</span>
      </div>
      <div class="progress-bar" role="img" aria-label="${escapeHTML(label)}: ${formatPeso(value)}, ${pct}% of ${escapeHTML(total ? 'total' : 'no total')}">
        <div class="progress-fill ${fillClass}" style="width: ${pct}%"></div>
      </div>
    </div>
  `;
}

function categoryBreakdownHtml(monthKey) {
  const txs = monthTransactions(monthKey).filter(t => t.type === 'out');
  const { totalExpenses } = calculateTotals(txs);
  const cats = groupExpensesByCategory(txs).sort((a, b) => b.value - a.value);
  if (cats.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">No expenses this month</div>
        <div class="empty-state-text">Categories will appear here once expenses are recorded.</div>
      </div>
    `;
  }
  return `<div class="report-bar-list">${cats.map(c => barRow(c.name, c.value, totalExpenses, 'progress-fill-expense', 'text-expense')).join('')}</div>`;
}

function eventBreakdownHtml(monthKey) {
  const txs = monthTransactions(monthKey);
  const byEvent = {};
  for (const t of txs) {
    const key = t.eventTag || 'General';
    byEvent[key] = byEvent[key] || { income: 0, expenses: 0 };
    if (t.type === 'in') byEvent[key].income += t.amount;
    else byEvent[key].expenses += t.amount;
  }
  const events = Object.entries(byEvent).sort((a, b) => (b[1].income + b[1].expenses) - (a[1].income + a[1].expenses));
  if (events.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">Nothing recorded this month</div>
        <div class="empty-state-text">Events and budgets will appear here when transactions carry an event tag.</div>
      </div>
    `;
  }
  const { totalIncome, totalExpenses } = calculateTotals(txs);
  return `
    <div class="report-bar-list">
      ${events.map(([name, v]) => `
        <div class="report-event-row">
          <div class="report-bar-head">
            <span class="report-bar-label">${escapeHTML(name)}</span>
            <span class="report-event-amounts">
              <span class="text-income">${v.income ? `+${formatPeso(v.income)}` : ''}</span>
              <span class="text-expense">${v.expenses ? `−${formatPeso(v.expenses)}` : ''}</span>
            </span>
          </div>
          ${v.expenses > 0
            ? `<div class="progress-bar" role="img" aria-label="${escapeHTML(name)} expenses ${formatPeso(v.expenses)}, ${calculatePercentage(v.expenses, totalExpenses)}% of total">
                 <div class="progress-fill progress-fill-expense" style="width: ${calculatePercentage(v.expenses, totalExpenses)}%"></div>
               </div>`
            : '<div class="progress-bar" role="img" aria-label="Income only"><div class="progress-fill progress-fill-income" style="width: 100%"></div></div>'}
          ${v.income > 0 ? `<div class="progress-bar" role="img" aria-label="${escapeHTML(name)} income ${formatPeso(v.income)}, ${calculatePercentage(v.income, totalIncome)}% of total">
               <div class="progress-fill progress-fill-income" style="width: ${calculatePercentage(v.income, totalIncome)}%"></div>
             </div>` : ''}
        </div>
      `).join('')}
    </div>
  `;
}

function actionsHtml(monthKey) {
  const canPublish = can(store.user.currentRole, 'publish_reports');
  const pub = (store.publishedReports || {})[monthKey];
  return `
    <div class="card report-actions-card">
      <div class="dash-card-header">
        <div><h2>Report actions</h2><div class="dash-card-sub text-muted">${monthKeyToLabel(monthKey)}</div></div>
      </div>
      <div class="report-actions">
        <button class="btn btn-ghost" data-action="export-csv">Export CSV</button>
        <button class="btn btn-ghost" data-action="export-pdf">Export PDF</button>
        ${canPublish ? `
          <div class="remember-toggle report-publish-toggle">
            <input type="checkbox" id="report-publish" ${pub ? 'checked' : ''}>
            <span class="switch"></span>
            <span class="remember-toggle-label">Publish to members</span>
          </div>
        ` : (pub
          ? `<span class="chip chip-income">Published ${formatDate(pub.publishedAt)} by ${escapeHTML(pub.by)}</span>`
          : '<span class="chip">Not published to members</span>')}
      </div>
    </div>
  `;
}

/* ---------- Page ---------- */

/** Months this role may open: everyone sees published months, publishers see the last six. */
function visibleMonthKeys() {
  if (can(store.user.currentRole, 'publish_reports')) return lastSixMonthKeys();
  return Object.keys(store.publishedReports || {}).sort().reverse();
}

/** Pick the month the page opens on: current month for publishers, most recent published for Members. */
function initialMonthKey() {
  const keys = visibleMonthKeys();
  return can(store.user.currentRole, 'publish_reports') ? currentMonthKey() : (keys[0] || '');
}

export const Reports = {
  render() {
    this._selected = initialMonthKey();
    const monthKey = this._selected;
    const empty = !monthKey;
    return `
      <div class="page reports-page">
        <div class="txn-title"><h1>Reports</h1></div>
        <div id="report-month-select">${monthOptions.call(this)}</div>
        ${empty ? `
        <div class="card">
          <div class="empty-state compact">
            <div class="empty-state-title">No published reports yet</div>
            <div class="empty-state-text">Officers and admins publish a monthly report and it will show up here.</div>
          </div>
        </div>` : `
        <div id="report-tiles">${tilesHtml(monthKey)}</div>
        <div class="dash-main">
          <div class="card">
            <div class="dash-card-header">
              <div><h2>Expenses by category</h2><div class="dash-card-sub text-muted">Where the money went</div></div>
            </div>
            <div id="report-categories">${categoryBreakdownHtml(monthKey)}</div>
          </div>
          <div class="card">
            <div class="dash-card-header">
              <div><h2>By event / budget</h2><div class="dash-card-sub text-muted">Collections and spending per event</div></div>
            </div>
            <div id="report-events">${eventBreakdownHtml(monthKey)}</div>
          </div>
        </div>
        <div id="report-actions">${actionsHtml(monthKey)}</div>`}
      </div>
    `;
  },

  mount(root) {
    const wire = monthKey => {
      const sel = root.querySelector('#report-month-select select');
      if (sel) sel.addEventListener('change', e => { this._selected = e.target.value; refresh(); });
      const publish = root.querySelector('#report-publish');
      if (publish) publish.addEventListener('change', e => {
        if (e.target.checked) store.publishReport(monthKey, monthKeyToLabel(monthKey));
        else store.unpublishReport(monthKey);
      });
    };

    const refresh = () => {
      if (!document.body.contains(root)) return;
      const keys = visibleMonthKeys();
      const wanted = this._selected;
      this._selected = wanted && keys.includes(wanted) ? wanted : (keys[0] || '');
      const monthKey = this._selected;
      root.querySelector('#report-month-select').innerHTML = monthOptions.call(this);
      if (!monthKey) return;
      root.querySelector('#report-tiles').innerHTML = tilesHtml(monthKey);
      root.querySelector('#report-categories').innerHTML = categoryBreakdownHtml(monthKey);
      root.querySelector('#report-events').innerHTML = eventBreakdownHtml(monthKey);
      root.querySelector('#report-actions').innerHTML = actionsHtml(monthKey);
      wire(monthKey);
    };

    root.addEventListener('click', e => {
      const action = e.target.closest('[data-action]')?.dataset.action;
      if (action === 'export-csv') downloadCsv(this._selected, monthKeyToLabel(this._selected));
      if (action === 'export-pdf') toast.info('PDF export is a demo — the CSV download is the real one.');
    });

    wire(this._selected);
    this._unsubscribe = store.subscribe(() => { refresh(); });
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};
