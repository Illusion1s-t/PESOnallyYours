/** Persistent header with brand, group name, and role switcher. */
import { store } from '../store.js';
import { render } from '../router.js';
import { escapeHTML } from '../lib/format.js';
import { getTheme, toggleTheme } from '../lib/theme.js';

const GROUP_ICON = `<svg class="header-group-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
  <circle cx="9" cy="7" r="4"/>
  <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
  <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
</svg>`;

const SUN_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="4"/>
  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
</svg>`;

const MOON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
</svg>`;

const BRAND_ICON = `<svg class="header-brand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
  <path d="M12 2L2 7l10 5 10-5-10-5z"/>
  <path d="M2 17l10 5 10-5"/>
  <path d="M2 12l10 5 10-5"/>
</svg>`;

export const Header = {
  render() {
    const group = store.groups.find(g => g.id === store.activeGroupId);
    const groupName = group ? escapeHTML(group.name) : 'No group';
    const role = store.user.currentRole;
    const theme = getTheme();

    const roleBtns = ['Admin', 'Officer', 'Member'].map(r => `
      <button class="role-btn ${r === role ? 'active' : ''}" data-role="${r}" aria-pressed="${r === role}">${r}</button>
    `).join('');

    return `
      <header class="header" role="banner">
        <div class="header-left">
          <a href="#/dashboard" class="header-brand" aria-label="PESOnally Yours dashboard">
            ${BRAND_ICON}
            <span>PESOnally Yours</span>
          </a>
          <button class="header-group" data-action="groups" aria-label="Group: ${groupName}">
            ${GROUP_ICON}
            <span>${groupName}</span>
          </button>
        </div>
        <div class="header-right">
          <button type="button" class="theme-toggle" data-action="theme" aria-label="${theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}" title="${theme === 'dark' ? 'Light mode' : 'Dark mode'}">
            ${theme === 'dark' ? SUN_ICON : MOON_ICON}
          </button>
          <div class="role-switcher" role="group" aria-label="Switch role">
            ${roleBtns}
          </div>
        </div>
      </header>
    `;
  },

  mount(root) {
    root.querySelectorAll('.role-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const newRole = btn.dataset.role;
        if (newRole !== store.user.currentRole) {
          store.setRole(newRole);
          render(); // re-run route guard with new role
        }
      });
    });
    root.querySelector('[data-action="theme"]')?.addEventListener('click', () => {
      toggleTheme();
      root.innerHTML = Header.render(); // swap the sun/moon icon
      Header.mount(root);
      render(); // charts read their colors from the theme, so redraw the page
    });
    root.querySelector('[data-action="groups"]')?.addEventListener('click', () => {
      location.hash = '#/groups';
    });
  },

  unmount() {},
};