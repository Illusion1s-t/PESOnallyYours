/**
 * Role-based permissions. Roles are exactly 'Admin', 'Officer', 'Member'.
 * Always use can() instead of hand-rolled role checks in pages.
 *
 * @param {import('../types.js').UserRole} role
 * @param {import('../types.js').AppPermissionAction} action
 * @returns {boolean}
 */
export function can(role, action) {
  switch (action) {
    case 'add_group_transaction':
    case 'edit_group_transaction':
    case 'manage_budgets':
    case 'manage_goals':
    case 'manage_recurring':
    case 'manage_challenges':
    case 'publish_reports':
      return role === 'Admin' || role === 'Officer';

    case 'manage_members':
    case 'view_members_page':
      return role === 'Admin';

    case 'view_private_challenge_entries':
      // Members can always view their own private challenge entries
      return true;

    default:
      return false;
  }
}
