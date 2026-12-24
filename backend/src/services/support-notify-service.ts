/**
 * Help requests: the emails, and the job behind them.
 *
 * The team is told at once about anything urgent, a complaint, someone who wants a
 * person, and an account matter. The rest goes in one email a day. An email to the
 * team says who and how urgent, and never what the clinic wrote.
 */

import { DateTime } from 'luxon';
import { sendEmail } from '../config/email';
import { env } from '../config/env';
import { logger } from '../config/logger';
import type { SupportKind, SupportUrgency } from '../types/support';
import { logAuditEvent } from '../utils/audit-logger';
import { InternalError } from '../utils/errors';
import {
  BUGS,
  PHOTOS,
  REQUEST_COLUMNS,
  REQUEST_RESOURCE,
  REQUESTS,
  type RequestRow,
  supportDb,
} from './support-rows';

const IST = 'Asia/Kolkata';
const SUMMARY_HOUR = 9;
/** A finished request is deleted this long after it was done. */
export const KEEP_DONE_MONTHS = 12;
const CLEANUP_BATCH = 200;

const AT_ONCE_KINDS: readonly SupportKind[] = ['complaint', 'person', 'account'];

const KIND_WORDS: Record<SupportKind, string> = {
  problem: 'Something is not working',
  question: 'A question',
  idea: 'An idea',
  complaint: 'Not happy with something',
  person: 'Wants to talk to a person',
  account: 'Account, payment or privacy',
};

const URGENCY_WORDS: Record<SupportUrgency, string> = {
  normal: 'Can wait',
  stuck: 'Stuck, and patients are waiting',
  wrong_record: 'Something wrong was saved or printed for a patient',
  other_clinic: "They can see another clinic's patients",
};

export function isAtOnce(row: Pick<RequestRow, 'kind' | 'urgency'>): boolean {
  return row.urgency !== 'normal' || AT_ONCE_KINDS.includes(row.kind);
}

function subjectFor(urgency: SupportUrgency): string {
  if (urgency === 'normal') return 'A clinic needs an answer';
  return urgency === 'stuck' ? 'URGENT: a clinic is stuck' : 'TOP URGENT: a clinic needs you now';
}

function appLink(path: string): string {
  const base = (env.FRONTEND_URL ?? env.APP_BASE_URL ?? '').replace(/\/$/, '');
  return base ? `${base}${path}` : 'Open Axolem';
}

/** Practice names by doctor. A clinic without one is simply not in the answer. */
export async function practiceNames(doctorIds: (string | null)[]): Promise<Map<string, string>> {
  const ids = [...new Set(doctorIds.filter((id): id is string => id !== null))];
  if (ids.length === 0) return new Map();
  const { data, error } = await supportDb()
    .from('doctor_settings')
    .select('doctor_id, practice_name')
    .in('doctor_id', ids);
  if (error) throw new InternalError('Could not read the practice names');
  return new Map(
    (data ?? [])
      .filter((row) => typeof row.practice_name === 'string' && row.practice_name.trim() !== '')
      .map((row) => [row.doctor_id as string, (row.practice_name as string).trim()])
  );
}

/** The person's own sign-in email, or null. */
export async function emailOf(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { data, error } = await supportDb().auth.admin.getUserById(userId);
  return error ? null : (data.user?.email ?? null);
}

async function sendToTeam(subject: string, lines: string[], correlationId: string): Promise<boolean> {
  const to = env.SUPPORT_EMAIL ?? env.DEFAULT_DOCTOR_EMAIL;
  if (!to) {
    logger.warn({ correlationId }, 'help requests: SUPPORT_EMAIL is not set, nobody was emailed');
    return false;
  }
  return sendEmail(to, subject, lines.join('\n'), correlationId);
}

/**
 * Marks rows as told first, so two runs cannot both send, and takes the mark back
 * when the email does not go.
 */
async function claimAndSend<T extends { id: string }>(
  table: string,
  ids: string[],
  columns: string,
  send: (rows: T[]) => Promise<boolean>
): Promise<void> {
  if (ids.length === 0) return;
  const { data, error } = await supportDb()
    .from(table)
    .update({ owner_told_at: new Date().toISOString() })
    .in('id', ids)
    .is('owner_told_at', null)
    .select(columns);
  if (error) throw new InternalError('Could not mark help requests as told');
  const rows = (data ?? []) as unknown as T[];
  if (rows.length === 0) return;
  const sent = await send(rows).catch(() => false);
  if (sent) return;
  const back = await supportDb()
    .from(table)
    .update({ owner_told_at: null })
    .in(
      'id',
      rows.map((row) => row.id)
    );
  if (back.error) throw new InternalError('Could not mark help requests as still to tell');
}

async function sendAtOnce(row: RequestRow, correlationId: string): Promise<boolean> {
  const practice = (await practiceNames([row.doctor_id])).get(row.doctor_id ?? '');
  return sendToTeam(
    subjectFor(row.urgency),
    [
      `Who: ${practice ?? 'A clinic with no name yet'}, ${row.from_desk ? 'front desk' : 'doctor'}`,
      `About: ${KIND_WORDS[row.kind]}`,
      `How bad: ${URGENCY_WORDS[row.urgency]}`,
      ...(row.urgency === 'other_clinic'
        ? ['', 'This may be a data incident. Some have to be reported within 6 hours. See SECURITY.md.']
        : []),
      '',
      `Read and answer it: ${appLink(`/admin/support?request=${row.id}`)}`,
      '',
      'What they wrote is only in the app, because it can hold patient details.',
    ],
    correlationId
  );
}

/** Emails the team now if this request should not wait. Never throws. */
export async function tellTeam(id: string, correlationId: string): Promise<void> {
  try {
    const { data, error } = await supportDb()
      .from(REQUESTS)
      .select('id, kind, urgency')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new InternalError('Could not read the help request');
    if (!data || !isAtOnce(data as Pick<RequestRow, 'kind' | 'urgency'>)) return;
    await claimAndSend<RequestRow>(REQUESTS, [id], REQUEST_COLUMNS, ([row]) =>
      sendAtOnce(row!, correlationId)
    );
  } catch (err) {
    logger.error(
      { correlationId, err: err instanceof Error ? err.message : 'unknown' },
      'help requests: could not tell the team'
    );
  }
}

/** Tells the person who asked that there is an answer. The answer is the team's own words. */
export async function emailAnswer(
  row: Pick<RequestRow, 'sent_by' | 'from_desk'>,
  answer: string,
  correlationId: string
): Promise<void> {
  const to = await emailOf(row.sent_by);
  if (!to) return;
  await sendEmail(
    to,
    'Axolem answered your help request',
    [
      answer,
      '',
      `See it in the app: ${appLink(row.from_desk ? '/desk#help' : '/dashboard#help')}`,
      '',
      'To write back, use Help in the app. Nobody reads replies to this email.',
    ].join('\n'),
    correlationId
  );
}

/** The last 9 in the morning, in India. */
export function lastSummaryTime(now: Date): Date {
  const local = DateTime.fromJSDate(now, { zone: IST });
  const today = local.set({ hour: SUMMARY_HOUR, minute: 0, second: 0, millisecond: 0 });
  return (local < today ? today.minus({ days: 1 }) : today).toJSDate();
}

const count = (number: number, one: string, many: string): string =>
  `${number} ${number === 1 ? one : many}`;

async function sendSummary(
  requests: RequestRow[],
  crashes: number,
  correlationId: string
): Promise<boolean> {
  const names = await practiceNames(requests.map((row) => row.doctor_id));
  const lines = requests.map(
    (row) =>
      `- ${KIND_WORDS[row.kind]}: ${names.get(row.doctor_id ?? '') ?? 'A clinic with no name yet'}`
  );
  if (crashes > 0) {
    lines.push(`- The app reported ${count(crashes, 'crash', 'crashes')} by itself`);
  }
  return sendToTeam(
    `Help requests today: ${requests.length + crashes}`,
    [...lines, '', `Read and answer them: ${appLink('/admin/support')}`],
    correlationId
  );
}

/** Tells the team what is still untold: urgent ones now, the rest once a day. */
export async function tellTeamWhatIsWaiting(correlationId: string, now = new Date()): Promise<void> {
  const { data, error } = await supportDb()
    .from(REQUESTS)
    .select(REQUEST_COLUMNS)
    .is('owner_told_at', null)
    .is('seen_at', null)
    .is('done_at', null)
    .order('asked_at')
    .limit(CLEANUP_BATCH);
  if (error) throw new InternalError('Could not read the waiting help requests');
  const waiting = (data ?? []) as unknown as RequestRow[];
  for (const row of waiting.filter(isAtOnce)) await tellTeam(row.id, correlationId);

  const before = lastSummaryTime(now);
  const due = waiting.filter((row) => !isAtOnce(row) && Date.parse(row.asked_at) < before.getTime());
  const crashes = await supportDb()
    .from(BUGS)
    .select('id')
    .eq('source', 'crash')
    .is('owner_told_at', null)
    .is('fixed_at', null)
    .lt('opened_at', before.toISOString())
    .limit(CLEANUP_BATCH);
  if (crashes.error) throw new InternalError('Could not read the new crashes');
  const crashIds = (crashes.data ?? []).map((row) => row.id as string);

  if (due.length > 0) {
    await claimAndSend<RequestRow>(
      REQUESTS,
      due.map((row) => row.id),
      REQUEST_COLUMNS,
      async (rows) => {
        const sent = await sendSummary(rows, crashIds.length, correlationId);
        if (sent && crashIds.length > 0) {
          await claimAndSend(BUGS, crashIds, 'id', async () => true);
        }
        return sent;
      }
    );
  } else {
    await claimAndSend(BUGS, crashIds, 'id', (rows) =>
      sendSummary([], rows.length, correlationId)
    );
  }
}

/**
 * Deletes requests done over a year ago, and those of a deleted account, photo and
 * all. Gives how many.
 */
export async function deleteOldSupportRequests(
  correlationId: string,
  now = new Date()
): Promise<number> {
  const cutoff = DateTime.fromJSDate(now).minus({ months: KEEP_DONE_MONTHS }).toUTC().toISO();
  const { data, error } = await supportDb()
    .from(REQUESTS)
    .select('id')
    .or(`doctor_id.is.null,done_at.lt.${cutoff}`)
    .limit(CLEANUP_BATCH);
  if (error) throw new InternalError('Could not read the old help requests');
  const ids = (data ?? []).map((row) => row.id as string);
  if (ids.length === 0) return 0;

  // The photos go first. If that fails, the rows stay and the next run tries again.
  const photos = await supportDb().storage.from(PHOTOS).remove(ids);
  if (photos.error) throw new InternalError('Could not delete old help photos');
  const gone = await supportDb().from(REQUESTS).delete().in('id', ids);
  if (gone.error) throw new InternalError('Could not delete old help requests');
  await logAuditEvent({
    correlationId,
    action: `delete_${REQUEST_RESOURCE}`,
    resourceType: REQUEST_RESOURCE,
    status: 'success',
    metadata: { count: ids.length },
  });
  return ids.length;
}
