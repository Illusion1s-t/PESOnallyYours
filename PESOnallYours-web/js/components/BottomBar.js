/** Mobile bottom bar: Home, Transactions, [+] FAB, Challenges, Menu. */
import { openAddTransactionModal } from './TransactionForm.js';

const ICONS = {
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  transactions: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
  challenges: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
};

/** FAB opens the Add Transaction modal (officers/admins) or a read-only note (members). */

export const BottomBar = {
  render() {
    const current = location.hash.slice(1) || '/';
    const item = (path, icon, label) => {
      const active = current === path || current.startsWith(`${path}/`);
      return `
        <a href="#${path}" class="bottom-bar-item ${active ? 'active' : ''}">
          <span class="bottom-bar-item-icon">${ICONS[icon]}</span>
          <span>${label}</span>
        </a>`;
    };

    return `
      <nav class="bottom-bar" role="navigation" aria-label="Mobile">
        ${item('/dashboard', 'home', 'Home')}
        ${item('/transactions', 'transactions', 'Transactions')}
        <button class="bottom-bar-fab" data-action="fab" aria-label="Quick add">${ICONS.plus}</button>
        ${item('/challenges', 'challenges', 'Challenges')}
        ${item('/menu', 'menu', 'Menu')}
      </nav>
    `;
  },

  mount(root) {
    root.querySelector('[data-action="fab"]')?.addEventListener('click', openAddTransactionModal);
  },

  unmount() {},
};