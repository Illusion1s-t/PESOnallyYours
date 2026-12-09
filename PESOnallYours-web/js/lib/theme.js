/** Light / dark theme: the saved choice wins, otherwise the device setting. */

const KEY = 'pesonally-theme';
const META_COLORS = { dark: '#0b0f1a', light: '#eaf0f7' };

const hasDOM = typeof document !== 'undefined' && !!document.documentElement;

function readSaved() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/** @returns {'light'|'dark'} the theme currently on the page */
export function getTheme() {
  if (!hasDOM) return 'dark';
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function applyTheme(theme) {
  if (!hasDOM) return;
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[theme]);
}

/** Call once at startup (index.html already sets it early to avoid a flash). */
export function initTheme() {
  if (!hasDOM) return;
  applyTheme(readSaved() || systemTheme());
  // Follow the device setting live, but only until the user picks a theme themselves.
  try {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
      if (!readSaved()) applyTheme(systemTheme());
    });
  } catch { /* old browsers: no live follow */ }
}

/** Switch theme, remember it, and fade colors instead of snapping. */
export function setTheme(theme) {
  if (!hasDOM) return;
  const root = document.documentElement;
  root.classList.add('theme-switching');
  applyTheme(theme);
  try { localStorage.setItem(KEY, theme); } catch { /* private mode: still works this session */ }
  window.setTimeout(() => root.classList.remove('theme-switching'), 350);
}

export function toggleTheme() {
  const next = getTheme() === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
}

/** Read a CSS custom property (used by canvas charts, which can't use var()). */
export function cssVar(name) {
  if (!hasDOM) return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
