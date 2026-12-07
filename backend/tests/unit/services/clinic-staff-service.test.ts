import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const maybeSingle = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const single = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const eq = jest.fn<(...args: unknown[]) => unknown>();
const select = jest.fn<(...args: unknown[]) => unknown>();
const upsert = jest.fn<(...args: unknown[]) => unknown>();
const update = jest.fn<(...args: unknown[]) => unknown>();
const from = jest.fn<(...args: unknown[]) => unknown>();

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(() => ({ from })),
}));
jest.mock('../../../src/utils/audit-logger', () => ({
  logDataModification: jest.fn().mockResolvedValue(undefined as never),
}));

import {
  clearStaffLinkCache,
  findStaffLink,
  findStaffLinkForAuth,
  setClinicStaffStatus,
  STAFF_LINK_CACHE_TTL_MS,
  updateClinicStaffCapabilities,
  updateOwnEditorRounds,
  upsertClinicStaffLink,
  upsertEditorStaffLink,
} from '../../../src/services/clinic-staff-service';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/utils/errors';

const STAFF_ID = '00000000-0000-0000-0000-0000000000cc';
const DOCTOR_ID = '00000000-0000-0000-0000-0000000000aa';
const OTHER_DOCTOR = '00000000-0000-0000-0000-0000000000bb';

const ROW = {
  id: 'link-1',
  doctor_id: DOCTOR_ID,
  staff_user_id: STAFF_ID,
  role: 'receptionist',
  status: 'active' as const,
  capabilities: ['front_desk', 'previsit'],
};

const FOLDED = ['front_desk', 'vitals', 'history', 'internal_labs', 'papers'];

beforeEach(() => {
  jest.clearAllMocks();
  from.mockReturnValue({ select, upsert, update });
  select.mockReturnValue({ eq });
  eq.mockReturnValue({ maybeSingle, select });
  upsert.mockReturnValue({ select });
  update.mockReturnValue({ eq });
  maybeSingle.mockResolvedValue({ data: ROW, error: null });
  single.mockResolvedValue({ data: ROW, error: null });
  select.mockImplementation(() => ({ eq, single, maybeSingle }));
});

describe('findStaffLink', () => {
  it('returns a mapped link', async () => {
    const link = await findStaffLink(STAFF_ID, 'cid');
    expect(link).toEqual({
      id: 'link-1',
      doctorId: DOCTOR_ID,
      staffUserId: STAFF_ID,
      role: 'receptionist',
      status: 'active',
      capabilities: FOLDED,
    });
    expect(from).toHaveBeenCalledWith('clinic_staff');
  });

  it('returns null when no row exists', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(findStaffLink(STAFF_ID, 'cid')).resolves.toBeNull();
  });

  it('reads an editor without desk capabilities', async () => {
    maybeSingle.mockResolvedValue({
      data: { ...ROW, role: 'editor', capabilities: [] },
      error: null,
    });
    const link = await findStaffLink(STAFF_ID, 'cid');
    expect(link).toEqual({
      id: 'link-1',
      doctorId: DOCTOR_ID,
      staffUserId: STAFF_ID,
      role: 'editor',
      status: 'active',
      capabilities: [],
    });
  });
});

describe('upsertClinicStaffLink', () => {
  it('refuses a staff user already linked to another doctor', async () => {
    maybeSingle.mockResolvedValue({
      data: { ...ROW, doctor_id: OTHER_DOCTOR },
      error: null,
    });

    await expect(
      upsertClinicStaffLink({ doctorId: DOCTOR_ID, staffUserId: STAFF_ID }, 'cid')
    ).rejects.toBeInstanceOf(ConflictError);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('stores an editor and does not suspend the desk', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    single.mockResolvedValue({
      data: { ...ROW, role: 'editor', capabilities: [] },
      error: null,
    });

    const link = await upsertEditorStaffLink(
      { doctorId: DOCTOR_ID, staffUserId: STAFF_ID, displayName: 'Cutter' },
      'cid'
    );

    expect(link.role).toBe('editor');
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        doctor_id: DOCTOR_ID,
        staff_user_id: STAFF_ID,
        role: 'editor',
        status: 'active',
        capabilities: ['cut'],
      }),
      { onConflict: 'staff_user_id' }
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses a second doctor for the same editor login', async () => {
    maybeSingle.mockResolvedValue({
      data: { ...ROW, doctor_id: OTHER_DOCTOR, role: 'editor', capabilities: [] },
      error: null,
    });

    await expect(
      upsertEditorStaffLink({ doctorId: DOCTOR_ID, staffUserId: STAFF_ID }, 'cid')
    ).rejects.toBeInstanceOf(ConflictError);
    expect(upsert).not.toHaveBeenCalled();
  });
});

describe('findStaffLinkForAuth (request-auth cache)', () => {
  beforeEach(() => {
    clearStaffLinkCache();
  });

  it('reads the row once, then serves repeat requests from the cache', async () => {
    const first = await findStaffLinkForAuth(STAFF_ID, 'cid');
    const second = await findStaffLinkForAuth(STAFF_ID, 'cid');
    expect(second).toEqual(first);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it('reads again after any staff change on this server', async () => {
    await findStaffLinkForAuth(STAFF_ID, 'cid');
    await setClinicStaffStatus(STAFF_ID, 'suspended', 'cid');
    from.mockClear();

    await findStaffLinkForAuth(STAFF_ID, 'cid');
    expect(from).toHaveBeenCalledTimes(1);
  });

  it('reads again even when the staff change fails part way', async () => {
    await findStaffLinkForAuth(STAFF_ID, 'cid');
    maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(setClinicStaffStatus(STAFF_ID, 'suspended', 'cid')).rejects.toBeInstanceOf(
      NotFoundError
    );
    from.mockClear();

    await findStaffLinkForAuth(STAFF_ID, 'cid');
    expect(from).toHaveBeenCalledTimes(1);
  });

  it('reads again once the entry is older than the time limit', async () => {
    const realNow = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(realNow);
    try {
      await findStaffLinkForAuth(STAFF_ID, 'cid');
      clock.mockReturnValue(realNow + STAFF_LINK_CACHE_TTL_MS - 1);
      await findStaffLinkForAuth(STAFF_ID, 'cid');
      expect(from).toHaveBeenCalledTimes(1);

      clock.mockReturnValue(realNow + STAFF_LINK_CACHE_TTL_MS + 1);
      await findStaffLinkForAuth(STAFF_ID, 'cid');
      expect(from).toHaveBeenCalledTimes(2);
    } finally {
      clock.mockRestore();
    }
  });

  it('never caches a missing link, so a newly linked login works at once', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    expect(await findStaffLinkForAuth(STAFF_ID, 'cid')).toBeNull();
    expect(await findStaffLinkForAuth(STAFF_ID, 'cid')).not.toBeNull();
    expect(from).toHaveBeenCalledTimes(2);
  });

  it('hands out copies, so one request cannot change what the next one sees', async () => {
    await findStaffLinkForAuth(STAFF_ID, 'cid');
    const first = await findStaffLinkForAuth(STAFF_ID, 'cid');
    first!.capabilities.push('settings');
    first!.status = 'suspended';
    const second = await findStaffLinkForAuth(STAFF_ID, 'cid');
    expect(second!.capabilities).not.toContain('settings');
    expect(second!.status).toBe('active');
  });
});

describe('setClinicStaffStatus', () => {
  it('throws when no link exists', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(setClinicStaffStatus(STAFF_ID, 'suspended', 'cid')).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});

describe('updateClinicStaffCapabilities', () => {
  it('saves a mix of editor checks and refuses an empty list', async () => {
    const editor = { ...ROW, role: 'editor', capabilities: [] as string[] };
    maybeSingle.mockResolvedValueOnce({ data: editor, error: null });
    const saved = { ...editor, capabilities: ['write', 'schedule'] };
    const chain = {
      eq: jest.fn(),
      select: jest.fn(),
      maybeSingle: jest.fn().mockResolvedValue({ data: saved, error: null } as never),
    };
    chain.eq.mockReturnValue(chain);
    chain.select.mockReturnValue(chain);
    update.mockReturnValueOnce(chain);

    const link = await updateClinicStaffCapabilities('link-1', ['schedule', 'write'], 'cid');
    expect(link.capabilities).toEqual(['write', 'schedule']);

    maybeSingle.mockResolvedValueOnce({ data: editor, error: null });
    await expect(updateClinicStaffCapabilities('link-1', [], 'cid')).rejects.toBeInstanceOf(
      ValidationError
    );
  });

  it('refuses editor checks on a desk login', async () => {
    await expect(
      updateClinicStaffCapabilities('link-1', ['write'], 'cid')
    ).rejects.toBeInstanceOf(ValidationError);
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses to give an editor a desk seat', async () => {
    maybeSingle.mockResolvedValue({
      data: { ...ROW, role: 'editor', capabilities: [] },
      error: null,
    });

    await expect(
      updateClinicStaffCapabilities('link-1', ['front_desk'], 'cid')
    ).rejects.toBeInstanceOf(ValidationError);
    expect(update).not.toHaveBeenCalled();
  });
});

describe('updateOwnEditorRounds', () => {
  it('writes only the caller’s editor row', async () => {
    const chain = {
      update: jest.fn(),
      eq: jest.fn(),
      select: jest.fn(),
      maybeSingle: jest.fn(() =>
        Promise.resolve({ data: { id: 'link-1', rounds_included: null }, error: null })
      ),
    };
    chain.update.mockReturnValue(chain);
    chain.eq.mockReturnValue(chain);
    chain.select.mockReturnValue(chain);
    from.mockReturnValue(chain);

    await expect(updateOwnEditorRounds(STAFF_ID, null, 'cid')).resolves.toBeNull();
    expect(chain.update).toHaveBeenCalledWith({ rounds_included: null });
    expect(chain.eq).toHaveBeenCalledWith('staff_user_id', STAFF_ID);
    expect(chain.eq).toHaveBeenCalledWith('role', 'editor');
    expect(chain.eq).not.toHaveBeenCalledWith('staff_user_id', OTHER_DOCTOR);
  });
});
