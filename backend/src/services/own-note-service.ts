/**
 * My notes: the pages a doctor writes for themselves (migration 307).
 *
 * The writing is free text and can name a patient, so it is handled as PHI:
 * never log a title or a line, and never send them to an AI service. Only the
 * doctor who wrote a page can read or change it.
 */

import { getSupabaseAdminClient } from '../config/database';
import type {
  NewNotePage,
  NoteLine,
  NotePage,
  NotePageChange,
  NotePageSummary,
} from '../types/own-note';
import { logDataAccess, logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { ConflictError, InternalError, NotFoundError, ValidationError } from '../utils/errors';

export const NOTE_TEXT_MAX = 5000;
export const NOTE_TITLE_MAX = 80;
export const NOTE_LINES_MAX = 500;
export const NOTE_MARKS_MAX = 200;
export const NOTE_PAGES_MAX = 100;
/** The pages a doctor starts with. They can rename or delete them. */
export const STARTER_TITLES = ['Topics to study', 'Fix in clinic'];

/** The most rows the database gives at once: every named page and about three years of days. */
const LISTED_MAX = 1000;
const APPEND_TRIES = 3;

const TABLE = 'doctor_note_pages';
const RESOURCE = 'doctor_note_page';
const SUMMARY = 'id, day, title';
const PAGE = 'id, day, title, lines, version';

function admin(): NonNullable<ReturnType<typeof getSupabaseAdminClient>> {
  const client = getSupabaseAdminClient();
  if (!client) throw new InternalError('Service role client not available');
  return client;
}

/** The database can repeat the whole row in its message, and that row holds the writing. */
function fail(error: { code?: string }, correlationId: string): never {
  return handleSupabaseError({ code: error.code }, correlationId);
}

async function readPage(
  column: 'id' | 'day',
  value: string,
  doctorId: string,
  correlationId: string
): Promise<NotePage> {
  const { data, error } = await admin()
    .from(TABLE)
    .select(PAGE)
    .eq('doctor_id', doctorId)
    .eq(column, value)
    .maybeSingle();
  if (error) fail(error, correlationId);
  if (!data) throw new NotFoundError('This page is no longer there');
  return data as NotePage;
}

async function countPages(
  doctorId: string,
  correlationId: string,
  namedOnly: boolean
): Promise<number> {
  const all = admin()
    .from(TABLE)
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', doctorId);
  const { count, error } = await (namedOnly ? all.is('day', null) : all);
  if (error) fail(error, correlationId);
  return count ?? 0;
}

async function addStarterPages(doctorId: string, correlationId: string): Promise<void> {
  const now = Date.now();
  const { data, error } = await admin()
    .from(TABLE)
    .insert(
      STARTER_TITLES.map((title, i) => ({
        doctor_id: doctorId,
        title,
        // The list goes by the last change, so the first title is the newest.
        updated_at: new Date(now - i).toISOString(),
      }))
    )
    .select('id');
  if (error) fail(error, correlationId);
  await Promise.all(
    data.map(({ id }) => logDataModification(correlationId, doctorId, 'create', RESOURCE, id))
  );
}

/**
 * Today's page, made if it is not there yet, and the list of all pages: named
 * ones, last changed first, then days with writing on them, newest first.
 * The first time ever, the doctor also gets the starter pages.
 */
export async function openOwnNotes(
  doctorId: string,
  today: string,
  correlationId: string
): Promise<{ pages: NotePageSummary[]; today: NotePage }> {
  const made = await admin()
    .from(TABLE)
    .upsert(
      { doctor_id: doctorId, day: today },
      { onConflict: 'doctor_id,day', ignoreDuplicates: true }
    )
    .select('id');
  if (made.error) fail(made.error, correlationId);
  // Only the call that made the doctor's very first page adds them, so they never come back.
  if (made.data.length > 0 && (await countPages(doctorId, correlationId, false)) === 1) {
    await addStarterPages(doctorId, correlationId);
  }

  const [list, todayPage] = await Promise.all([
    admin()
      .from(TABLE)
      .select(SUMMARY)
      .eq('doctor_id', doctorId)
      .or('day.is.null,is_empty.eq.false')
      .order('day', { ascending: false, nullsFirst: true })
      .order('updated_at', { ascending: false })
      .limit(LISTED_MAX),
    readPage('day', today, doctorId, correlationId),
  ]);
  if (list.error) fail(list.error, correlationId);
  await logDataAccess(correlationId, doctorId, RESOURCE);
  return { pages: list.data as NotePageSummary[], today: todayPage };
}

export async function getNotePage(
  pageId: string,
  doctorId: string,
  correlationId: string
): Promise<NotePage> {
  const page = await readPage('id', pageId, doctorId, correlationId);
  await logDataAccess(correlationId, doctorId, RESOURCE, pageId);
  return page;
}

/** Asking again for a page that was already made gives that page back, unchanged. */
export async function createNotePage(
  doctorId: string,
  { id, title, lines }: NewNotePage,
  correlationId: string
): Promise<NotePage> {
  if ((await countPages(doctorId, correlationId, true)) >= NOTE_PAGES_MAX) {
    throw new ValidationError('You have 100 pages. Delete one you no longer need first.');
  }
  const { data, error } = await admin()
    .from(TABLE)
    .upsert({ id, doctor_id: doctorId, title, lines }, { onConflict: 'id', ignoreDuplicates: true })
    .select(PAGE)
    .maybeSingle();
  if (error) fail(error, correlationId);
  if (!data) return readPage('id', id, doctorId, correlationId);
  await logDataModification(correlationId, doctorId, 'create', RESOURCE, id);
  return data as NotePage;
}

/** Saves over the version the screen started from. A newer one on the server is a 409. */
export async function updateNotePage(
  pageId: string,
  doctorId: string,
  { version, ...change }: NotePageChange,
  correlationId: string
): Promise<NotePage> {
  const { data, error } = await admin()
    .from(TABLE)
    .update({ ...change, version: version + 1 })
    .eq('id', pageId)
    .eq('doctor_id', doctorId)
    .eq('version', version)
    .select(PAGE)
    .maybeSingle();
  if (error) fail(error, correlationId);
  if (!data) {
    await readPage('id', pageId, doctorId, correlationId);
    throw new ConflictError('This page was changed on another screen');
  }
  await logDataModification(
    correlationId,
    doctorId,
    'update',
    RESOURCE,
    pageId,
    Object.keys(change)
  );
  return data as NotePage;
}

/** Puts lines at the end of a page. Asking twice for the same line adds it once. */
export async function appendNoteLines(
  pageId: string,
  doctorId: string,
  lines: NoteLine[],
  correlationId: string
): Promise<NotePage> {
  for (let attempt = 1; ; attempt += 1) {
    const page = await readPage('id', pageId, doctorId, correlationId);
    const there = new Set(page.lines.map(({ id }) => id));
    const added = lines.filter(({ id }) => !there.has(id));
    if (added.length === 0) return page;
    if (page.lines.length + added.length > NOTE_LINES_MAX) {
      throw new ValidationError('That page is full. Start a new page.');
    }
    try {
      const change = { version: page.version, lines: [...page.lines, ...added] };
      return await updateNotePage(pageId, doctorId, change, correlationId);
    } catch (error) {
      if (!(error instanceof ConflictError) || attempt === APPEND_TRIES) throw error;
    }
  }
}

export async function deleteNotePage(
  pageId: string,
  doctorId: string,
  correlationId: string
): Promise<void> {
  const { data, error } = await admin()
    .from(TABLE)
    .delete()
    .eq('id', pageId)
    .eq('doctor_id', doctorId)
    .select('id')
    .maybeSingle();
  if (error) fail(error, correlationId);
  if (!data) throw new NotFoundError('This page is no longer there');
  await logDataModification(correlationId, doctorId, 'delete', RESOURCE, pageId);
}
