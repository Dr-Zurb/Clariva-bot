/**
 * Auth email-status service (auth-password · AP-D17 + signup-orphan harden).
 */

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const listUsers = jest.fn<() => Promise<unknown>>();
const getSupabaseAdminClient = jest.fn<() => unknown>();

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: () => getSupabaseAdminClient(),
}));

jest.mock('../../../src/config/env', () => ({
  env: {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
  },
}));

import { getEmailStatus } from '../../../src/services/auth-email-status-service';
import { InternalError } from '../../../src/utils/errors';

describe('getEmailStatus', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    listUsers.mockReset();
    getSupabaseAdminClient.mockReset();
    getSupabaseAdminClient.mockReturnValue({
      auth: { admin: { listUsers } },
    });
    global.fetch = jest.fn() as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('throws when admin client missing', async () => {
    getSupabaseAdminClient.mockReturnValue(null);
    await expect(getEmailStatus('doc@example.com', 'c1')).rejects.toBeInstanceOf(
      InternalError
    );
  });

  it('returns exists+confirmed when GoTrue email filter matches a confirmed user', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: true,
      json: async () => ({
        users: [
          {
            email: 'doc@example.com',
            email_confirmed_at: '2026-07-01T00:00:00Z',
            user_metadata: { profile_completed: true },
          },
        ],
      }),
    } as Response);

    await expect(getEmailStatus('Doc@Example.com', 'c1')).resolves.toEqual({
      exists: true,
      confirmed: true,
      finished: true,
    });
    expect(listUsers).not.toHaveBeenCalled();
  });

  it('returns exists:true confirmed:false for an unconfirmed stub', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: true,
      json: async () => ({
        users: [{ email: 'stub@example.com', email_confirmed_at: null }],
      }),
    } as Response);

    await expect(getEmailStatus('stub@example.com', 'c1')).resolves.toEqual({
      exists: true,
      confirmed: false,
      finished: false,
    });
  });

  // Supabase's "Confirm email" is off, so asking for a code is enough to be
  // marked confirmed. That is not a finished account.
  it.each([
    ['asked for a code and left', {}, false],
    ['stopped at the profile page', { user_metadata: { profile_completed: false } }, false],
    ['finished the profile', { user_metadata: { profile_completed: true } }, true],
    ['clinic staff, who have no profile', { app_metadata: { role: 'receptionist' } }, true],
  ])('confirmed account, %s', async (_who, user, finished) => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: true,
      json: async () => ({
        users: [
          {
            email: 'doc@example.com',
            email_confirmed_at: '2026-07-01T00:00:00Z',
            ...user,
          },
        ],
      }),
    } as Response);

    await expect(getEmailStatus('doc@example.com', 'c1')).resolves.toEqual({
      exists: true,
      confirmed: true,
      finished,
    });
  });

  it('returns exists:false when GoTrue email filter returns empty', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: true,
      json: async () => ({ users: [] }),
    } as Response);

    await expect(getEmailStatus('new@example.com', 'c1')).resolves.toEqual({
      exists: false,
      confirmed: false,
      finished: false,
    });
    expect(listUsers).not.toHaveBeenCalled();
  });

  it('falls back to listUsers scan when filter is ignored', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: true,
      json: async () => ({ users: [{ email: 'other@example.com' }] }),
    } as Response);
    listUsers.mockResolvedValue({
      data: {
        users: [
          { email: 'other@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' },
          {
            email: 'doc@example.com',
            email_confirmed_at: '2026-01-02T00:00:00Z',
            user_metadata: { profile_completed: true },
          },
        ],
      },
      error: null,
    });

    await expect(getEmailStatus('doc@example.com', 'c1')).resolves.toEqual({
      exists: true,
      confirmed: true,
      finished: true,
    });
    expect(listUsers).toHaveBeenCalled();
  });
});
