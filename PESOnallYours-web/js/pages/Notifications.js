/**
 * Notifications — reminder preferences (bill/due, budget alerts, weekly
 * summary) and the notification history list with All/Unread/Read filters
 * and mark-as-read actions.
 */
import { store } from '../store.js';
import { escapeHTML, formatDateTime } from '../lib/format.js';
import { toast } from '../components/Toast.js';

const PREFS = [
  { key: 'billReminders', label: 'Bill / due reminders', hint: 'Get pinged when recurring dues come up.' },
  { key: 'budgetAlerts', label: 'Budget alerts', hint: 'Warn when a budget is near its limit or over.' },
  { key: 'weeklySummary', label: 'Weekly summary', hint: 'A short recap of the group\'s week, every Sunday.' },
];

const TYPE_ICONS = {
  reminder: '⏰',
  budget_alert: '⚠️',
  system: 'ℹ️',
  challenge: '✅',
};

function prefsHtml() {
  const prefs = store.notificationPrefs;
  return PREFS.map(p => `
    <label class="list-row notif-pref-row remember-toggle" for="pref-${p.key}">
      <span class="notif-pref-text">
        <span class="notif-pref-label">${escapeHTML(p.label)}</span>
        <span class="notif-pref-hint text-muted">${escapeHTML(p.hint)}</span>
      </span>
      <span class="notif-pref-switch">
        <input type="checkbox" id="pref-${p.key}" data-pref="${p.key}" ${prefs[p.key] ? 'checked' : ''}>
        <span class="switch"></span>
      </span>
    </label>
  `).join('');
}

function notifRowHtml(n) {
  const icon = TYPE_ICONS[n.type] || 'ℹ️';
  return `
    <div class="list-row notif-row ${n.read ? '' : 'notif-unread'}" data-notif-id="${n.id}" tabindex="0" role="button" aria-label="Mark ${escapeHTML(n.title)} as read">
      <span class="notif-icon" aria-hidden="true">${icon}</span>
      <div class="notif-text">
        <div class="notif-title">${escapeHTML(n.title)}${n.read ? '' : '<span class="notif-dot" aria-label="Unread"></span>'}</div>
        <div class="notif-message text-muted">${escapeHTML(n.message)}</div>
      </div>
      <span class="notif-time text-subtle">${formatDateTime(n.timestamp)}</span>
    </div>
  `;
}

function historyHtml(filter) {
  const items = store.notifications.filter(n => {
    if (filter === 'unread') return !n.read;
    if (filter === 'read') return n.read;
    return true;
  });
  if (items.length === 0) {
    const text = filter === 'unread' ? 'Nothing unread — you\'re all caught up.'
      : filter === 'read' ? 'No read notifications yet.'
      : 'No notifications yet.';
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">All quiet</div>
        <div class="empty-state-text">${escapeHTML(text)}</div>
      </div>
    `;
  }
  return `<div class="list notif-list">${items.map(notifRowHtml).join('')}</div>`;
}

export const Notifications = {
  render() {
    this._filter = 'all';
    const unreadCount = store.notifications.filter(n => !n.read).length;
    return `
      <div class="page notifications-page">
        <div class="txn-title">
          <h1>Notifications</h1>
          ${unreadCount > 0 ? `<button class="btn btn-ghost btn-sm" data-action="mark-all">Mark all as read</button>` : ''}
        </div>
        <div class="card">
          <div class="dash-card-header">
            <div><h2>Reminders &amp; alerts</h2><div class="dash-card-sub text-muted">Choose what the app pings you about</div></div>
          </div>
          <div id="notif-prefs" class="list">${prefsHtml()}</div>
        </div>
        <div class="card">
          <div class="dash-card-header">
            <div><h2>History</h2><div class="dash-card-sub text-muted">Everything the app has told you</div></div>
          </div>
          <div class="txn-tabs" role="tablist" aria-label="Notification filters">
            <button class="txn-tab active" data-filter="all" role="tab" aria-selected="true">All</button>
            <button class="txn-tab" data-filter="unread" role="tab" aria-selected="false">Unread</button>
            <button class="txn-tab" data-filter="read" role="tab" aria-selected="false">Read</button>
          </div>
          <div id="notif-history">${historyHtml(this._filter)}</div>
        </div>
      </div>
    `;
  },

  mount(root) {
    root.querySelector('[data-action="mark-all"]')
      ?.addEventListener('click', () => {
        store.markAllNotificationsRead();
        toast.success('All notifications marked as read');
      });

    root.addEventListener('change', e => {
      const pref = e.target.dataset.pref;
      if (!pref) return;
      store.updateNotificationPrefs({ [pref]: e.target.checked });
    });

    root.addEventListener('click', e => {
      const tab = e.target.closest('[data-filter]');
      if (tab) {
        this._filter = tab.dataset.filter;
        root.querySelectorAll('.txn-tab').forEach(t => {
          const active = t.dataset.filter === this._filter;
          t.classList.toggle('active', active);
          t.setAttribute('aria-selected', String(active));
        });
        root.querySelector('#notif-history').innerHTML = historyHtml(this._filter);
        return;
      }
      const row = e.target.closest('[data-notif-id]');
      if (row) this._markRead(row.dataset.notifId);
    });
    // Keyboard activation for history rows (they are focusable buttons)
    root.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = e.target.closest('[data-notif-id]');
      if (row && e.target === row) { e.preventDefault(); this._markRead(row.dataset.notifId); }
    });

    this._unsubscribe = store.subscribe(() => {
      if (!document.body.contains(root)) return;
      root.querySelector('#notif-history').innerHTML = historyHtml(this._filter);
      const unreadCount = store.notifications.filter(n => !n.read).length;
      const title = root.querySelector('.txn-title');
      if (title) {
        const btn = title.querySelector('[data-action="mark-all"]');
        if (unreadCount === 0 && btn) btn.remove();
        else if (unreadCount > 0 && !btn) {
          btn.textContent = 'Mark all as read';
          btn.className = 'btn btn-ghost btn-sm';
          btn.dataset.action = 'mark-all';
          btn.addEventListener('click', () => { store.markAllNotificationsRead(); toast.success('All notifications marked as read'); });
          title.appendChild(btn);
        }
      }
    });
  },

  _markRead(id) {
    if (store.notifications.find(n => n.id === id)?.read) return;
    store.markNotificationRead(id);
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};
