/** Reusable modal component */
import { escapeHTML } from '../lib/format.js';

let currentModal = null;

/**
 * Open a modal
 * @param {Object} options
 * @param {string} options.title - Modal title
 * @param {string} options.content - HTML content for modal body
 * @param {Array} options.actions - Array of { label, className, onClick, primary }
 * @param {Function} options.onClose - Called when modal closes
 */
export function openModal({ title, content, actions = [], onClose }) {
  closeModal(); // Close any existing modal

  const modalHtml = `
    <div class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal">
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">${escapeHTML(title)}</h2>
          <button class="modal-close" aria-label="Close modal">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">${content}</div>
        ${actions.length > 0 ? `
          <div class="modal-footer">
            ${actions.map((action, i) => `
              <button class="btn ${action.className || 'btn-ghost'} ${action.primary ? 'btn-primary' : ''}" data-action="${i}">
                ${escapeHTML(action.label)}
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    </div>
  `;

  const container = document.createElement('div');
  container.innerHTML = modalHtml;
  const overlay = container.firstElementChild;
  document.body.appendChild(overlay);

  // Focus trap
  const focusableElements = overlay.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  const firstFocusable = focusableElements[0];
  const lastFocusable = focusableElements[focusableElements.length - 1];
  firstFocusable?.focus();

  function handleKeydown(e) {
    if (e.key === 'Escape') {
      closeModal();
    } else if (e.key === 'Tab') {
      if (e.shiftKey && document.activeElement === firstFocusable) {
        e.preventDefault();
        lastFocusable?.focus();
      } else if (!e.shiftKey && document.activeElement === lastFocusable) {
        e.preventDefault();
        firstFocusable?.focus();
      }
    }
  }

  overlay.addEventListener('keydown', handleKeydown);
  overlay.querySelector('.modal-close').addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  if (actions.length > 0) {
    overlay.querySelector('.modal-footer').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (btn) {
        const index = parseInt(btn.dataset.action, 10);
        const action = actions[index];
        if (action.onClick) {
          const result = action.onClick();
          if (result !== false) closeModal(); // Don't close if handler returns false
        } else {
          closeModal();
        }
      }
    });
  }

  currentModal = { overlay, onClose, handleKeydown };

  return { close: closeModal };
}

/** Close the current modal */
export function closeModal() {
  if (currentModal) {
    currentModal.overlay.removeEventListener('keydown', currentModal.handleKeydown);
    currentModal.overlay.remove();
    if (currentModal.onClose) currentModal.onClose();
    currentModal = null;
  }
}

/** Alert modal shorthand */
export function alertModal(title, message, onClose) {
  return openModal({
    title,
    content: `<p style="color: var(--color-fg-muted);">${escapeHTML(message)}</p>`,
    actions: [{ label: 'OK', className: 'btn-primary', primary: true }],
    onClose,
  });
}

/** Confirm modal shorthand */
export function confirmModal(title, message, onConfirm, onCancel) {
  return openModal({
    title,
    content: `<p style="color: var(--color-fg-muted);">${escapeHTML(message)}</p>`,
    actions: [
      { label: 'Cancel', className: 'btn-ghost', onClick: onCancel },
      { label: 'Confirm', className: 'btn-danger', primary: true, onClick: onConfirm },
    ],
  });
}