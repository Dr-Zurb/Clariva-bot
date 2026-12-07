/**
 * createQueueEntryAfterBooking: token read ahead of time, and a retry when two
 * desks take the same next token at the same moment.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

jest.mock('../../../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const getSupabaseAdminClient = jest.fn();
jest.mock('../../../../src/config/database', () => ({
  getSupabaseAdminClient: () => getSupabaseAdminClient(),
}));

import { createQueueEntryAfterBooking } from '../../../../src/services/opd/opd-queue-service';
import { ConflictError } from '../../../../src/utils/errors';

const DOCTOR_ID = '550e8400-e29b-41d4-a716-446655440000';
const APPOINTMENT_ID = '660e8400-e29b-41d4-a716-446655440001';
const DAY = new Date('2099-01-01T06:00:00.000Z');

const TOKEN_TAKEN = {
  code: '23505',
  message: 'duplicate key value violates unique constraint "idx_opd_queue_entries_doctor_session_token"',
};

function mockAdmin(opts: { maxTokens: number[]; insertErrors: unknown[] }) {
  const inserts: Array<Record<string, unknown>> = [];
  let maxCall = 0;
  let insertCall = 0;
  const from = jest.fn(() => {
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = () => chain;
    chain.order = () => chain;
    chain.limit = async () => ({
      data: [{ token_number: opts.maxTokens[maxCall++] }],
      error: null,
    });
    chain.insert = async (row: Record<string, unknown>) => {
      inserts.push(row);
      return { error: opts.insertErrors[insertCall++] ?? null };
    };
    return chain;
  });
  return { admin: { from }, inserts };
}

describe('createQueueEntryAfterBooking', () => {
  beforeEach(() => {
    getSupabaseAdminClient.mockReset();
  });

  it('uses a token read ahead of time without reading again', async () => {
    const { admin, inserts } = mockAdmin({ maxTokens: [], insertErrors: [] });
    getSupabaseAdminClient.mockReturnValue(admin);

    const token = await createQueueEntryAfterBooking(
      APPOINTMENT_ID,
      DOCTOR_ID,
      DAY,
      'Asia/Kolkata',
      'cid',
      7
    );

    expect(token).toBe(7);
    expect(inserts).toHaveLength(1);
    expect(inserts[0]).toMatchObject({ token_number: 7, position: 7, session_date: '2099-01-01' });
  });

  it('takes the next free token when another desk took the same one', async () => {
    const { admin, inserts } = mockAdmin({ maxTokens: [7], insertErrors: [TOKEN_TAKEN] });
    getSupabaseAdminClient.mockReturnValue(admin);

    const token = await createQueueEntryAfterBooking(
      APPOINTMENT_ID,
      DOCTOR_ID,
      DAY,
      'Asia/Kolkata',
      'cid',
      7
    );

    expect(token).toBe(8);
    expect(inserts.map((r) => r.token_number)).toEqual([7, 8]);
  });

  it('gives up after a few clashes', async () => {
    const { admin, inserts } = mockAdmin({
      maxTokens: [7, 8, 9],
      insertErrors: [TOKEN_TAKEN, TOKEN_TAKEN, TOKEN_TAKEN],
    });
    getSupabaseAdminClient.mockReturnValue(admin);

    await expect(
      createQueueEntryAfterBooking(APPOINTMENT_ID, DOCTOR_ID, DAY, 'Asia/Kolkata', 'cid', 7)
    ).rejects.toBeInstanceOf(ConflictError);
    expect(inserts).toHaveLength(3);
  });

  it('does not retry when the appointment already has a queue row', async () => {
    const { admin, inserts } = mockAdmin({
      maxTokens: [],
      insertErrors: [
        {
          code: '23505',
          message:
            'duplicate key value violates unique constraint "opd_queue_entries_one_per_appointment"',
        },
      ],
    });
    getSupabaseAdminClient.mockReturnValue(admin);

    await expect(
      createQueueEntryAfterBooking(APPOINTMENT_ID, DOCTOR_ID, DAY, 'Asia/Kolkata', 'cid', 7)
    ).rejects.toBeInstanceOf(ConflictError);
    expect(inserts).toHaveLength(1);
  });
});
