/**
 * Formatting helpers. Money is always ₱1,500.00 via formatPeso().
 * escapeHTML() must wrap every user-supplied string before it touches innerHTML.
 */

/** Formats an amount as ₱1,500.00 (negative amounts get a leading minus). */
export function formatPeso(amount) {
  const formatted = new Intl.NumberFormat('en-PH', {
    style: 'decimal',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));

  return `${amount < 0 ? '-' : ''}₱${formatted}`;
}

/** "Dec 6, 2026" from an ISO date/datetime string. */
export function formatDate(dateString) {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/** "Dec 6, 2026, 02:05 PM" from an ISO date/datetime string. */
export function formatDateTime(dateString) {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** Clamped percentage (0..100); 0 when total <= 0. */
export function calculatePercentage(current, total) {
  if (total <= 0) return 0;
  return Math.min(Math.round((current / total) * 100), 100);
}

/**
 * Escapes &, <, >, ", and ' so a string is safe to interpolate into HTML.
 * Accepts anything; non-strings become their String() form.
 */
export function escapeHTML(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
