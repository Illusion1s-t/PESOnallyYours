/** Group picker page — select or create a group */
import { store } from '../store.js';
import { navigate } from '../router.js';
import { escapeHTML, formatPeso } from '../lib/format.js';
import { toast } from '../components/Toast.js';
import { openModal } from '../components/Modal.js';

export const Groups = {
  render() {
    const groups = store.groups;
    const activeId = store.activeGroupId;

    return `
      <div class="group-picker-page">
        <header class="group-picker-header">
          <h1 class="group-picker-title">Choose a Group</h1>
          <p style="color: var(--color-fg-muted);">Select an existing group or create a new one</p>
        </header>
        <div class="group-picker-list" id="group-list">
          ${groups.map(group => `
            <button class="group-picker-item ${group.id === activeId ? 'active' : ''}" data-group-id="${escapeHTML(group.id)}">
              <span class="group-picker-item-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                  <circle cx="9" cy="7" r="4"/>
                </svg>
              </span>
              <div class="group-picker-item-info">
                <div class="group-picker-item-name">${escapeHTML(group.name)}</div>
                <div class="group-picker-item-meta">${formatPeso(group.reserveBalance || 0)} in reserve</div>
              </div>
              ${group.id === activeId ? '<svg class="group-picker-item-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-income)" stroke-width="2" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
            </button>
          `).join('')}
        </div>
        <div class="group-picker-create">
          <button class="btn btn-primary group-picker-create-btn" id="create-group-btn">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Create New Group
          </button>
        </div>
      </div>
    `;
  },

  mount(root) {
    // Group selection
    root.querySelectorAll('.group-picker-item').forEach(item => {
      item.addEventListener('click', () => {
        const groupId = item.dataset.groupId;
        store.setActiveGroup(groupId);
        toast.success(`Switched to ${item.querySelector('.group-picker-item-name').textContent}`);
        setTimeout(() => navigate('#/dashboard'), 300);
      });
    });

    // Create group button
    root.querySelector('#create-group-btn').addEventListener('click', () => {
      this.showCreateGroupModal();
    });
  },

  showCreateGroupModal() {
    openModal({
      title: 'Create New Group',
      content: `
        <form id="create-group-form">
          <div class="input-wrapper">
            <label class="input-label" for="group-name">Group Name</label>
            <input type="text" class="input" id="group-name" name="name" placeholder="e.g., Family Budget" required maxlength="50" autocomplete="off">
          </div>
          <div class="input-wrapper">
            <label class="input-label" for="group-desc">Description (optional)</label>
            <textarea class="input" id="group-desc" name="description" placeholder="What's this group for?" rows="3" maxlength="200"></textarea>
          </div>
        </form>
      `,
      actions: [
        { label: 'Cancel', className: 'btn-ghost' },
        { label: 'Create', className: 'btn-primary', primary: true, onClick: () => this.handleCreateGroup() },
      ],
    });
  },

  handleCreateGroup() {
    const form = document.getElementById('create-group-form');
    if (!form) return false;

    const name = form.name.value.trim();
    const description = form.description.value.trim();

    if (!name) {
      toast.error('Group name is required');
      return false; // Keep modal open
    }

    // Create group
    const newGroup = {
      id: `g${Date.now()}`,
      name,
      description,
      reserveBalance: 0,
      createdAt: new Date().toISOString(),
    };
    store.groups.push(newGroup);
    store.setActiveGroup(newGroup.id);
    store._notify();

    toast.success(`Created "${name}"`);
    return true; // Close modal
  },
};