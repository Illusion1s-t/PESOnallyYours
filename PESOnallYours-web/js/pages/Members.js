/**
 * Members (Admin only) — group member list with role badges, saved/streak
 * stats, and an invite-by-email modal that adds a pending member.
 */
import { store } from '../store.js';
import { escapeHTML, formatPeso, formatDate } from '../lib/format.js';
import { openModal } from '../components/Modal.js';
import { toast } from '../components/Toast.js';

const ROLE_CHIP = {
  Admin: 'chip-badge',
  Officer: 'chip-income',
  Member: 'chip',
};

function roleBadge(role) {
  return `<span class="chip ${ROLE_CHIP[role] || 'chip'} role-badge">${escapeHTML(role)}</span>`;
}

function rowHtml(m) {
  const initial = (m.name || m.email || '?').trim().charAt(0).toUpperCase();
  const pending = m.status === 'pending';
  return `
    <div class="list-row member-row ${pending ? 'member-row-pending' : ''}">
      <div class="list-row-main">
        <div class="member-avatar" aria-hidden="true">${escapeHTML(initial)}</div>
        <div class="member-row-info">
          <div class="member-row-name">
            ${escapeHTML(m.name)} ${pending ? '<span class="chip chip-badge">Pending</span>' : ''}
          </div>
          <div class="member-row-sub text-muted">${escapeHTML(m.email)} · Joined ${formatDate(m.joinedAt)}</div>
        </div>
      </div>
      <div class="member-row-stats">
        ${pending ? '<span class="text-subtle">— awaiting reply</span>' : `
          <span class="member-stat text-income">+${formatPeso(m.totalSaved || 0)} saved</span>
          <span class="member-stat text-muted">🔥 ${m.streakCount || 0}</span>`}
      </div>
      ${roleBadge(m.role)}
    </div>
  `;
}

function listHtml() {
  // The mock member list is shared across groups; pending invites sort last.
  const members = [...store.members].sort(
    (a, b) => (a.status === 'pending' ? 1 : 0) - (b.status === 'pending' ? 1 : 0)
  );
  if (members.length === 0) {
    return `
      <div class="empty-state compact">
        <div class="empty-state-title">No members yet</div>
        <div class="empty-state-text">Invite someone by email to get started.</div>
      </div>
    `;
  }
  return `<div class="list member-list">${members.map(rowHtml).join('')}</div>`;
}

function openInviteModal() {
  openModal({
    title: 'Invite a member',
    content: `
      <form id="invite-form">
        <div class="input-wrapper">
          <label class="input-label" for="invite-email">Email address</label>
          <input type="email" class="input" id="invite-email" placeholder="name@example.com" required>
          <div class="input-error-text" id="invite-email-error" hidden></div>
        </div>
        <div class="input-wrapper">
          <label class="input-label" for="invite-role">Role</label>
          <select class="input select" id="invite-role">
            <option value="Member">Member</option>
            <option value="Officer">Officer</option>
          </select>
          <div class="input-hint">Only admins can invite admins.</div>
        </div>
      </form>
    `,
    actions: [
      { label: 'Cancel', className: 'btn-ghost' },
      { label: 'Send invite', className: 'btn-primary', primary: true, onClick: () => {
        const body = document.querySelector('.modal-body');
        const email = body.querySelector('#invite-email').value.trim();
        const role = body.querySelector('#invite-role').value;
        const errEl = body.querySelector('#invite-email-error');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errEl.textContent = 'Enter a valid email address.';
          errEl.hidden = false;
          body.querySelector('#invite-email').classList.add('input-error');
          body.querySelector('#invite-email').focus();
          return false; // stay open
        }
        store.inviteMember(email, role);
        toast.success(`Invite sent to ${email}`);
        return true; // close
      }},
    ],
  });
}

export const Members = {
  render() {
    return `
      <div class="page members-page">
        <div class="txn-title">
          <h1>Members</h1>
          <button class="btn btn-primary" data-action="invite">+ Invite member</button>
        </div>
        <div class="card">
          <div class="dash-card-header">
            <div><h2>Group members</h2><div class="dash-card-sub text-muted">Invite, review, and manage who's in the group</div></div>
          </div>
          <div id="member-list">${listHtml()}</div>
        </div>
      </div>
    `;
  },

  mount(root) {
    root.querySelector('[data-action="invite"]')
      ?.addEventListener('click', openInviteModal);
    this._unsubscribe = store.subscribe(() => {
      if (!document.body.contains(root)) return;
      root.querySelector('#member-list').innerHTML = listHtml();
    });
  },

  unmount() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  },
};
