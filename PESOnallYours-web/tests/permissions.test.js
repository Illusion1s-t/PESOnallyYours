import test from 'node:test';
import assert from 'node:assert';
import { can } from '../js/lib/permissions.js';

test('permissions check roles', () => {
  assert.strictEqual(can('Admin', 'manage_members'), true);
  assert.strictEqual(can('Member', 'manage_members'), false);
  assert.strictEqual(can('Officer', 'add_group_transaction'), true);
});
