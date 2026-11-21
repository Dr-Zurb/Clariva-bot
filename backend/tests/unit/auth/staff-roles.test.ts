import { describe, expect, it } from '@jest/globals';
import { assertStaffRoleAssignable, isEditorRole, isStaffRole } from '../../../src/auth/staff-roles';
import { ForbiddenError } from '../../../src/utils/errors';

describe('isStaffRole', () => {
  it('accepts receptionist', () => {
    expect(isStaffRole('receptionist')).toBe(true);
  });

  it('rejects doctor, admin, editor, and missing claims', () => {
    expect(isStaffRole(undefined)).toBe(false);
    expect(isStaffRole('admin')).toBe(false);
    expect(isStaffRole('authenticated')).toBe(false);
    expect(isStaffRole('doctor')).toBe(false);
    expect(isStaffRole('editor')).toBe(false);
  });
});

describe('isEditorRole', () => {
  it('accepts only the editor hint', () => {
    expect(isEditorRole('editor')).toBe(true);
    expect(isEditorRole('receptionist')).toBe(false);
    expect(isEditorRole('assistant')).toBe(false);
    expect(isEditorRole('admin')).toBe(false);
    expect(isEditorRole(undefined)).toBe(false);
  });
});

describe('assertStaffRoleAssignable', () => {
  it('refuses an admin account', () => {
    expect(() => assertStaffRoleAssignable('admin')).toThrow(ForbiddenError);
  });

  it('allows empty or receptionist', () => {
    expect(() => assertStaffRoleAssignable(undefined)).not.toThrow();
    expect(() => assertStaffRoleAssignable('receptionist')).not.toThrow();
  });
});
