/** Help requests (migration 309): both sides and the emails, against small tables in memory. */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/config/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../src/config/email', () => ({ sendEmail: jest.fn() }));
jest.mock('../../../src/config/env', () => ({
  env: {
    NODE_ENV: 'test',
    SUPPORT_EMAIL: 'team@example.test',
    SUPPORT_URGENT_PHONE: '+91 90000 00000',
    FRONTEND_URL: 'https://app.example.test',
  },
}));
jest.mock('../../../src/utils/audit-logger', () => ({
  logAuditEvent: jest.fn(async () => undefined),
  logDataAccess: jest.fn(async () => undefined),
  logDataModification: jest.fn(async () => undefined),
}));

import { getSupabaseAdminClient } from '../../../src/config/database';
import { sendEmail } from '../../../src/config/email';
import { logger } from '../../../src/config/logger';
import * as desk from '../../../src/services/support-desk-service';
import {
  deleteOldSupportRequests,
  lastSummaryTime,
  tellTeamWhatIsWaiting,
} from '../../../src/services/support-notify-service';
import * as clinic from '../../../src/services/support-request-service';
import type {
  NewSupportRequest,
  SupportKind,
  SupportSender,
  SupportUrgency,
} from '../../../src/types/support';
import { logAuditEvent, logDataModification } from '../../../src/utils/audit-logger';

type Row = Record<string, unknown> & { id: string };

const DOCTOR: SupportSender = { doctorId: 'doctor-1', userId: 'doctor-1', fromDesk: false };
const DESK: SupportSender = { doctorId: 'doctor-1', userId: 'desk-1', fromDesk: true };
const OTHER: SupportSender = { doctorId: 'doctor-2', userId: 'doctor-2', fromDesk: false };
const ADMIN = 'admin-1';
const SECRET = 'Asha Rao 9876543210 got the wrong dose';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

let tables: Record<string, Row[]>;
let files: Map<string, string>;
let storageFails: boolean;
let made: number;

const DEFAULTS: Record<string, () => Record<string, unknown>> = {
  support_requests: () => ({
    has_photo: false,
    bug_id: null,
    asked_at: new Date().toISOString(),
    owner_told_at: null,
    seen_at: null,
    done_at: null,
    clinic_read_at: null,
  }),
  support_bugs: () => ({
    details: '',
    source: 'person',
    screen: null,
    error_kind: null,
    place: null,
    app_version: null,
    times: 0,
    last_seen_at: null,
    opened_at: new Date().toISOString(),
    owner_told_at: null,
    fixed_at: null,
  }),
  support_messages: () => ({}),
};

/** Only the calls the services make. Nested messages come along with a request. */
function table(name: string) {
  const all = () => (tables[name] ??= []);
  const tests: ((row: Row) => boolean)[] = [];
  let run = (): Row[] => all().filter((row) => tests.every((test) => test(row)));
  const keep = (test: (row: Row) => boolean) => (tests.push(test), chain);
  const insert = (row: Record<string, unknown>) => {
    const full = {
      id: `made-${++made}`,
      created_at: new Date(Date.now() + made).toISOString(),
      ...DEFAULTS[name]?.(),
      ...row,
    } as Row;
    all().push(full);
    return full;
  };
  const rows = () =>
    run().map((row) =>
      name === 'support_requests'
        ? {
            ...row,
            support_messages: (tables.support_messages ?? []).filter(
              (message) => message.request_id === row.id
            ),
          }
        : row
    );
  const chain = {
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    eq: (key: string, value: unknown) => keep((row) => row[key] === value),
    in: (key: string, values: unknown[]) => keep((row) => values.includes(row[key])),
    is: (key: string, value: unknown) => keep((row) => row[key] === value),
    not: (key: string, _is: string, value: unknown) => keep((row) => row[key] !== value),
    lt: (key: string, value: string) => keep((row) => String(row[key]) < value),
    or: (text: string) => {
      const cutoff = text.split('done_at.lt.')[1]!;
      return keep(
        (row) => row.doctor_id === null || (row.done_at !== null && String(row.done_at) < cutoff)
      );
    },
    insert: (row: Record<string, unknown>) => ((run = () => [insert(row)]), chain),
    upsert: (row: Row) => {
      run = () => (all().some(({ id }) => id === row.id) ? [] : [insert(row)]);
      return chain;
    },
    update: (change: Record<string, unknown>) => {
      const find = run;
      run = () => find().map((row) => Object.assign(row, change));
      return chain;
    },
    delete: () => {
      const find = run;
      run = () => {
        const gone = find();
        tables[name] = all().filter((row) => !gone.includes(row));
        return gone;
      };
      return chain;
    },
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    single: async () => ({ data: rows()[0] ?? null, error: null }),
    then: (done: (value: unknown) => unknown) =>
      Promise.resolve({ data: rows(), error: null }).then(done),
  };
  return chain;
}

const bucket = {
  upload: async (id: string, _bytes: Buffer, { contentType }: { contentType: string }) => {
    if (storageFails) return { data: null, error: { message: 'down' } };
    files.set(id, contentType);
    return { data: {}, error: null };
  },
  createSignedUrl: async (id: string) => ({
    data: { signedUrl: `https://files.example.test/${id}` },
    error: null,
  }),
  remove: async (ids: string[]) => {
    if (storageFails) return { data: null, error: { message: 'down' } };
    ids.forEach((id) => files.delete(id));
    return { data: [], error: null };
  },
};

const rpc = jest.fn(async (_name: string, _args: Record<string, unknown>) => ({ error: null }));
const mail = jest.mocked(sendEmail);
const mails = () => mail.mock.calls.map(([to, subject, text]) => ({ to, subject, text }));
/** The emails go out on their own, after the answer to the screen. */
const settled = () => new Promise((done) => setTimeout(done, 5));
const requests = () => tables.support_requests ?? [];

const request = (id: string, change: Partial<NewSupportRequest> = {}): NewSupportRequest => ({
  id,
  kind: 'question',
  urgency: 'normal',
  text: SECRET,
  screen: 'Today',
  device: 'Chrome on Mac, 1440 × 900',
  version: 'v1',
  ...change,
});
const send = (id: string, change?: Partial<NewSupportRequest>, sender = DOCTOR) =>
  clinic.sendSupportRequest(request(id, change), sender, 'corr');

beforeEach(() => {
  jest.clearAllMocks();
  mail.mockResolvedValue(true);
  tables = {
    doctor_settings: [
      { id: 's1', doctor_id: 'doctor-1', practice_name: 'Rao Clinic' },
      { id: 's2', doctor_id: 'doctor-2', practice_name: ' ' },
    ],
  };
  files = new Map();
  storageFails = false;
  made = 0;
  jest.mocked(getSupabaseAdminClient).mockReturnValue({
    from: table,
    rpc,
    storage: { from: () => bucket },
    auth: {
      admin: {
        getUserById: async (id: string) => ({
          data: { user: { email: `${id}@example.test` } },
          error: null,
        }),
      },
    },
  } as never);
});

describe('asking for help', () => {
  it('keeps one when it is sent twice, and tells the team once', async () => {
    await send('r1', { kind: 'person' });
    await send('r1', { kind: 'person' });
    await settled();
    expect(requests()).toHaveLength(1);
    expect(mail).toHaveBeenCalledTimes(1);
  });

  it('shows each person only what they sent', async () => {
    await send('mine');
    await send('desk', {}, DESK);
    await send('theirs', {}, OTHER);
    const seen = async (who: SupportSender) =>
      (await clinic.listOwnSupportRequests(who, 'corr')).requests.map(({ id }) => id);
    expect(await seen(DOCTOR)).toEqual(['mine']);
    expect(await seen(DESK)).toEqual(['desk']);
    expect(await seen(OTHER)).toEqual(['theirs']);
  });

  it("does not let anyone write on, photograph, or take over another person's request", async () => {
    await send('mine');
    const missing = { name: 'NotFoundError' };
    for (const who of [DESK, OTHER]) {
      await expect(
        clinic.addToSupportRequest('mine', { id: 'm', text: 'hi' }, who, 'corr')
      ).rejects.toMatchObject(missing);
      await expect(clinic.saveSupportPhoto('mine', JPEG, who, 'corr')).rejects.toMatchObject(
        missing
      );
      await expect(send('mine', { text: 'changed' }, who)).rejects.toMatchObject(missing);
    }
    expect(requests()[0]).toMatchObject({ body: SECRET, sent_by: 'doctor-1' });
    expect(files.size).toBe(0);
  });

  it('keeps a photo, but not of another clinic’s patients and not a file that is no picture', async () => {
    await send('r1', { kind: 'problem' });
    await send('r2', { kind: 'problem', urgency: 'other_clinic' });
    await clinic.saveSupportPhoto('r1', JPEG, DOCTOR, 'corr');
    expect(files.get('r1')).toBe('image/jpeg');
    expect(requests()[0]!.has_photo).toBe(true);
    const refused = { name: 'ValidationError' };
    await expect(clinic.saveSupportPhoto('r2', JPEG, DOCTOR, 'corr')).rejects.toMatchObject(
      refused
    );
    await expect(
      clinic.saveSupportPhoto('r1', Buffer.from('<script>'), DOCTOR, 'corr')
    ).rejects.toMatchObject(refused);
  });

  it('files a crash under its screen, kind and place, and nothing more', async () => {
    await clinic.recordAppCrash(
      { screen: 'Visit', kind: 'TypeError', place: '_next/a.js:1:2', version: 'v1' },
      'corr'
    );
    expect(rpc).toHaveBeenCalledWith('record_app_crash', {
      p_key: 'Visit|TypeError|_next/a.js',
      p_title: 'TypeError on Visit',
      p_screen: 'Visit',
      p_kind: 'TypeError',
      p_place: '_next/a.js:1:2',
      p_version: 'v1',
    });
  });
});

describe('the same crash after a new build', () => {
  const key = (place: string | null) =>
    clinic.crashKey({ screen: 'Visit', kind: 'TypeError', place, version: 'v1' });
  const page = '_next/static/chunks/app/dashboard/page';

  it('is still the same one', () => {
    expect(key(`${page}-da04d77df96cc42a.js:1:370`)).toBe(key(`${page}-0b1c2d3e4f5a6b7c.js:1:912`));
    expect(key('_next/static/chunks/12.da04d77df96cc42a.js:1:3')).toBe(
      'Visit|TypeError|_next/static/chunks/12.js'
    );
    expect(key('digest:123')).toBe(key('digest:456'));
  });

  it('is another one in another file', () => {
    expect(key('_next/static/chunks/12-da04d77df96cc42a.js:1:3')).not.toBe(
      key('_next/static/chunks/13-da04d77df96cc42a.js:1:3')
    );
  });
});

describe('telling the team', () => {
  it.each<[SupportKind, SupportUrgency]>([
    ['complaint', 'normal'],
    ['person', 'normal'],
    ['account', 'normal'],
    ['problem', 'stuck'],
    ['problem', 'wrong_record'],
    ['problem', 'other_clinic'],
  ])('emails at once for %s, %s, without the words', async (kind, urgency) => {
    await send('r1', { kind, urgency });
    await settled();
    expect(mails()).toHaveLength(1);
    const [sent] = mails();
    expect(sent!.to).toBe('team@example.test');
    expect(sent!.text).toContain('Rao Clinic, doctor');
    expect(sent!.text).toContain('https://app.example.test/admin/support?request=r1');
    expect(sent!.text.includes('within 6 hours')).toBe(urgency === 'other_clinic');
    for (const part of ['Asha', '9876543210', 'dose']) {
      expect(`${sent!.subject} ${sent!.text}`).not.toContain(part);
    }
  });

  it('keeps the rest for one email after 9 in the morning', async () => {
    await send('q');
    await send('i', { kind: 'idea' }, OTHER);
    await send('p', { kind: 'problem' }, DESK);
    await settled();
    expect(mail).not.toHaveBeenCalled();

    const later = new Date(Date.now() + 25 * 60 * 60 * 1000);
    await tellTeamWhatIsWaiting('corr', later);
    await tellTeamWhatIsWaiting('corr', later);
    expect(mails()).toHaveLength(1);
    expect(mails()[0]!.subject).toBe('Help requests today: 3');
    expect(mails()[0]!.text).toContain('- An idea: A clinic with no name yet');
    expect(mails()[0]!.text).not.toContain('Asha');
  });

  it('leaves out what was already opened, and says how many crashes came in', async () => {
    await send('q');
    await desk.openSupportRequest('q', ADMIN, 'corr');
    const old = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    tables.support_bugs = [
      { ...DEFAULTS.support_bugs!(), id: 'c1', source: 'crash', opened_at: old },
      { ...DEFAULTS.support_bugs!(), id: 'c2', source: 'crash', opened_at: old },
    ];
    const later = new Date(Date.now() + 25 * 60 * 60 * 1000);
    await tellTeamWhatIsWaiting('corr', later);
    await tellTeamWhatIsWaiting('corr', later);
    expect(mails()).toHaveLength(1);
    expect(mails()[0]!.subject).toBe('Help requests today: 2');
    expect(mails()[0]!.text).toContain('2 crashes');
  });

  it.each(['is refused', 'breaks'])('tries again when the email %s', async (how) => {
    if (how === 'breaks') mail.mockRejectedValueOnce(new Error(SECRET));
    else mail.mockResolvedValueOnce(false);
    await send('r1', { kind: 'person' });
    await settled();
    expect(requests()[0]!.owner_told_at).toBeNull();
    await tellTeamWhatIsWaiting('corr');
    expect(mail).toHaveBeenCalledTimes(2);
    expect(requests()[0]!.owner_told_at).not.toBeNull();
    expect(JSON.stringify(jest.mocked(logger.error).mock.calls)).not.toContain('Asha');
  });

  it('starts a new day at 9 in the morning in India', () => {
    const at = (iso: string) => lastSummaryTime(new Date(iso)).toISOString();
    expect(at('2026-12-23T03:29:00Z')).toBe('2026-12-22T03:30:00.000Z');
    expect(at('2026-12-23T03:31:00Z')).toBe('2026-12-23T03:30:00.000Z');
  });
});

describe('answering', () => {
  it('goes from Sent to Seen to Done, and the answer is new until it is read', async () => {
    const mine = async () => (await clinic.listOwnSupportRequests(DOCTOR, 'corr')).requests[0]!;
    await send('r1');
    expect(await mine()).toMatchObject({ status: 'sent', unread: false });
    await desk.openSupportRequest('r1', ADMIN, 'corr');
    expect((await mine()).status).toBe('seen');
    await desk.answerSupportRequest('r1', { id: 'm1', text: 'Press Save.' }, ADMIN, 'corr');
    await desk.answerSupportRequest('r1', { id: 'm1', text: 'Press Save.' }, ADMIN, 'corr');
    await settled();
    expect(await mine()).toMatchObject({ unread: true, messages: [{ text: 'Press Save.' }] });
    await desk.setSupportRequestDone('r1', true, ADMIN, 'corr');
    expect((await mine()).status).toBe('done');

    expect(mails()).toHaveLength(1);
    expect(mails()[0]).toMatchObject({ to: 'doctor-1@example.test' });
    expect(mails()[0]!.text).toContain('Press Save.');
    expect(mails()[0]!.text).toContain('/dashboard#help');
    expect(mails()[0]!.text).not.toContain('Asha');

    await new Promise((done) => setTimeout(done, 20));
    expect((await clinic.markSupportRepliesRead(DOCTOR, 'corr')).requests[0]!.unread).toBe(false);
  });

  it('sends the front desk to its own page', async () => {
    await send('r1', {}, DESK);
    await desk.answerSupportRequest('r1', { id: 'm1', text: 'Yes.' }, ADMIN, 'corr');
    await settled();
    expect(mails()[0]!.to).toBe('desk-1@example.test');
    expect(mails()[0]!.text).toContain('/desk#help');
  });

  it('comes back as new when the clinic writes again', async () => {
    await send('r1', { kind: 'complaint' });
    await settled();
    await desk.openSupportRequest('r1', ADMIN, 'corr');
    await desk.setSupportRequestDone('r1', true, ADMIN, 'corr');
    const again = await clinic.addToSupportRequest('r1', { id: 'm', text: SECRET }, DOCTOR, 'corr');
    await settled();
    expect(again.status).toBe('sent');
    expect(mail).toHaveBeenCalledTimes(2);
    expect((await desk.listSupportDesk('open', ADMIN, 'corr')).requests).toHaveLength(1);
  });
});

describe('bugs', () => {
  const makeBug = async (id: string) =>
    (await desk.setSupportRequestBug(id, { title: 'Save does nothing', details: '' }, ADMIN, 'corr'))
      .bugId!;

  it('holds several clinics, and tells each of them once when it is fixed', async () => {
    await send('a', { kind: 'problem' });
    await send('b', { kind: 'problem' }, OTHER);
    await send('c', { kind: 'problem' }, DESK);
    const bugId = await makeBug('a');
    await desk.setSupportRequestBug('b', { bugId }, ADMIN, 'corr');
    await desk.setSupportRequestBug('c', { bugId }, ADMIN, 'corr');

    const [bug] = (await desk.listSupportDesk('open', ADMIN, 'corr')).bugs;
    expect(bug).toMatchObject({ title: 'Save does nothing', clinics: 2, fixed: false });
    expect(JSON.stringify(bug)).not.toContain('Asha');

    expect(await desk.setSupportBugFixed(bugId, true, ADMIN, 'corr')).toEqual({ told: 3 });
    expect(await desk.setSupportBugFixed(bugId, true, ADMIN, 'corr')).toEqual({ told: 0 });
    await settled();
    expect(
      mails()
        .map(({ to }) => to)
        .sort()
    ).toEqual(['desk-1@example.test', 'doctor-1@example.test', 'doctor-2@example.test']);
    const open = await desk.listSupportDesk('open', ADMIN, 'corr');
    expect(open).toEqual({ requests: [], bugs: [] });
    const done = await desk.listSupportDesk('done', ADMIN, 'corr');
    expect(done.requests).toHaveLength(3);
    expect(done.bugs[0]).toMatchObject({ fixed: true, clinics: 2 });
  });

  it('takes no new report once it is fixed', async () => {
    await send('a', { kind: 'problem' });
    await send('b', { kind: 'problem' }, OTHER);
    const bugId = await makeBug('a');
    await desk.setSupportBugFixed(bugId, true, ADMIN, 'corr');
    await expect(
      desk.setSupportRequestBug('b', { bugId }, ADMIN, 'corr')
    ).rejects.toMatchObject({ name: 'ConflictError' });
    await expect(
      desk.setSupportRequestBug('b', { bugId: 'nothing' }, ADMIN, 'corr')
    ).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});

describe('keeping and deleting', () => {
  const monthsAgo = (months: number) => {
    const date = new Date();
    date.setMonth(date.getMonth() - months);
    return date.toISOString();
  };

  it('deletes what was done over a year ago and what a deleted account left', async () => {
    for (const id of ['open', 'recent', 'old', 'gone']) await send(id);
    Object.assign(requests()[1]!, { done_at: monthsAgo(11) });
    Object.assign(requests()[2]!, { done_at: monthsAgo(13) });
    Object.assign(requests()[3]!, { doctor_id: null, sent_by: null });
    files.set('old', 'image/jpeg');
    files.set('recent', 'image/jpeg');

    storageFails = true;
    await expect(deleteOldSupportRequests('corr')).rejects.toThrow();
    expect(requests()).toHaveLength(4);

    storageFails = false;
    expect(await deleteOldSupportRequests('corr')).toBe(2);
    expect(requests().map(({ id }) => id)).toEqual(['open', 'recent']);
    expect([...files.keys()]).toEqual(['recent']);
    expect(await deleteOldSupportRequests('corr')).toBe(0);
  });

  it('never puts the words in the audit log or the logs', async () => {
    await send('r1', { kind: 'person' });
    await clinic.addToSupportRequest('r1', { id: 'm', text: SECRET }, DOCTOR, 'corr');
    await desk.answerSupportRequest('r1', { id: 'm2', text: SECRET }, ADMIN, 'corr');
    await settled();
    const kept = JSON.stringify([
      jest.mocked(logDataModification).mock.calls,
      jest.mocked(logAuditEvent).mock.calls,
      jest.mocked(logger.error).mock.calls,
      jest.mocked(logger.warn).mock.calls,
      jest.mocked(logger.info).mock.calls,
    ]);
    expect(kept).not.toContain('Asha');
  });
});
