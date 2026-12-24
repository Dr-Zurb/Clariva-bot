/**
 * Help requests, the Axolem team's side: the list, one request, answering it, and
 * the bugs that requests are put under. Admin routes only.
 */

import { randomUUID } from 'crypto';
import type {
  DeskBug,
  DeskRequest,
  DeskRequestDetail,
} from '../types/support';
import { logDataAccess, logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { ConflictError, NotFoundError } from '../utils/errors';
import { emailAnswer, emailOf, practiceNames } from './support-notify-service';
import {
  BUG_RESOURCE,
  BUGS,
  MESSAGES,
  messagesOf,
  PHOTOS,
  REQUEST_COLUMNS,
  REQUEST_RESOURCE,
  REQUEST_WITH_MESSAGES,
  REQUESTS,
  type RequestRow,
  statusOf,
  supportDb,
} from './support-rows';

const OPEN_MAX = 500;
const DONE_MAX = 100;
/** Long enough to look at a photo. Opening the request again makes a new link. */
const PHOTO_LINK_SECONDS = 10 * 60;
export const FIXED_MESSAGE =
  'This is fixed now. Please try again, and write back here if it still happens.';

interface BugRow {
  id: string;
  title: string;
  details: string;
  source: 'person' | 'crash';
  screen: string | null;
  error_kind: string | null;
  place: string | null;
  app_version: string | null;
  times: number;
  last_seen_at: string | null;
  opened_at: string;
  fixed_at: string | null;
}

const BUG_COLUMNS =
  'id, title, details, source, screen, error_kind, place, app_version, times, last_seen_at, opened_at, fixed_at';

function forTeam(row: RequestRow, practices: Map<string, string>): DeskRequest {
  return {
    id: row.id,
    kind: row.kind,
    urgency: row.urgency,
    text: row.body,
    screen: row.screen,
    device: row.device,
    version: row.app_version,
    hasPhoto: row.has_photo,
    status: statusOf(row),
    practice: practices.get(row.doctor_id ?? '') ?? null,
    fromDesk: row.from_desk,
    createdAt: row.created_at,
    askedAt: row.asked_at,
    bugId: row.bug_id,
  };
}

type ReportRow = Pick<RequestRow, 'bug_id' | 'doctor_id' | 'screen' | 'device' | 'app_version'>;

function bugForTeam(row: BugRow, reports: ReportRow[]): DeskBug {
  const mine = reports.filter((report) => report.bug_id === row.id);
  const places = new Map(
    mine.map(({ screen, device, app_version: version }) => [
      `${screen}|${device}|${version}`,
      { screen, device, version },
    ])
  );
  return {
    id: row.id,
    title: row.title,
    details: row.details,
    source: row.source,
    screen: row.screen,
    errorKind: row.error_kind,
    place: row.place,
    version: row.app_version,
    times: row.times,
    lastSeenAt: row.last_seen_at,
    openedAt: row.opened_at,
    fixed: row.fixed_at !== null,
    clinics: new Set(mine.map((report) => report.doctor_id)).size,
    seenOn: [...places.values()],
  };
}

async function readRequest(id: string, correlationId: string): Promise<RequestRow> {
  const { data, error } = await supportDb()
    .from(REQUESTS)
    .select(REQUEST_WITH_MESSAGES)
    .eq('id', id)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('This request is no longer there');
  return data as unknown as RequestRow;
}

async function readBug(id: string, correlationId: string): Promise<BugRow> {
  const { data, error } = await supportDb()
    .from(BUGS)
    .select(BUG_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('This bug is no longer there');
  return data as unknown as BugRow;
}

async function changeRequest(
  id: string,
  change: Partial<Pick<RequestRow, 'seen_at' | 'done_at' | 'bug_id'>>,
  adminId: string,
  correlationId: string
): Promise<void> {
  const { error } = await supportDb().from(REQUESTS).update(change).eq('id', id);
  if (error) handleSupabaseError(error, correlationId);
  await logDataModification(
    correlationId,
    adminId,
    'update',
    REQUEST_RESOURCE,
    id,
    Object.keys(change)
  );
}

async function detailOf(id: string, correlationId: string): Promise<DeskRequestDetail> {
  const row = await readRequest(id, correlationId);
  const [practices, email, photo] = await Promise.all([
    practiceNames([row.doctor_id]),
    emailOf(row.sent_by),
    row.has_photo
      ? supportDb().storage.from(PHOTOS).createSignedUrl(id, PHOTO_LINK_SECONDS)
      : null,
  ]);
  return {
    ...forTeam(row, practices),
    email,
    photoUrl: photo?.data?.signedUrl ?? null,
    messages: messagesOf(row),
  };
}

/** Open requests with the one that has waited longest first, or the last ones done. */
export async function listSupportDesk(
  view: 'open' | 'done',
  adminId: string,
  correlationId: string
): Promise<{ requests: DeskRequest[]; bugs: DeskBug[] }> {
  const requests = supportDb().from(REQUESTS).select(REQUEST_COLUMNS);
  const bugs = supportDb().from(BUGS).select(BUG_COLUMNS);
  const [foundRequests, foundBugs] = await Promise.all([
    view === 'open'
      ? requests.is('done_at', null).order('asked_at').limit(OPEN_MAX)
      : requests.not('done_at', 'is', null).order('done_at', { ascending: false }).limit(DONE_MAX),
    view === 'open'
      ? bugs.is('fixed_at', null).order('opened_at', { ascending: false }).limit(OPEN_MAX)
      : bugs.not('fixed_at', 'is', null).order('fixed_at', { ascending: false }).limit(DONE_MAX),
  ]);
  if (foundRequests.error) handleSupabaseError(foundRequests.error, correlationId);
  if (foundBugs.error) handleSupabaseError(foundBugs.error, correlationId);
  const requestRows = (foundRequests.data ?? []) as unknown as RequestRow[];
  const bugRows = (foundBugs.data ?? []) as unknown as BugRow[];

  // Every report of a bug counts, also one that was answered by itself.
  const reports = bugRows.length
    ? await supportDb()
        .from(REQUESTS)
        .select('bug_id, doctor_id, screen, device, app_version')
        .in(
          'bug_id',
          bugRows.map((bug) => bug.id)
        )
    : null;
  if (reports?.error) handleSupabaseError(reports.error, correlationId);

  const practices = await practiceNames(requestRows.map((row) => row.doctor_id));
  await logDataAccess(correlationId, adminId, REQUEST_RESOURCE);
  return {
    requests: requestRows.map((row) => forTeam(row, practices)),
    bugs: bugRows.map((bug) =>
      bugForTeam(bug, (reports?.data ?? []) as unknown as ReportRow[])
    ),
  };
}

/** Opening a request is what makes it Seen for the clinic. */
export async function openSupportRequest(
  id: string,
  adminId: string,
  correlationId: string
): Promise<DeskRequestDetail> {
  const row = await readRequest(id, correlationId);
  if (!row.seen_at) {
    await changeRequest(id, { seen_at: new Date().toISOString() }, adminId, correlationId);
  }
  await logDataAccess(correlationId, adminId, REQUEST_RESOURCE, id);
  return detailOf(id, correlationId);
}

async function writeToClinic(
  row: Pick<RequestRow, 'id' | 'sent_by' | 'from_desk'>,
  message: { id: string; text: string },
  correlationId: string
): Promise<void> {
  const { data, error } = await supportDb()
    .from(MESSAGES)
    .upsert(
      { id: message.id, request_id: row.id, from_team: true, body: message.text },
      { onConflict: 'id', ignoreDuplicates: true }
    )
    .select('id');
  if (error) handleSupabaseError(error, correlationId);
  if (data?.length) void emailAnswer(row, message.text, correlationId);
}

export async function answerSupportRequest(
  id: string,
  message: { id: string; text: string },
  adminId: string,
  correlationId: string
): Promise<DeskRequestDetail> {
  const row = await readRequest(id, correlationId);
  await writeToClinic(row, message, correlationId);
  await logDataModification(correlationId, adminId, 'update', REQUEST_RESOURCE, id, ['messages']);
  return detailOf(id, correlationId);
}

export async function setSupportRequestDone(
  id: string,
  done: boolean,
  adminId: string,
  correlationId: string
): Promise<DeskRequestDetail> {
  await readRequest(id, correlationId);
  await changeRequest(
    id,
    { done_at: done ? new Date().toISOString() : null },
    adminId,
    correlationId
  );
  return detailOf(id, correlationId);
}

/** Puts a request under a bug that is there, under a new one, or under none. */
export async function setSupportRequestBug(
  id: string,
  bug: { bugId: string | null } | { title: string; details: string },
  adminId: string,
  correlationId: string
): Promise<DeskRequestDetail> {
  await readRequest(id, correlationId);
  let bugId: string | null;
  if ('title' in bug) {
    const { data, error } = await supportDb()
      .from(BUGS)
      .insert({ title: bug.title, details: bug.details })
      .select('id')
      .single();
    if (error || !data) handleSupabaseError(error, correlationId);
    bugId = data.id as string;
    await logDataModification(correlationId, adminId, 'create', BUG_RESOURCE, bugId);
  } else {
    bugId = bug.bugId;
    if (bugId && (await readBug(bugId, correlationId)).fixed_at) {
      throw new ConflictError('That bug is already marked fixed. Open it again first.');
    }
  }
  await changeRequest(id, { bug_id: bugId }, adminId, correlationId);
  return detailOf(id, correlationId);
}

/** Fixed: every open request under it is answered and done. Gives how many were told. */
export async function setSupportBugFixed(
  id: string,
  fixed: boolean,
  adminId: string,
  correlationId: string
): Promise<{ told: number }> {
  await readBug(id, correlationId);
  const now = new Date().toISOString();
  const { error } = await supportDb()
    .from(BUGS)
    .update(fixed ? { fixed_at: now } : { fixed_at: null, opened_at: now })
    .eq('id', id);
  if (error) handleSupabaseError(error, correlationId);
  await logDataModification(correlationId, adminId, 'update', BUG_RESOURCE, id, ['fixed_at']);
  if (!fixed) return { told: 0 };

  // Taking them as done first means pressing twice cannot tell a clinic twice.
  const { data, error: failed } = await supportDb()
    .from(REQUESTS)
    .update({ done_at: now })
    .eq('bug_id', id)
    .is('done_at', null)
    .select('id, sent_by, from_desk');
  if (failed) handleSupabaseError(failed, correlationId);
  const rows = (data ?? []) as unknown as Pick<RequestRow, 'id' | 'sent_by' | 'from_desk'>[];
  for (const row of rows) {
    await writeToClinic(row, { id: randomUUID(), text: FIXED_MESSAGE }, correlationId);
    await logDataModification(correlationId, adminId, 'update', REQUEST_RESOURCE, row.id, [
      'done_at',
      'messages',
    ]);
  }
  return { told: rows.length };
}
