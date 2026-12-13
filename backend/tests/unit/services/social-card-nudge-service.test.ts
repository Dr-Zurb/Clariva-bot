import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const sendEmail = jest.fn<(...args: unknown[]) => Promise<boolean>>();
const getDoctorEmail = jest.fn<(...args: unknown[]) => Promise<string | null>>();
const getUserById = jest.fn<(id: string) => Promise<{ data: { user: { email?: string } | null }; error: null }>>();
const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

jest.mock('../../../src/config/env', () => ({
  env: { FRONTEND_URL: 'https://app.example.com', NODE_ENV: 'test' },
}));

jest.mock('../../../src/config/logger', () => ({ logger }));

jest.mock('../../../src/config/email', () => ({
  sendEmail: (...args: unknown[]) => sendEmail(...args),
}));

jest.mock('../../../src/services/notification-service', () => ({
  getDoctorEmail: (...args: unknown[]) => getDoctorEmail(...args),
}));

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
}));

import * as database from '../../../src/config/database';
import {
  nudgeLetter,
  nudgeTargets,
  runSocialCardNudgeJob,
  type NudgeCardRow,
} from '../../../src/services/social-card-nudge-service';

const mockedDb = database as jest.Mocked<typeof database>;
const now = Date.parse('2026-11-13T12:00:00.000Z');
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
const CARD = '11111111-1111-4111-8111-111111111111';
const DOCTOR = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const STAFF_USER = '55555555-5555-4555-8555-555555555555';

function handed(partial: Partial<NudgeCardRow> = {}): NudgeCardRow {
  return {
    id: CARD,
    doctor_id: DOCTOR,
    editor_staff_id: '44444444-4444-4444-8444-444444444444',
    stage: 'making',
    handoff: 'with_editor',
    deleted_at: null,
    title: 'Fever reel',
    clinic_staff: {
      staff_user_id: STAFF_USER,
      role: 'editor',
      status: 'active',
      capabilities: [],
    },
    social_card_turns: [
      { writer: 'editor', created_at: ago(11), text: 'room two' },
    ] as NudgeCardRow['social_card_turns'],
    ...partial,
  } as NudgeCardRow;
}

function query(read: () => unknown[]) {
  const chain = {
    select: jest.fn(),
    eq: jest.fn(),
    is: jest.fn(),
    not: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    lt: jest.fn(),
    insert: jest.fn(async () => ({ error: null })),
    then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown) {
      return Promise.resolve(onFulfilled({ data: read(), error: null }));
    },
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.is.mockReturnValue(chain);
  chain.not.mockReturnValue(chain);
  chain.update.mockReturnValue(chain);
  chain.delete.mockReturnValue(chain);
  chain.lt.mockReturnValue(chain);
  return chain;
}

describe('social card nudge', () => {
  let rows: NudgeCardRow[] = [];
  let chain = query(() => rows);

  beforeEach(() => {
    jest.clearAllMocks();
    rows = [];
    chain = query(() => rows);
    sendEmail.mockResolvedValue(true);
    getDoctorEmail.mockResolvedValue('doctor@example.com');
    getUserById.mockResolvedValue({ data: { user: { email: 'editor@example.com' } }, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      auth: { admin: { getUserById } },
    } as never);
  });

  it('emails the doctor about a line unread for 11 minutes, without the words or the title', async () => {
    rows = [handed()];
    const result = await runSocialCardNudgeJob('corr', now);

    expect(result).toEqual({ sent: 1 });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const [to, subject, text] = sendEmail.mock.calls[0] ?? [];
    expect(to).toBe('doctor@example.com');
    expect(subject).toBe('A new note on a content card');
    expect(String(text)).toContain('https://app.example.com/dashboard/social?card=');
    expect(String(subject)).not.toContain('Fever reel');
    expect(String(text)).not.toContain('Fever reel');
    expect(String(text)).toContain('in Axolem.');
    expect(String(subject)).not.toContain('room two');
    expect(String(text)).not.toContain('room two');
    expect(chain.insert).toHaveBeenCalledTimes(1);
    expect(chain.select).toHaveBeenCalledTimes(1);
    expect(String(chain.select.mock.calls[0]?.[0])).not.toContain('title');
    expect(String(chain.select.mock.calls[0]?.[0])).not.toContain('body');
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain('doctor@example.com');
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain('room two');
    expect(logger.info).toHaveBeenCalledWith({ correlationId: 'corr', sent: 1 }, 'social card nudge: sent');

    rows = [
      handed({
        social_card_turns: [
          { writer: 'editor', created_at: ago(11) },
          { writer: 'editor', created_at: ago(1) },
        ],
        social_card_reads: [{ reader: 'doctor', notified_at: new Date(now).toISOString() }],
      }),
    ];
    const again = await runSocialCardNudgeJob('corr', now);
    expect(again).toEqual({ sent: 0 });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('sends nothing for a line that is 9 minutes old', async () => {
    rows = [handed({ social_card_turns: [{ writer: 'editor', created_at: ago(9) }] })];
    const result = await runSocialCardNudgeJob('corr', now);
    expect(result).toEqual({ sent: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(logger.info).not.toHaveBeenCalled();
  });

  it('sends nothing when the line has been read', async () => {
    rows = [
      handed({
        social_card_reads: [{ reader: 'doctor', read_at: ago(5) }],
      }),
    ];
    const result = await runSocialCardNudgeJob('corr', now);
    expect(result).toEqual({ sent: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('sends nothing to a suspended editor', async () => {
    rows = [
      handed({
        social_card_turns: [{ writer: 'doctor', created_at: ago(11) }],
        clinic_staff: {
          staff_user_id: STAFF_USER,
          role: 'editor',
          status: 'suspended',
          capabilities: [],
        },
      }),
    ];
    const result = await runSocialCardNudgeJob('corr', now);
    expect(result).toEqual({ sent: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('leaves notified_at empty when the send fails', async () => {
    sendEmail.mockResolvedValue(false);
    rows = [handed()];
    const result = await runSocialCardNudgeJob('corr', now);
    expect(result).toEqual({ sent: 0 });
    expect(chain.insert).not.toHaveBeenCalled();
    expect(chain.update).not.toHaveBeenCalled();
    expect(logger.info).not.toHaveBeenCalled();
  });

  it('emails the editor from their login, still without the card title', async () => {
    rows = [
      handed({
        social_card_turns: [{ writer: 'doctor', created_at: ago(11), text: 'room two' }] as NudgeCardRow['social_card_turns'],
      }),
    ];
    await runSocialCardNudgeJob('corr', now);
    const [to, subject, text] = sendEmail.mock.calls[0] ?? [];
    expect(to).toBe('editor@example.com');
    expect(String(text)).toContain('https://app.example.com/editor/');
    expect(String(subject)).not.toContain('Fever reel');
    expect(String(text)).not.toContain('room two');
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain('editor@example.com');
  });

  it('waits an hour after the last email even when a newer line is unread', () => {
    const row = handed({
      social_card_reads: [
        { reader: 'doctor', read_at: ago(40), notified_at: ago(30) },
      ],
      social_card_turns: [{ writer: 'editor', created_at: ago(11) }],
    });
    expect(nudgeTargets([row], now)).toEqual([]);
    const later = handed({
      social_card_reads: [
        { reader: 'doctor', read_at: ago(180), notified_at: ago(120) },
      ],
      social_card_turns: [{ writer: 'editor', created_at: ago(11) }],
    });
    expect(nudgeTargets([later], now)).toHaveLength(1);
  });

  it('asks the database to delete signals older than a day', async () => {
    const result = await runSocialCardNudgeJob('corr', now);
    expect(result).toEqual({ sent: 0 });
    expect(chain.lt).toHaveBeenCalledWith(
      'created_at',
      new Date(now - 24 * 60 * 60 * 1000).toISOString()
    );
    expect(logger.info).not.toHaveBeenCalled();
  });

  it('builds a letter with a sign-in link and nothing from the card', () => {
    const letter = nudgeLetter('doctor', CARD, 'https://app.example.com');
    expect(letter.subject).toBe('A new note on a content card');
    expect(letter.text).toContain(`/dashboard/social?card=${CARD}`);
    expect(letter.text).not.toContain('Fever reel');
  });
});
