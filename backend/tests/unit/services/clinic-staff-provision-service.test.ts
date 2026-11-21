import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { User } from '@supabase/supabase-js';

const createUser = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const listUsers = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const updateUserById = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const upsertClinicStaffLink = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const upsertEditorStaffLink = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const setClinicStaffStatus = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const findStaffLink = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const findActiveStaffForDoctor = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const listActiveStaffForDoctor = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(() => ({
    auth: { admin: { createUser, listUsers, updateUserById } },
  })),
}));

jest.mock('../../../src/services/clinic-staff-service', () => ({
  upsertClinicStaffLink: (...args: unknown[]) => upsertClinicStaffLink(...args),
  upsertEditorStaffLink: (...args: unknown[]) => upsertEditorStaffLink(...args),
  setClinicStaffStatus: (...args: unknown[]) => setClinicStaffStatus(...args),
  findStaffLink: (...args: unknown[]) => findStaffLink(...args),
  findActiveStaffForDoctor: (...args: unknown[]) => findActiveStaffForDoctor(...args),
  listActiveStaffForDoctor: (...args: unknown[]) => listActiveStaffForDoctor(...args),
}));

import { provisionClinicStaff, provisionEditor } from '../../../src/services/clinic-staff-provision-service';
import { ConflictError, ForbiddenError, ValidationError } from '../../../src/utils/errors';

const DOCTOR_ID = '00000000-0000-0000-0000-0000000000aa';
const STAFF_ID = '00000000-0000-0000-0000-0000000000cc';
const OTHER_STAFF = '00000000-0000-0000-0000-0000000000dd';

const LINK = {
  id: 'link-1',
  doctorId: DOCTOR_ID,
  staffUserId: STAFF_ID,
  role: 'receptionist',
  status: 'active' as const,
  capabilities: ['front_desk', 'previsit'],
};

function user(overrides: Partial<User> = {}): User {
  return {
    id: STAFF_ID,
    email: 'desk@clinic.test',
    app_metadata: { role: 'receptionist' },
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-08-22T00:00:00Z',
    ...overrides,
  } as User;
}

beforeEach(() => {
  jest.clearAllMocks();
  upsertClinicStaffLink.mockResolvedValue(LINK);
  upsertEditorStaffLink.mockResolvedValue({
    ...LINK,
    role: 'editor',
    capabilities: [],
  });
  findStaffLink.mockResolvedValue(null);
  findActiveStaffForDoctor.mockResolvedValue(null);
  listActiveStaffForDoctor.mockResolvedValue([]);
  listUsers.mockResolvedValue({ data: { users: [] }, error: null });
});

describe('provisionClinicStaff', () => {
  it('rejects an invalid email', async () => {
    await expect(
      provisionClinicStaff({ email: 'not-an-email', doctorId: DOCTOR_ID }, 'cid')
    ).rejects.toBeInstanceOf(ValidationError);
    expect(createUser).not.toHaveBeenCalled();
  });

  it('returns a temporary password when a new auth user is created', async () => {
    createUser.mockResolvedValue({ data: { user: user() }, error: null });

    const result = await provisionClinicStaff(
      { email: 'Desk@Clinic.Test', doctorId: DOCTOR_ID, displayName: 'Front desk' },
      'cid'
    );

    expect(result.created).toBe(true);
    expect(result.temporaryPassword).toEqual(expect.any(String));
    expect(result.temporaryPassword!.length).toBeGreaterThan(8);
    expect(upsertClinicStaffLink).toHaveBeenCalledWith(
      {
        doctorId: DOCTOR_ID,
        staffUserId: STAFF_ID,
        displayName: 'Front desk',
        status: 'active',
        capabilities: ['front_desk', 'vitals', 'history', 'internal_labs', 'papers'],
      },
      'cid'
    );
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'desk@clinic.test',
        app_metadata: { role: 'receptionist' },
      })
    );
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('refuses an existing account that is not already this doctor\'s staff', async () => {
    listUsers.mockResolvedValue({
      data: { users: [user({ app_metadata: {} })] },
      error: null,
    });
    findStaffLink.mockResolvedValue(null);

    await expect(
      provisionClinicStaff({ email: 'desk@clinic.test', doctorId: DOCTOR_ID }, 'cid')
    ).rejects.toBeInstanceOf(ConflictError);
    expect(createUser).not.toHaveBeenCalled();
    expect(updateUserById).not.toHaveBeenCalled();
    expect(upsertClinicStaffLink).not.toHaveBeenCalled();
  });

  it('re-links an account already tied to this doctor without a new password', async () => {
    listUsers.mockResolvedValue({
      data: { users: [user()] },
      error: null,
    });
    findStaffLink.mockResolvedValue({ ...LINK, status: 'suspended' });

    const result = await provisionClinicStaff(
      { email: 'desk@clinic.test', doctorId: DOCTOR_ID },
      'cid'
    );

    expect(result.created).toBe(false);
    expect(result.temporaryPassword).toBeUndefined();
    expect(createUser).not.toHaveBeenCalled();
    expect(upsertClinicStaffLink).toHaveBeenCalled();
  });

  it('creates a spare login as suspended when a seat is already taken', async () => {
    createUser.mockResolvedValue({
      data: { user: user({ id: OTHER_STAFF, email: 'newdesk@clinic.test' }) },
      error: null,
    });
    listActiveStaffForDoctor.mockResolvedValue([
      {
        ...LINK,
        staffUserId: OTHER_STAFF,
      },
    ]);

    const result = await provisionClinicStaff(
      { email: 'newdesk@clinic.test', doctorId: DOCTOR_ID },
      'cid'
    );

    expect(result.created).toBe(true);
    expect(upsertClinicStaffLink).toHaveBeenCalledWith(
      expect.objectContaining({
        doctorId: DOCTOR_ID,
        status: 'suspended',
      }),
      'cid'
    );
  });

  it('activates a prep-only login beside an active front-desk seat', async () => {
    createUser.mockResolvedValue({
      data: { user: user({ id: OTHER_STAFF, email: 'assist@clinic.test' }) },
      error: null,
    });
    listActiveStaffForDoctor.mockResolvedValue([
      {
        ...LINK,
        capabilities: ['front_desk'],
      },
    ]);

    const result = await provisionClinicStaff(
      {
        email: 'assist@clinic.test',
        doctorId: DOCTOR_ID,
        capabilities: ['previsit'],
      },
      'cid'
    );

    expect(result.created).toBe(true);
    expect(upsertClinicStaffLink).toHaveBeenCalledWith(
      expect.objectContaining({
        doctorId: DOCTOR_ID,
        status: 'active',
        capabilities: ['vitals', 'history', 'internal_labs', 'papers'],
      }),
      'cid'
    );
  });

  it('re-links a leftover receptionist with no clinic_staff row', async () => {
    listUsers.mockResolvedValue({
      data: { users: [user()] },
      error: null,
    });
    findStaffLink.mockResolvedValue(null);

    const result = await provisionClinicStaff(
      { email: 'desk@clinic.test', doctorId: DOCTOR_ID },
      'cid'
    );

    expect(result.created).toBe(false);
    expect(createUser).not.toHaveBeenCalled();
    expect(upsertClinicStaffLink).toHaveBeenCalledWith(
      expect.objectContaining({
        doctorId: DOCTOR_ID,
        staffUserId: STAFF_ID,
        status: 'active',
      }),
      'cid'
    );
  });
});

const EDITOR_LINK = {
  ...LINK,
  role: 'editor',
  capabilities: [] as string[],
};

describe('provisionEditor', () => {
  it('returns a password once when the login is new', async () => {
    createUser.mockResolvedValue({
      data: { user: user({ app_metadata: { role: 'editor' }, email: 'cut@example.test' }) },
      error: null,
    });
    upsertEditorStaffLink.mockResolvedValue(EDITOR_LINK);

    const result = await provisionEditor(
      { email: 'Cut@Example.Test', doctorId: DOCTOR_ID, displayName: 'Reel cutter' },
      'cid'
    );

    expect(result.created).toBe(true);
    expect(result.temporaryPassword).toEqual(expect.any(String));
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'cut@example.test',
        app_metadata: { role: 'editor' },
      })
    );
    expect(upsertEditorStaffLink).toHaveBeenCalledWith(
      expect.objectContaining({
        doctorId: DOCTOR_ID,
        staffUserId: STAFF_ID,
        displayName: 'Reel cutter',
        status: 'active',
      }),
      'cid'
    );
    expect(upsertClinicStaffLink).not.toHaveBeenCalled();
  });

  it('does not return a password when the editor already belongs to this doctor', async () => {
    listUsers.mockResolvedValue({
      data: { users: [user({ app_metadata: { role: 'editor' }, email: 'cut@example.test' })] },
      error: null,
    });
    findStaffLink.mockResolvedValue(EDITOR_LINK);

    const result = await provisionEditor(
      { email: 'cut@example.test', doctorId: DOCTOR_ID, displayName: 'Reel cutter' },
      'cid'
    );

    expect(result.created).toBe(false);
    expect(result.temporaryPassword).toBeUndefined();
    expect(createUser).not.toHaveBeenCalled();
  });

  it('refuses an email already linked to another practice', async () => {
    listUsers.mockResolvedValue({
      data: {
        users: [user({ email: 'cut@example.test', app_metadata: { role: 'editor' } })],
      },
      error: null,
    });
    findStaffLink.mockResolvedValue({ ...EDITOR_LINK, doctorId: '00000000-0000-0000-0000-0000000000bb' });

    await expect(
      provisionEditor(
        { email: 'cut@example.test', doctorId: DOCTOR_ID, displayName: 'Reel cutter' },
        'cid'
      )
    ).rejects.toBeInstanceOf(ConflictError);
    expect(createUser).not.toHaveBeenCalled();
    expect(upsertEditorStaffLink).not.toHaveBeenCalled();
  });

  it('does not convert an admin account', async () => {
    listUsers.mockResolvedValue({
      data: {
        users: [user({ email: 'cut@example.test', app_metadata: { role: 'admin' } })],
      },
      error: null,
    });

    await expect(
      provisionEditor(
        { email: 'cut@example.test', doctorId: DOCTOR_ID, displayName: 'Reel cutter' },
        'cid'
      )
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(createUser).not.toHaveBeenCalled();
    expect(upsertEditorStaffLink).not.toHaveBeenCalled();
  });

  it('does not convert a doctor account', async () => {
    listUsers.mockResolvedValue({
      data: { users: [user({ app_metadata: {}, email: 'doc@example.test' })] },
      error: null,
    });
    findStaffLink.mockResolvedValue(null);

    await expect(
      provisionEditor(
        { email: 'doc@example.test', doctorId: DOCTOR_ID, displayName: 'Reel cutter' },
        'cid'
      )
    ).rejects.toBeInstanceOf(ConflictError);
    expect(createUser).not.toHaveBeenCalled();
    expect(upsertEditorStaffLink).not.toHaveBeenCalled();
  });

  it('does not turn a receptionist into an editor', async () => {
    listUsers.mockResolvedValue({
      data: { users: [user()] },
      error: null,
    });
    findStaffLink.mockResolvedValue(LINK);

    await expect(
      provisionEditor(
        { email: 'desk@clinic.test', doctorId: DOCTOR_ID, displayName: 'Reel cutter' },
        'cid'
      )
    ).rejects.toBeInstanceOf(ConflictError);
    expect(upsertEditorStaffLink).not.toHaveBeenCalled();
  });
});
