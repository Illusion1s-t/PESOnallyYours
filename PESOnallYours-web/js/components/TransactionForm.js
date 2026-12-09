/**
 * Add / Edit transaction form. Shared by the FAB "Add" modal and the
 * transaction-detail "Edit" modal. Saving routes through the store so
 * balances, charts, budgets, and the audit trail update in one pass.
 */
import { store } from '../store.js';
import { can } from '../lib/permissions.js';
import { escapeHTML, formatPeso } from '../lib/format.js';
import { adjustBudgetForExpense, todayString } from '../lib/calculations.js';
import { openModal, alertModal } from './Modal.js';
import { toast } from './Toast.js';
import { parseTransaction } from '../lib/ai.js';
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from '../lib/aiShared.js';

export { INCOME_CATEGORIES, EXPENSE_CATEGORIES };

const FREQUENCIES = ['weekly', 'monthly', 'yearly'];

/** Members see this instead of the form for add/edit. */
export function assertCanEditGroupTransactions() {
  if (can(store.user.currentRole, 'edit_group_transaction')) return;
  alertModal('Read-only view', `Members can view group transactions, but only officers and admins can add or edit them. Switch your role in the header to make changes.`);
}

function chipRows(cats, selected) {
  return cats.map(c => `
    <button type="button" class="txn-chip ${selected === c ? 'active' : ''}" data-category="${escapeHTML(c)}" role="option" aria-selected="${selected === c}">
      ${escapeHTML(c)}
    </button>
  `).join('');
}

function defaultTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function toDateInput(frequency) {
  const d = new Date();
  d.setDate(d.getDate() + (frequency === 'weekly' ? 7 : frequency === 'monthly' ? 30 : 365));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Form body. `initial` pre-fills for edit mode.
 * @param {object=} initial { type, amount, category, eventTag, notes, date, frequency }
 */
export function txnFormContent(initial = {}) {
  const type = initial.type || 'out';
  const cats = type === 'in' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const date = initial.date ? initial.date.slice(0, 10) : todayString();
  const time = initial.date && initial.date.length > 10 ? initial.date.slice(11, 16) : defaultTime();
  const repeat = !!initial.repeat;

  return `
    <form id="txn-form" class="txn-form">
      <div class="txn-type-toggle" role="group" aria-label="Money direction">
        <button type="button" class="txn-type-btn in ${type === 'in' ? 'active' : ''}" data-type="in">Money In</button>
        <button type="button" class="txn-type-btn out ${type === 'out' ? 'active' : ''}" data-type="out">Money Out</button>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="txn-amount">Amount (₱)</label>
        <input type="number" class="input" id="txn-amount" name="amount" min="0.01" step="0.01" inputmode="decimal" placeholder="0.00" value="${initial.amount ?? ''}">
        <div class="input-error-text" id="txn-amount-error" hidden></div>
      </div>

      <div class="input-wrapper">
        <span class="input-label">Category</span>
        <div class="txn-chips" id="txn-chips" role="listbox" aria-label="Category">${chipRows(cats, initial.category)}</div>
        <div class="input-error-text" id="txn-category-error" hidden></div>
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="txn-event">Event / Project <span class="input-hint">(optional)</span></label>
        <input type="text" class="input" id="txn-event" name="eventTag" placeholder="e.g., Orientation" maxlength="40" value="${escapeHTML(initial.eventTag || '')}">
      </div>

      <div class="input-wrapper">
        <label class="input-label" for="txn-notes">Notes <span class="input-hint">(optional)</span></label>
        <textarea class="input" id="txn-notes" name="notes" rows="2" placeholder="Optional details" maxlength="200">${escapeHTML(initial.notes || '')}</textarea>
      </div>

      <div class="txn-datetime-row">
        <div class="input-wrapper">
          <label class="input-label" for="txn-date">Date</label>
          <input type="date" class="input" id="txn-date" name="date" value="${escapeHTML(date)}">
        </div>
        <div class="input-wrapper">
          <label class="input-label" for="txn-time">Time</label>
          <input type="time" class="input" id="txn-time" name="time" value="${escapeHTML(time)}">
        </div>
      </div>

      <div class="txn-repeat-row">
        <label for="txn-repeat" class="txn-repeat-label"><input type="checkbox" id="txn-repeat" ${repeat ? 'checked' : ''}> Repeat automatically</label>
        <div class="select-wrapper">
          <select class="select txn-frequency" id="txn-frequency" ${repeat ? '' : 'disabled'}>
            ${FREQUENCIES.map(f => `<option value="${f}" ${(initial.frequency || 'monthly') === f ? 'selected' : ''}>${f[0].toUpperCase() + f.slice(1)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="receipt-placeholder" aria-disabled="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-8.49 8.49a5 5 0 0 1-7.07 0l-1.41-1.41a5 5 0 0 1 0-7.07l8.49-8.49"/><path d="M14 2v6h6"/></svg>
        Attach receipt — placeholder, no upload in this build
      </div>

      <!-- AI Smart Entry: fills the fields above; nothing saves until the user presses Save -->
      <div id="smart-entry-slot" class="smart-entry-slot">
        <label class="smart-entry-label" for="smart-entry-input">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7z"/></svg>
          Smart Entry <span class="input-hint">type or say it, e.g. "paid 350 for tarpaulin for foundation week yesterday"</span>
        </label>
        <div class="smart-entry-row">
          <input type="text" id="smart-entry-input" class="input" placeholder="Type or tap the mic..." maxlength="300" autocomplete="off" aria-label="Smart entry input">
          <button type="button" id="smart-entry-mic" class="btn btn-ghost btn-icon smart-entry-mic" aria-label="Speak your entry" aria-pressed="false" hidden>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="22"/></svg>
          </button>
          <button type="button" id="smart-entry-btn" class="btn btn-primary" disabled>Fill form</button>
        </div>
        <p class="smart-entry-hint" id="smart-entry-hint" aria-live="polite">AI fills the form for you. Check it, then press Save.</p>
      </div>
    </form>
  `;
}

/** Bind type toggle, chip selection, and the repeat checkbox. */
export function mountTxnForm(body, initial = {}) {
  let type = initial.type || 'out';
  let category = initial.category;
  const chipsEl = body.querySelector('#txn-chips');

  const syncChips = () => {
    category = undefined; // a new direction means fresh categories
    chipsEl.innerHTML = chipRows(type === 'in' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES, category);
    body.querySelector('#txn-category-error').hidden = true;
  };

  body.querySelectorAll('.txn-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      type = btn.dataset.type;
      body.querySelectorAll('.txn-type-btn').forEach(b => b.classList.toggle('active', b === btn));
      syncChips();
    });
  });

  chipsEl.addEventListener('click', e => {
    const chip = e.target.closest('[data-category]');
    if (!chip) return;
    category = chip.dataset.category;
    chipsEl.querySelectorAll('.txn-chip').forEach(c => {
      const active = c === chip;
      c.classList.toggle('active', active);
      c.setAttribute('aria-selected', String(active));
    });
    body.querySelector('#txn-category-error').hidden = true;
  });

  body.querySelector('#txn-repeat').addEventListener('change', e => {
    body.querySelector('#txn-frequency').disabled = !e.target.checked;
  });

  mountSmartEntry(body);
}

/** Smart Entry: type or speak -> AI parse -> pre-fill the form for review. */
function mountSmartEntry(body) {
  const input = body.querySelector('#smart-entry-input');
  const btn = body.querySelector('#smart-entry-btn');
  const mic = body.querySelector('#smart-entry-mic');
  const hint = body.querySelector('#smart-entry-hint');
  if (!input || !btn) return;

  let busy = false;
  const idleHint = hint.textContent;

  const run = async () => {
    const text = input.value.trim();
    if (!text || busy) return;
    busy = true;
    btn.disabled = true;
    btn.textContent = 'Reading…';
    hint.textContent = 'Reading your entry…';
    try {
      const parsed = await parseTransaction(text);
      applyParsedToForm(body, parsed);
      const missing = !parsed.amount ? ' No amount found, so please enter it.' : '';
      hint.textContent = (parsed.source === 'ai' ? 'Filled by AI. Review, then press Save.' : 'Filled offline. Review, then press Save.') + missing;
      toast.success(parsed.source === 'ai' ? 'Filled in. Review and save.' : 'Parsed (offline). Review and save.');
    } catch (e) {
      console.warn('[SmartEntry] failed:', e);
      hint.textContent = idleHint;
    } finally {
      busy = false;
      btn.textContent = 'Fill form';
      btn.disabled = !input.value.trim();
    }
  };

  input.addEventListener('input', () => { btn.disabled = busy || !input.value.trim(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); run(); } // Enter parses, it must not submit the modal
  });
  btn.addEventListener('click', run);

  // Voice input (Web Speech API). Hidden where the browser lacks it (e.g. Firefox).
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (mic && SR) {
    mic.hidden = false;
    let rec = null;
    const stop = () => {
      mic.classList.remove('listening');
      mic.setAttribute('aria-pressed', 'false');
      if (!busy) hint.textContent = idleHint;
    };
    mic.addEventListener('click', () => {
      if (rec) { rec.stop(); return; }
      rec = new SR();
      rec.lang = 'en-PH';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => {
        mic.classList.add('listening');
        mic.setAttribute('aria-pressed', 'true');
        hint.textContent = 'Listening… say it like "paid 350 for tarpaulin yesterday".';
      };
      rec.onresult = e => {
        input.value = e.results[0][0].transcript;
        btn.disabled = !input.value.trim();
        run();
      };
      rec.onerror = ev => {
        console.warn('[SmartEntry] mic error:', ev.error);
        if (ev.error === 'not-allowed') hint.textContent = 'Mic is blocked. Allow it in the browser, or just type.';
      };
      rec.onend = () => { rec = null; stop(); };
      try { rec.start(); } catch { rec = null; stop(); }
    });
  }
}

/** Pre-fill the form from a parsed result. Never saves. */
export function applyParsedToForm(body, parsed) {
  if (!parsed) return;
  const wanted = parsed.type === 'income' ? 'in' : 'out';
  const typeBtn = body.querySelector(`.txn-type-btn[data-type="${wanted}"]`);
  if (typeBtn) typeBtn.click(); // handlers are synchronous: chips are rebuilt before the next line

  const amountEl = body.querySelector('#txn-amount');
  if (amountEl && parsed.amount > 0) amountEl.value = parsed.amount;

  const allowed = wanted === 'in' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (allowed.includes(parsed.category)) {
    // Compare in JS instead of building a selector from model output.
    const chip = [...body.querySelectorAll('#txn-chips .txn-chip')].find(c => c.dataset.category === parsed.category);
    chip?.click();
  }

  const eventEl = body.querySelector('#txn-event');
  if (eventEl && parsed.eventTag) eventEl.value = parsed.eventTag.slice(0, 40);
  const notesEl = body.querySelector('#txn-notes');
  if (notesEl && parsed.notes) notesEl.value = parsed.notes.slice(0, 200);
  const dateEl = body.querySelector('#txn-date');
  if (dateEl && parsed.date) dateEl.value = parsed.date.slice(0, 10);

  body.querySelector('#txn-amount-error')?.setAttribute('hidden', '');
  amountEl?.classList.remove('input-error');
}

/**
 * Read + validate the form. Returns { type, amount, category, eventTag, notes,
 * date, repeat, frequency } or false (errors shown inline).
 */
export function collectTxnForm(body) {
  const activeBtn = body.querySelector('.txn-type-btn.active');
  const type = activeBtn ? activeBtn.dataset.type : 'out';
  const amount = parseFloat(body.querySelector('#txn-amount').value);
  const category = body.querySelector('#txn-chips .txn-chip.active')?.dataset.category;
  const eventTag = body.querySelector('#txn-event').value.trim();
  const notes = body.querySelector('#txn-notes').value.trim();
  const date = body.querySelector('#txn-date').value;
  const time = body.querySelector('#txn-time').value;
  const repeat = body.querySelector('#txn-repeat').checked;
  const frequency = body.querySelector('#txn-frequency').value;

  let ok = true;
  const showAmountErr = msg => {
    body.querySelector('#txn-amount').classList.add('input-error');
    const el = body.querySelector('#txn-amount-error');
    el.textContent = msg; el.hidden = false;
  };
  const showCategoryErr = msg => {
    const el = body.querySelector('#txn-category-error');
    el.textContent = msg; el.hidden = false;
  };

  if (!Number.isFinite(amount) || amount <= 0) { showAmountErr('Enter an amount greater than 0.'); ok = false; }
  if (!category) { showCategoryErr('Pick a category.'); ok = false; }
  if (!date) { showAmountErr('Pick a date.'); ok = false; }
  if (ok) body.querySelector('#txn-amount').classList.remove('input-error');

  if (!ok) return false;
  return { type, amount, category, eventTag, notes, date: time ? `${date}T${time}` : date, repeat, frequency };
}

/**
 * Keep budgets in step with expense amounts: subtract the old expense
 * (from the old event tag) and add the new one. No-op when nothing moves.
 */
function applyExpenseDelta(eventTag, groupId, delta) {
  if (!delta || !eventTag) return;
  for (const u of adjustBudgetForExpense(store.budgets, { groupId, eventTag, amount: delta })) {
    store.updateBudget(u.id, u);
  }
}

/**
 * Open the Add-Transaction modal. Members (no add permission) get a
 * message instead of the form.
 */
export function openAddTransactionModal() {
  if (!can(store.user.currentRole, 'add_group_transaction')) {
    assertCanEditGroupTransactions();
    return;
  }
  const handle = openModal({
    title: 'Add Transaction',
    content: txnFormContent(),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Save', className: 'btn-primary', primary: true, onClick: () => saveNew() },
    ],
  });
  mountTxnForm(document.querySelector('.modal-body'));
  return handle;
}

function saveNew() {
  const body = document.querySelector('.modal-body');
  const data = collectTxnForm(body);
  if (data === false) return false; // stay open with inline errors

  let recurringId;
  if (data.repeat) {
    const r = store.addRecurring({
      groupId: store.activeGroupId,
      title: data.eventTag || data.category,
      amount: data.amount,
      category: data.category,
      frequency: data.frequency,
      nextDueDate: toDateInput(data.frequency),
      isReminderEnabled: true,
      isExpense: data.type === 'out',
    });
    recurringId = r.id;
  }

  const tx = {
    groupId: store.activeGroupId,
    type: data.type,
    amount: data.amount,
    category: data.category,
    eventTag: data.eventTag || undefined,
    notes: data.notes || undefined,
    date: data.date,
    recurringId,
    createdByUserId: store.user.id,
    createdByName: store.user.name,
  };
  const saved = store.addTransaction(tx);
  applyExpenseDelta(saved.eventTag, saved.groupId, data.type === 'out' ? data.amount : 0);

  toast.success(`${data.type === 'in' ? 'Income' : 'Expense'} saved: ${formatPeso(data.amount)}`);
  return true;
}

/**
 * Open the Edit modal for an existing transaction. Returns the modal
 * handle; undefined when the caller lacks permission (message shown).
 */
export function openEditTransactionModal(tx) {
  if (!can(store.user.currentRole, 'edit_group_transaction')) {
    assertCanEditGroupTransactions();
    return;
  }
  const recurring = store.recurringItems.find(r => r.id === tx.recurringId);
  const handle = openModal({
    title: 'Edit Transaction',
    content: txnFormContent({
      type: tx.type,
      amount: tx.amount,
      category: tx.category,
      eventTag: tx.eventTag,
      notes: tx.notes,
      date: tx.date,
      repeat: !!recurring,
      frequency: recurring?.frequency || 'monthly',
    }),
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Save changes', className: 'btn-primary', primary: true, onClick: () => saveEdit(tx) },
    ],
  });
  mountTxnForm(document.querySelector('.modal-body'), {
    type: tx.type, category: tx.category, date: tx.date,
    frequency: recurring?.frequency || 'monthly',
  });
  return handle;
}

function saveEdit(oldTx) {
  const body = document.querySelector('.modal-body');
  const data = collectTxnForm(body);
  if (data === false) return false;

  const patch = {
    type: data.type,
    amount: data.amount,
    category: data.category,
    eventTag: data.eventTag || undefined,
    notes: data.notes || undefined,
    date: data.date,
  };

  // Keep the recurring item in sync: create it when the box is ticked,
  // update its schedule when one already exists, delete it when unticked.
  const existing = store.recurringItems.find(r => r.id === oldTx.recurringId);
  if (data.repeat && existing) {
    store.updateRecurring(existing.id, { frequency: data.frequency, nextDueDate: toDateInput(data.frequency) });
  } else if (data.repeat) {
    const r = store.addRecurring({
      groupId: oldTx.groupId,
      title: data.eventTag || data.category,
      amount: data.amount,
      category: data.category,
      frequency: data.frequency,
      nextDueDate: toDateInput(data.frequency),
      isReminderEnabled: true,
      isExpense: data.type === 'out',
    });
    patch.recurringId = r.id;
  } else if (existing) {
    store.deleteRecurring(existing.id);
    patch.recurringId = undefined;
  }

  store.updateTransaction(oldTx.id, patch);

  // Rebalance budgets: undo the old expense, apply the new one.
  const oldOut = oldTx.type === 'out' ? oldTx.amount : 0;
  if (oldOut) applyExpenseDelta(oldTx.eventTag, oldTx.groupId, -oldOut);
  if (data.type === 'out') applyExpenseDelta(data.eventTag, oldTx.groupId, data.amount);

  toast.success(`${data.type === 'in' ? 'Income' : 'Expense'} updated: ${formatPeso(data.amount)}`);
  return true;
}

/** Delete a transaction and hand its expense back to its budget. */
export function deleteTransactionAndSync(tx) {
  store.deleteTransaction(tx.id);
  if (tx.type === 'out') applyExpenseDelta(tx.eventTag, tx.groupId, -tx.amount);
}
