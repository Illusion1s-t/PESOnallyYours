/** PESOnally Yours — entry point: layout + routes. */
import { store } from './store.js';
import { initTheme } from './lib/theme.js';
import { defineRoute, render } from './router.js';
import { Header } from './components/Header.js';
import { Sidebar } from './components/Sidebar.js';
import { BottomBar } from './components/BottomBar.js';
import { Onboarding } from './pages/Onboarding.js';
import { Login } from './pages/Login.js';
import { Register } from './pages/Register.js';
import { Groups } from './pages/Groups.js';
import { Menu } from './pages/Menu.js';
import { Dashboard } from './pages/Dashboard.js';
import { Transactions } from './pages/Transactions.js';
import { TransactionDetail } from './pages/TransactionDetail.js';
import { Budgets } from './pages/Budgets.js';
import { Goals } from './pages/Goals.js';
import { Recurring } from './pages/Recurring.js';
import { Challenges } from './pages/Challenges.js';
import { ChallengeDetail } from './pages/ChallengeDetail.js';
import { Badges } from './pages/Badges.js';
import { Reports } from './pages/Reports.js';
import { Members } from './pages/Members.js';
import { Notifications } from './pages/Notifications.js';
import { Settings } from './pages/Settings.js';

/** Persistent layout containers, mounted once and re-rendered on change. */
function mountLayout() {
  const header = document.getElementById('app-header');
  const sidebar = document.getElementById('app-sidebar');
  const bottomBar = document.getElementById('app-bottombar');

  header.innerHTML = Header.render();
  Header.mount(header);

  sidebar.innerHTML = Sidebar.render();
  Sidebar.mount(sidebar);

  bottomBar.innerHTML = BottomBar.render();
  BottomBar.mount(bottomBar);
}

/** Re-render layout when store (role, active group) or route changes. */
function refreshLayout() {
  document.getElementById('app-header').innerHTML = Header.render();
  Header.mount(document.getElementById('app-header'));

  const sidebar = document.getElementById('app-sidebar');
  sidebar.innerHTML = Sidebar.render();
  Sidebar.mount(sidebar);

  const bottomBar = document.getElementById('app-bottombar');
  bottomBar.innerHTML = BottomBar.render();
  BottomBar.mount(bottomBar);
}

// Full-screen pages (no chrome): onboarding, login, register
defineRoute('/onboarding', Onboarding);
defineRoute('/login', Login);
defineRoute('/register', Register);
// App pages
defineRoute('/groups', Groups);
defineRoute('/menu', Menu);
// Phase 3: dashboard + transactions; Phase 4: budgets, goals, recurring.
// Phase 5: challenges (list + detail) and badges.
defineRoute('/dashboard', Dashboard);
defineRoute('/transactions', Transactions);
defineRoute('/transactions/:id', TransactionDetail);
defineRoute('/budgets', Budgets);
defineRoute('/goals', Goals);
defineRoute('/recurring', Recurring);
defineRoute('/challenges', Challenges);
defineRoute('/challenges/:id', ChallengeDetail);
defineRoute('/badges', Badges);
defineRoute('/notifications', Notifications);
defineRoute('/settings', Settings);
defineRoute('/members', Members, { permission: 'view_members_page' });
// Publish gate for reports lives in-page: Members only see published months.
defineRoute('/reports', Reports);

// Default route: send returning users to the dashboard, first-timers to onboarding.
defineRoute('/', {
  render: () => '',
  mount: () => {
    location.hash = store.activeGroupId ? '#/dashboard' : '#/onboarding';
  },
});

/** Full-screen routes hide the persistent chrome (header/sidebar/bottombar). */
const FULLSCREEN_ROUTES = new Set(['/onboarding', '/login', '/register']);

function syncChromeVisibility() {
  const current = location.hash.slice(1) || '/';
  const fullscreen = FULLSCREEN_ROUTES.has(current);
  document.getElementById('app-header').classList.toggle('hidden', fullscreen);
  document.getElementById('app-sidebar').classList.toggle('hidden', fullscreen);
  document.getElementById('app-bottombar').classList.toggle('hidden', fullscreen);
  document.body.classList.toggle('fullscreen', fullscreen);
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  mountLayout();
  syncChromeVisibility();
  window.addEventListener('hashchange', syncChromeVisibility);
  store.subscribe(() => {
    refreshLayout();
    syncChromeVisibility();
  });
  render();
});