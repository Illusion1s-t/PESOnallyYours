/** Toast notification system */
import { escapeHTML } from '../lib/format.js';

let container = null;
let toastId = 0;

function ensureContainer() {
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', 'Notifications');
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  return container;
}

/**
 * Show a toast notification
 * @param {Object} options
 * @param {string} options.message - Message to display
 * @param {'success'|'error'|'info'} options.type - Toast type
 * @param {number} options.duration - Auto-dismiss duration in ms (0 = no auto-dismiss)
 * @param {Function} options.onClick - Optional click handler
 */
export function showToast({ message, type = 'info', duration = 4000, onClick }) {
  const el = ensureContainer();
  const id = `toast-${++toastId}`;

  const icons = {
    success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    error: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  };

  const colors = {
    success: 'var(--color-income)',
    error: 'var(--color-expense)',
    info: 'var(--color-badge)',
  };

  const toastHtml = `
    <div class="toast toast-${type}" id="${id}" role="alert" aria-live="assertive">
      <span class="toast-icon" style="color: ${colors[type]}">${icons[type]}</span>
      <span class="toast-message">${escapeHTML(message)}</span>
      <button class="toast-close" aria-label="Dismiss">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    </div>
  `;

  const wrapper = document.createElement('div');
  wrapper.innerHTML = toastHtml;
  const toast = wrapper.firstElementChild;
  el.appendChild(toast);

  // Click handler
  if (onClick) {
    toast.style.cursor = 'pointer';
    toast.addEventListener('click', (e) => {
      if (!e.target.closest('.toast-close')) onClick();
    });
  }

  // Close button
  toast.querySelector('.toast-close').addEventListener('click', (e) => {
    e.stopPropagation();
    removeToast(id);
  });

  // Auto dismiss
  if (duration > 0) {
    setTimeout(() => removeToast(id), duration);
  }

  return { id, close: () => removeToast(id) };
}

function removeToast(id) {
  const toast = container?.querySelector(`#${id}`);
  if (toast) {
    toast.style.animation = 'slideInRight 200ms ease reverse';
    setTimeout(() => toast.remove(), 200);
  }
}

/** Convenience methods */
export const toast = {
  success: (message, options) => showToast({ message, type: 'success', ...options }),
  error: (message, options) => showToast({ message, type: 'error', ...options }),
  info: (message, options) => showToast({ message, type: 'info', ...options }),
};