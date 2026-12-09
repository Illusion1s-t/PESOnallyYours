/**
 * Hash-based router with params, permission guards, and 404 handling.
 * Page modules export render(params) and optionally mount(root) / unmount().
 */

import { store } from './store.js';
import { can } from './lib/permissions.js';

const routes = new Map();
let currentPath = '';
let currentParams = {};
let currentComponent = null;
const listeners = [];

/** Parse location.hash into a matched route + params */
function parseHash() {
  const hash = location.hash.slice(1) || '/';
  const segments = hash.split('/').filter(Boolean);

  for (const [pattern, entry] of routes) {
    const patternSegments = pattern.split('/').filter(Boolean);
    if (patternSegments.length !== segments.length) continue;

    const params = {};
    let match = true;
    for (let i = 0; i < patternSegments.length; i++) {
      const pSeg = patternSegments[i];
      const sSeg = segments[i];
      if (pSeg.startsWith(':')) {
        params[pSeg.slice(1)] = decodeURIComponent(sSeg);
      } else if (pSeg !== sSeg) {
        match = false;
        break;
      }
    }
    if (match) return { entry, params };
  }
  return { entry: null, params: {} };
}

/** Does the current role satisfy this route's guard? */
function checkPermission(entry) {
  const role = store.user.currentRole;
  if (entry.permission && !can(role, entry.permission)) return false;
  if (entry.roles && !entry.roles.includes(role)) return false;
  return true;
}

/** Render the current hash */
export function render() {
  const root = document.getElementById('app');
  if (!root) return;

  const { entry, params } = parseHash();
  currentParams = params;

  if (entry) {
    // Permission guard
    if (!checkPermission(entry)) {
      root.innerHTML = notAllowedHtml();
      currentPath = location.hash.slice(1) || '/';
      listeners.forEach(l => l(currentPath, params));
      return;
    }

    // Unmount previous component
    if (currentComponent && typeof currentComponent.unmount === 'function') {
      currentComponent.unmount();
    }

    currentComponent = entry.component;
    root.innerHTML = entry.component.render(params) || '';
    if (typeof entry.component.mount === 'function') {
      entry.component.mount(root);
    }
  } else {
    currentComponent = null;
    root.innerHTML = notFoundHtml();
  }

  currentPath = location.hash.slice(1) || '/';
  listeners.forEach(l => l(currentPath, params));
}

/** Navigate; accepts paths with or without leading # */
export function navigate(path) {
  const clean = path.startsWith('#') ? path : `#${path}`;
  if (location.hash === clean) {
    render(); // same hash — force re-render
  } else {
    location.hash = clean;
  }
}

/** Get current route path (without #) */
export function getRoute() { return currentPath; }

/** Get current route params */
export function getParams() { return { ...currentParams }; }

/** Subscribe to route changes: fn(path, params) */
export function subscribe(fn) {
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i !== -1) listeners.splice(i, 1);
  };
}

/**
 * Define a route.
 * @param {string} path - e.g. '/transactions' or '/transactions/:id'
 * @param {object} component - { render(params), mount?(root), unmount?() }
 * @param {object} [options] - { permission?: AppPermissionAction, roles?: UserRole[] }
 */
export function defineRoute(path, component, options = {}) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  routes.set(normalized, { component, permission: options.permission, roles: options.roles });
}

function notAllowedHtml() {
  return `
    <div class="not-allowed-page">
      <svg class="not-allowed-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <circle cx="12" cy="12" r="10"/>
        <line x1="15" y1="9" x2="9" y2="15"/>
        <line x1="9" y1="9" x2="15" y2="15"/>
      </svg>
      <h1 class="not-allowed-title">Not allowed for your role</h1>
      <p class="not-allowed-text">You're viewing as <strong>${store.user.currentRole}</strong>. Try switching roles in the header, or head back to your dashboard.</p>
      <button class="btn btn-primary" data-action="dashboard">Go to Dashboard</button>
    </div>
  `;
}

function notFoundHtml() {
  return `
    <div class="not-found-page">
      <div class="not-found-code">404</div>
      <h1 class="not-found-title">Page not found</h1>
      <p class="not-found-text">The page you're looking for doesn't exist or has been moved.</p>
      <button class="btn btn-primary" data-action="dashboard">Back to Dashboard</button>
    </div>
  `;
}

// Hash changes drive re-renders; app.js performs the initial render once
// the persistent layout is mounted.
window.addEventListener('hashchange', () => {
  render();
});
// Friendly "go to dashboard" buttons on guard/404 screens
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action="dashboard"]');
  if (btn) navigate('/dashboard');
});