/**
 * Transaction detail (#/transactions/:id) — full entry, who recorded it,
 * and its edit history (audit trail). Officers/Admins get Edit + Delete;
 * Members get a read-only view. Unknown ids show a friendly not-found.
 */
import { store } from '../store.js';
import { navigate } from '../router.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso, formatDateTime } from '../lib/format.js';
import {
  openEditTransactionModal, deleteTransactionAndSync,
} from '../components/TransactionForm.js';
import { confirmModal } from '../components/Modal.js';
import { toast } from '../components/Toast.js';

const AUDIT_ICONS = {
  created: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  updated: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',
  deleted: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>',
};

export const TransactionDetail = {
  _tx: null,

  render(params) {
    const tx = store.transactions.find(t => t.id === params.id && t.groupId === store.activeGroupId);
    this._tx = tx || null;
    return tx ? this._detailHtml(tx) : this._notFoundHtml();
  },

  _notFoundHtml() {
    return `
      <div class="page txn-detail">
        <a class="txn-detail-back" href="#/transactions">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
          Back to Transactions
        </a>
        <div class="card">
          <div class="empty-state">
            <div class="empty-state-icon">${AUDIT_ICONS.deleted}</div>
            <div class="empty-state-title">Transaction not found</div>
            <div class="empty-state-text">It may have been deleted, or the link is out of date.</div>
          </div>
        </div>
      </div>
    `;
  },

  _detailHtml(tx) {
    const isExpense = tx.type === 'out';
    const canEdit = can(store.user.currentRole, 'edit_group_transaction');
    const audit = [...(tx.auditTrail || [])].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const grid = (label, value) => `
      <div>
        <div class="txn-detail-label">${label}</div>
        <div class="txn-detail-value">${value || '<span class="text-muted">—</span>'}</div>
      </div>`;

    return `
      <div class="page txn-detail">
        <a class="txn-detail-back" href="#/transactions">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
          Back to Transactions
        </a>

        <div class="card">
          <div class="txn-detail-header">
            <div>
              <span class="chip ${isExpense ? '' : 'chip-income'}">${isExpense ? 'Money Out' : 'Money In'}</span>
              <div class="txn-detail-amount text-${isExpense ? 'expense' : 'income'}">${isExpense ? '−' : '+'}${formatPeso(tx.amount)}</div>
            </div>
            ${canEdit ? `
              <div class="txn-detail-actions">
                <button class="btn btn-ghost" data-action="edit">Edit</button>
                <button class="btn btn-danger" data-action="delete">Delete</button>
              </div>
            ` : ''}
          </div>

          <div class="txn-detail-grid">
            ${grid('Category', escapeHTML(tx.category))}
            ${grid('Event / Project', tx.eventTag ? escapeHTML(tx.eventTag) : '')}
            ${grid('Recorded', formatDateTime(tx.date))}
            ${grid('Recorded by', escapeHTML(tx.createdByName || 'Unknown'))}
            ${grid('Notes', tx.notes ? escapeHTML(tx.notes) : '')}
            ${grid('Recurring item', tx.recurringId ? 'Yes' : '')}
          </div>

          ${!canEdit ? `
            <p class="txn-readonly-note text-muted">You're viewing as ${escapeHTML(store.user.currentRole)} — read-only. Officers and admins can edit or delete this entry.</p>
          ` : ''}
        </div>

        <div class="card">
          <h2>History</h2>
          ${audit.length === 0 ? `
            <div class="empty-state compact">
              <div class="empty-state-title">No history yet</div>
              <div class="empty-state-text">Changes to this entry will appear here as they happen.</div>
            </div>
          ` : `
            <div class="audit-trail">
              ${audit.map(a => `
                <div class="audit-entry">
                  <div class="audit-entry-icon">${AUDIT_ICONS[a.action] || AUDIT_ICONS.updated}</div>
                  <div class="audit-entry-body">
                    <div class="audit-entry-title">${a.action === 'created' ? 'Created' : a.action === 'deleted' ? 'Deleted' : 'Updated: '}${a.action === 'updated' ? escapeHTML(a.details) : ''}</div>
                    <div class="audit-entry-sub">By ${escapeHTML(a.userName || 'Unknown')}</div>
                  </div>
                  <div class="audit-entry-time">${formatDateTime(a.timestamp)}</div>
                </div>
              `).join('')}
            </div>
            <p class="audit-footnote">Audit trail shows who recorded each change and when — transparency built in.</p>
          `}
        </div>
      </div>
    `;
  },

  mount(root) {
    const tx = this._tx;
    if (!tx) return;

    root.querySelector('[data-action="edit"]')
      ?.addEventListener('click', () => openEditTransactionModal(tx));

    root.querySelector('[data-action="delete"]')
      ?.addEventListener('click', () => {
        confirmModal(
          'Delete transaction',
          `Delete this ${tx.type === 'in' ? 'income' : 'expense'} of ${formatPeso(tx.amount)} (${tx.category})? The audit trail keeps who did it.`,
          () => {
            deleteTransactionAndSync(tx);
            toast.success('Transaction deleted');
            navigate('/transactions');
          },
        );
      });
  },

  unmount() {},
};
