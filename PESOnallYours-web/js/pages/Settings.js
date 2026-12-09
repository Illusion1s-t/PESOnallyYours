/**
 * Settings — default entry type, week start day, currency, demo-data reset
 * (in-page confirm, never alert()), and the app version.
 */
import { store } from '../store.js';
import { escapeHTML } from '../lib/format.js';
import { confirmModal } from '../components/Modal.js';
import { toast } from '../components/Toast.js';

/** Kept in sync with package.json (no build step to fetch it at runtime). */
const APP_VERSION = '1.0.0';

function row(label, hint, control) {
  return `
    <div class="list-row settings-row">
      <div class="settings-row-text">
        <span class="settings-row-label">${escapeHTML(label)}</span>
        ${hint ? `<span class="settings-row-hint text-muted">${escapeHTML(hint)}</span>` : ''}
      </div>
      ${control}
    </div>
  `;
}

function settingsCards() {
  const s = store.settings;
  return `
    <div class="card">
      <div class="dash-card-header">
        <div><h2>Preferences</h2><div class="dash-card-sub text-muted">Defaults for everyday entry and review</div></div>
      </div>
      <div class="list">
        ${row('Default entry type', 'Preselected when you add a transaction.', `
          <select class="input select settings-select" id="setting-default-entry" aria-label="Default entry type">
            <option value="expense" ${s.defaultEntryType === 'expense' ? 'selected' : ''}>Expense</option>
            <option value="income" ${s.defaultEntryType === 'income' ? 'selected' : ''}>Income</option>
          </select>`)}
        ${row('Week start day', 'Affects the weekly bucket on the dashboard.', `
          <select class="input select settings-select" id="setting-week-start" aria-label="Week start day">
            <option value="Sunday" ${s.weekStartDay === 'Sunday' ? 'selected' : ''}>Sunday</option>
            <option value="Monday" ${s.weekStartDay === 'Monday' ? 'selected' : ''}>Monday</option>
          </select>`)}
        ${row('Currency', 'All amounts display in this currency.', `
          <select class="input select settings-select" id="setting-currency" aria-label="Currency">
            <option value="PHP" ${s.currency === 'PHP' ? 'selected' : ''}>PHP (₱)</option>
          </select>`)}
      </div>
    </div>
    <div class="card">
      <div class="dash-card-header">
        <div><h2>Demo data</h2><div class="dash-card-sub text-muted">Start the mock data over from scratch</div></div>
      </div>
      <div class="settings-danger-row">
        <div>
          <div class="settings-row-label">Reset demo data</div>
          <div class="settings-row-hint text-muted">Clears your local changes and restores the sample group.</div>
        </div>
        <button class="btn btn-danger" data-action="reset-demo">Reset demo data</button>
      </div>
    </div>
    <div class="card">
      <div class="dash-card-header">
        <div><h2>About</h2><div class="dash-card-sub text-muted">PESOnally Yours — group finance tracker</div></div>
      </div>
      <div class="settings-about text-muted">Version ${escapeHTML(APP_VERSION)}</div>
    </div>
  `;
}

export const Settings = {
  render() {
    return `
      <div class="page settings-page">
        <div class="txn-title"><h1>Settings</h1></div>
        <div id="settings-cards">${settingsCards()}</div>
      </div>
    `;
  },

  mount(root) {
    root.addEventListener('change', e => {
      const id = e.target.id;
      if (id === 'setting-default-entry') store.updateSettings({ defaultEntryType: e.target.value });
      if (id === 'setting-week-start') store.updateSettings({ weekStartDay: e.target.value });
      if (id === 'setting-currency') store.updateSettings({ currency: e.target.value });
      toast.success('Settings saved');
    });

    root.querySelector('[data-action="reset-demo"]')?.addEventListener('click', () => {
      confirmModal(
        'Reset demo data?',
        'This clears every local change and restores the sample group, members, and transactions. This cannot be undone.',
        () => {
          store.resetDemoData();
          toast.success('Demo data reset');
        }
      );
    });

    // Refresh only the select values, so a mid-edit selection isn't lost.
    this._unsubscribe = store.subscribe(() => {
      if (!document.body.contains(root)) return;
      const s = store.settings;
      root.querySelector('#setting-default-entry').value = s.defaultEntryType;
      root.querySelector('#setting-week-start').value = s.weekStartDay;
      root.querySelector('#setting-currency').value = s.currency;
    });
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};
