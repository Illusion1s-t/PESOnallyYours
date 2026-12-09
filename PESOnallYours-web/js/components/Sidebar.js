/** Desktop sidebar: every route the current role may access. */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML } from '../lib/format.js';

const ICONS = {
  dashboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
  transactions: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
  budgets: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>`,
  goals: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
  recurring: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9c-2.52 0-4.93-1-6.74-2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9c2.52 0 4.93-1 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
  challenges: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`,
  badges: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/><path d="M8 12h8"/><path d="M12 8v8"/></svg>`,
  reports: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  members: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  notifications: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
};

/** Section → items. permission/roles gate visibility via can(). */
const SECTIONS = [
  { title: 'Money', items: [
    { path: '/dashboard', icon: 'dashboard', label: 'Dashboard' },
    { path: '/transactions', icon: 'transactions', label: 'Transactions' },
    { path: '/budgets', icon: 'budgets', label: 'Budgets' },
    { path: '/goals', icon: 'goals', label: 'Goals' },
    { path: '/recurring', icon: 'recurring', label: 'Recurring' },
  ]},
  { title: 'Growth', items: [
    { path: '/challenges', icon: 'challenges', label: 'Challenges' },
    { path: '/badges', icon: 'badges', label: 'Badges' },
  ]},
  { title: 'Admin', items: [
    { path: '/members', icon: 'members', label: 'Members', roles: ['Admin'] },
  ]},
  { title: 'App', items: [
    { path: '/reports', icon: 'reports', label: 'Reports' },
    { path: '/notifications', icon: 'notifications', label: 'Notifications' },
    { path: '/settings', icon: 'settings', label: 'Settings' },
  ]},
];

export const Sidebar = {
  render() {
    const role = store.user.currentRole;
    const current = location.hash.slice(1) || '/';

    const sections = SECTIONS
      .map(section => {
        const items = section.items.filter(item => {
          if (item.roles && !item.roles.includes(role)) return false;
          if (item.permission && !can(role, item.permission)) return false;
          return true;
        });
        if (items.length === 0) return '';
        return `
          <div class="sidebar-section">
            <span class="sidebar-section-title">${escapeHTML(section.title)}</span>
            ${items.map(item => {
              const active = current === item.path || current.startsWith(`${item.path}/`);
              return `
                <a href="#${item.path}" class="sidebar-link ${active ? 'active' : ''}">
                  <span class="sidebar-link-icon">${ICONS[item.icon]}</span>
                  ${escapeHTML(item.label)}
                </a>`;
            }).join('')}
          </div>`;
      })
      .filter(Boolean)
      .join('');

    return `<nav class="sidebar" role="navigation" aria-label="Main">${sections}</nav>`;
  },

  mount() {},
  unmount() {},
};