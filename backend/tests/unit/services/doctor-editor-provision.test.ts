import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const provisionEditor = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const logDataModification = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const logAuditEvent = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const getUserById = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('../../../src/services/clinic-staff-provision-service', () => ({
  provisionEditor: (...args: unknown[]) => provisionEditor(...args),
  provisionClinicStaff: jest.fn(),
}));

jest.mock('../../../src/utils/audit-logger', () => ({
  logDataModification: (...args: unknown[]) => logDataModification(...args),
  logAuditEvent: (...args: unknown[]) => logAuditEvent(...args),
}));

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(() => ({
    auth: { admin: { getUserById } },
  })),
}));

import { provisionDoctorEditor } from '../../../src/services/doctor-clinic-staff-service';

const DOCTOR_ID = '00000000-0000-0000-0000-0000000000aa';
const LINK_ID = '00000000-0000-0000-0000-0000000000ee';
const EMAIL = 'cut@example.test';
const NAME = 'Reel cutter';
const PASSWORD = 'one-time-secret';

beforeEach(() => {
  jest.clearAllMocks();
  logDataModification.mockResolvedValue(undefined);
  logAuditEvent.mockResolvedValue(undefined);
  getUserById.mockResolvedValue({ data: { user: { email: EMAIL } }, error: null });
  provisionEditor.mockResolvedValue({
    link: {
      id: LINK_ID,
      doctorId: DOCTOR_ID,
      staffUserId: '00000000-0000-0000-0000-0000000000cc',
      role: 'editor',
      status: 'active',
      capabilities: [],
    },
    created: true,
    temporaryPassword: PASSWORD,
  });
});

describe('provisionDoctorEditor', () => {
  it('returns the password once and leaves it out of the audit record', async () => {
    const result = await provisionDoctorEditor(
      DOCTOR_ID,
      { email: EMAIL, displayName: NAME },
      'cid'
    );

    expect(result.created).toBe(true);
    expect(result.temporaryPassword).toBe(PASSWORD);
    expect(result.item.role).toBe('editor');
    expect(result.item.capabilities).toEqual(['cut']);

    const audit = JSON.stringify(logDataModification.mock.calls);
    expect(audit).not.toContain(EMAIL);
    expect(audit).not.toContain(NAME);
    expect(audit).not.toContain(PASSWORD);
    expect(logAuditEvent).not.toHaveBeenCalled();
  });
});
