/**
 * One email when a review line has sat unread for 10 minutes.
 * At most one email per card per person per hour.
 * The letter names nothing from the card.
 */

import { editorPowersFromStored } from '../auth/editor-powers';
import { EDITOR_ROLE } from '../auth/staff-roles';
import { sendEmail } from '../config/email';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { getSupabaseAdminClient } from '../config/database';
import { getDoctorEmail } from './notification-service';

const UNREAD_MS = 10 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const PING_MS = 24 * 60 * 60 * 1000;

const CANDIDATE_COLUMNS = [
  'id',
  'doctor_id',
  'editor_staff_id',
  'stage',
  'handoff',
  'deleted_at',
  'social_card_turns(writer, created_at)',
  'social_card_reads(reader, read_at, notified_at)',
  'clinic_staff!editor_staff_id(staff_user_id, role, status, capabilities)',
].join(', ');

type TurnStamp = { writer?: string | null; created_at?: string | null };
type ReadStamp = {
  reader?: string | null;
  read_at?: string | null;
  notified_at?: string | null;
};
type StaffStamp = {
  staff_user_id?: string | null;
  role?: string | null;
  status?: string | null;
  capabilities?: unknown;
};

export type NudgeCardRow = {
  id: string;
  doctor_id: string;
  editor_staff_id?: string | null;
  stage?: string | null;
  handoff?: string | null;
  deleted_at?: string | null;
  social_card_turns?: TurnStamp[] | TurnStamp | null;
  social_card_reads?: ReadStamp[] | ReadStamp | null;
  clinic_staff?: StaffStamp | StaffStamp[] | null;
};

export type NudgeTarget = {
  cardId: string;
  doctorId: string;
  reader: 'doctor' | 'editor';
  staffUserId: string;
  lineAt: string;
  readAt: string | null;
};

function asList<T>(value: T[] | T | null | undefined): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function side(writer: string | null | undefined): 'doctor' | 'editor' {
  return writer === 'editor' ? 'editor' : 'doctor';
}

function canCut(capabilities: unknown): boolean {
  const stored = Array.isArray(capabilities) ? capabilities : null;
  return editorPowersFromStored(stored).includes('cut');
}

/** Who should hear about an unread line. The row’s words are not read. */
export function nudgeTargets(rows: readonly NudgeCardRow[], now: number): NudgeTarget[] {
  const targets: NudgeTarget[] = [];
  for (const row of rows) {
    if (row.deleted_at || row.stage !== 'making' || row.handoff !== 'with_editor') continue;
    if (!row.editor_staff_id || !row.id || !row.doctor_id) continue;
    const staff = asList(row.clinic_staff)[0];
    if (!staff || staff.role !== EDITOR_ROLE || staff.status !== 'active' || !staff.staff_user_id) {
      continue;
    }
    if (!canCut(staff.capabilities)) continue;
    const turns = asList(row.social_card_turns);
    const reads = asList(row.social_card_reads);
    for (const reader of ['doctor', 'editor'] as const) {
      const read = reads.find((item) => item.reader === reader);
      const cutoff = read?.read_at ? new Date(read.read_at).getTime() : null;
      const other = reader === 'doctor' ? 'editor' : 'doctor';
      const unread = turns
        .filter((turn) => side(turn.writer) === other)
        .map((turn) => new Date(turn.created_at ?? 0).getTime())
        .filter((at) => !Number.isNaN(at) && (cutoff == null || at > cutoff))
        .sort((left, right) => left - right);
      const oldest = unread[0];
      if (oldest == null || now - oldest < UNREAD_MS) continue;
      const notified = read?.notified_at ? new Date(read.notified_at).getTime() : null;
      if (notified != null && !Number.isNaN(notified)) {
        if (notified >= oldest) continue;
        if (now - notified < HOUR_MS) continue;
      }
      targets.push({
        cardId: row.id,
        doctorId: row.doctor_id,
        reader,
        staffUserId: staff.staff_user_id,
        lineAt: new Date(oldest).toISOString(),
        readAt: read?.read_at ?? null,
      });
    }
  }
  return targets;
}

/** A sign-in link and one sentence. No title, no name, and no line. */
export function nudgeLetter(
  reader: 'doctor' | 'editor',
  cardId: string,
  origin: string | null
): { subject: string; text: string } {
  const path =
    reader === 'doctor'
      ? `/dashboard/social?card=${encodeURIComponent(cardId)}`
      : `/editor/${encodeURIComponent(cardId)}`;
  const root = origin?.replace(/\/$/, '') ?? '';
  const link = root ? `${root}${path}` : path;
  return {
    subject: 'A new note on a content card',
    text: `There is a new note on a content card in Halo Aid.\n\nSign in to read it: ${link}`,
  };
}

async function staffEmail(staffUserId: string): Promise<string | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  try {
    const { data, error } = await admin.auth.admin.getUserById(staffUserId);
    if (error || !data?.user?.email) return null;
    return data.user.email;
  } catch {
    return null;
  }
}

async function markNotified(target: NudgeTarget, now: number): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  if (!admin) return false;
  const stamp = new Date(now).toISOString();
  if (target.readAt) {
    const { error } = await admin
      .from('social_card_reads')
      .update({ notified_at: stamp, updated_at: stamp })
      .eq('card_id', target.cardId)
      .eq('reader', target.reader);
    return !error;
  }
  const readAt = new Date(new Date(target.lineAt).getTime() - 1).toISOString();
  const { error } = await admin.from('social_card_reads').insert({
    card_id: target.cardId,
    doctor_id: target.doctorId,
    reader: target.reader,
    read_at: readAt,
    notified_at: stamp,
    updated_at: stamp,
  });
  return !error;
}

async function clearOldCardPings(
  admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  now: number,
  correlationId: string
): Promise<void> {
  try {
    const cutoff = new Date(now - PING_MS).toISOString();
    const removed = await admin.from('social_card_pings').delete().lt('created_at', cutoff);
    const error = (removed as { error?: { code?: string } | null }).error;
    if (error) {
      logger.warn({ correlationId, errorCode: error.code }, 'social card nudge: ping clear failed');
    }
  } catch {
    logger.warn({ correlationId }, 'social card nudge: ping clear failed');
  }
}

export async function runSocialCardNudgeJob(
  correlationId: string,
  now = Date.now()
): Promise<{ sent: number }> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    logger.error({ correlationId }, 'social card nudge: no admin client');
    return { sent: 0 };
  }
  await clearOldCardPings(admin, now, correlationId);
  const listed = await admin
    .from('social_cards')
    .select(CANDIDATE_COLUMNS)
    .eq('stage', 'making')
    .eq('handoff', 'with_editor')
    .is('deleted_at', null)
    .not('editor_staff_id', 'is', null);
  if (listed.error) {
    logger.warn({ correlationId, errorCode: listed.error.code }, 'social card nudge: scan failed');
    return { sent: 0 };
  }
  const targets = nudgeTargets((listed.data ?? []) as unknown as NudgeCardRow[], now);
  let sent = 0;
  for (const target of targets) {
    const to =
      target.reader === 'doctor'
        ? await getDoctorEmail(target.doctorId, correlationId)
        : await staffEmail(target.staffUserId);
    if (!to) continue;
    const letter = nudgeLetter(target.reader, target.cardId, env.FRONTEND_URL ?? null);
    const ok = await sendEmail(to, letter.subject, letter.text, correlationId);
    if (!ok) continue;
    const marked = await markNotified(target, now);
    if (marked) sent += 1;
  }
  if (sent > 0) {
    logger.info({ correlationId, sent }, 'social card nudge: sent');
  }
  return { sent };
}
