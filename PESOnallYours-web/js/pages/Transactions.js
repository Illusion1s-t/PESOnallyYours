/**
 * Transactions — Daily/Weekly/Monthly/Yearly tabs, keyword search,
 * category / event / date filters, sort, and a list with colored amounts.
 * Rows link to the transaction detail (#/transactions/:id).
 */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso, formatDate } from '../lib/format.js';
import { filterByPeriod, calculateTotals } from '../lib/calculations.js';
import {
  INCOME_CATEGORIES, EXPENSE_CATEGORIES, openAddTransactionModal,
} from '../components/TransactionForm.js';

const PERIODS = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

const SORTS = [
  { key: 'newest', label: 'Newest first' },
  { key: 'oldest', label: 'Oldest first' },
  { key: 'highest', label: 'Highest amount' },
  { key: 'lowest', label: 'Lowest amount' },
];

const ALL_CATEGORIES = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

function txIcon(type) {
  return type === 'in'
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="17 7 7 17"/><polyline points="8 7 17 17 17 10"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="7 17 17 7"/><polyline points="16 7 17 17 17 10"/></svg>';
}

export const Transactions = {
  period: 'weekly',
  sort: 'newest',
  search: '',
  category: '',
  event: '',
  date: '',

  /** Pure filtering + sorting, exposed for testing. */
  applyFilters(txs) {
    let list = filterByPeriod(txs, this.period);
    if (this.search) {
      const q = this.search.toLowerCase();
      list = list.filter(t =>
        [t.category, t.notes, t.eventTag, t.createdByName]
          .filter(Boolean)
          .some(v => v.toLowerCase().includes(q)),
      );
    }
    if (this.category) list = list.filter(t => t.category === this.category);
    if (this.event) list = list.filter(t => t.eventTag === this.event);
    if (this.date) list = list.filter(t => t.date.slice(0, 10) === this.date);

    switch (this.sort) {
      case 'newest': return [...list].sort((a, b) => b.date.localeCompare(a.date));
      case 'oldest': return [...list].sort((a, b) => a.date.localeCompare(b.date));
      case 'highest': return [...list].sort((a, b) => b.amount - a.amount);
      case 'lowest': return [...list].sort((a, b) => a.amount - b.amount);
      default: return list;
    }
  },

  groupEvents() {
    const txs = store.transactions.filter(t => t.groupId === store.activeGroupId);
    return [...new Set(txs.map(t => t.eventTag).filter(Boolean))].sort();
  },

  /** Render a specific list (used after edits/deletes without re-mounting). */
  _listHtml(txs) {
    if (txs.length === 0) {
      return `
        <div class="empty-state compact">
          <div class="empty-state-title">No transactions here</div>
          <div class="empty-state-text">Nothing matches the current period and filters.</div>
        </div>
      `;
    }
    const total = calculateTotals(txs);
    return `
      <div class="list">
        ${txs.map(t => `
          <a class="list-row txn-row" href="#/transactions/${encodeURIComponent(t.id)}">
            <div class="list-row-icon text-${t.type === 'in' ? 'income' : 'expense'}">${txIcon(t.type)}</div>
            <div class="list-row-content">
              <div class="list-row-title">${escapeHTML(t.category)}${t.eventTag ? ` · ${escapeHTML(t.eventTag)}` : ''}</div>
              <div class="list-row-subtitle">${formatDate(t.date)} · ${escapeHTML(t.createdByName || 'Unknown')}</div>
            </div>
            <div class="list-row-actions">
              <span class="txn-amount text-${t.type === 'in' ? 'income' : 'expense'}">${t.type === 'in' ? '+' : '−'}${formatPeso(t.amount)}</span>
            </div>
          </a>
        `).join('')}
      </div>
      <div class="txn-totals">
        <span class="text-muted">In: <strong class="text-income">+${formatPeso(total.totalIncome)}</strong></span>
        <span class="text-muted">Out: <strong class="text-expense">−${formatPeso(total.totalExpenses)}</strong></span>
        <span class="text-muted">Net: <strong class="text-${total.balance >= 0 ? 'income' : 'expense'}">${formatPeso(total.balance)}</strong></span>
      </div>
    `;
  },

  render() {
    const txs = store.transactions.filter(t => t.groupId === store.activeGroupId);
    const events = this.groupEvents();
    const filtered = this.applyFilters(txs);
    const canAdd = can(store.user.currentRole, 'add_group_transaction');

    return `
      <div class="page txn-page">
        <div class="txn-title">
          <h1>Transactions</h1>
          ${canAdd ? '<button class="btn btn-primary txn-add" data-action="add">+ Add</button>' : ''}
        </div>

        <div class="txn-tabs" role="tablist" aria-label="Period">
          ${PERIODS.map(p => `
            <button class="txn-tab ${this.period === p.key ? 'active' : ''}" data-period="${p.key}" role="tab" aria-selected="${this.period === p.key}">
              ${p.label}
            </button>
          `).join('')}
        </div>

        <div class="txn-filters">
          <input type="search" class="input input-search" id="txn-search" placeholder="Search category, notes, event…" value="${escapeHTML(this.search)}" aria-label="Search">
          <div class="select-wrapper">
            <select class="select" id="txn-filter-category" aria-label="Category">
              <option value="">All categories</option>
              ${ALL_CATEGORIES.map(c => `<option value="${escapeHTML(c)}" ${this.category === c ? 'selected' : ''}>${escapeHTML(c)}</option>`).join('')}
            </select>
          </div>
          <div class="select-wrapper">
            <select class="select" id="txn-filter-event" aria-label="Event / project">
              <option value="">All events</option>
              ${events.map(e => `<option value="${escapeHTML(e)}" ${this.event === e ? 'selected' : ''}>${escapeHTML(e)}</option>`).join('')}
            </select>
          </div>
          <input type="date" class="input" id="txn-filter-date" value="${escapeHTML(this.date)}" aria-label="Date">
          <div class="select-wrapper">
            <select class="select" id="txn-sort" aria-label="Sort">
              ${SORTS.map(s => `<option value="${s.key}" ${this.sort === s.key ? 'selected' : ''}>${s.label}</option>`).join('')}
            </select>
          </div>
        </div>

        <div id="txn-list">${this._listHtml(filtered)}</div>
      </div>
    `;
  },

  mount(root) {
    root.querySelector('[data-action="add"]')
      ?.addEventListener('click', () => openAddTransactionModal());

    const rerender = () => {
      const txs = store.transactions.filter(t => t.groupId === store.activeGroupId);
      root.querySelector('#txn-list').innerHTML = this._listHtml(this.applyFilters(txs));
    };

    root.querySelector('#txn-search').addEventListener('input', e => {
      this.search = e.target.value;
      rerender();
    });
    root.querySelector('#txn-filter-category').addEventListener('change', e => {
      this.category = e.target.value;
      rerender();
    });
    root.querySelector('#txn-filter-event').addEventListener('change', e => {
      this.event = e.target.value;
      rerender();
    });
    root.querySelector('#txn-filter-date').addEventListener('change', e => {
      this.date = e.target.value;
      rerender();
    });
    root.querySelector('#txn-sort').addEventListener('change', e => {
      this.sort = e.target.value;
      rerender();
    });

    root.querySelectorAll('.txn-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        this.period = tab.dataset.period;
        root.querySelectorAll('.txn-tab').forEach(t => {
          t.classList.toggle('active', t === tab);
          t.setAttribute('aria-selected', String(t === tab));
        });
        rerender();
      });
    });

    // Keep totals in sync when the modal saves an add/edit/delete.
    this._unsubscribe = store.subscribe(() => {
      if (document.body.contains(root)) rerender();
    });
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};
