/**
 * Help requests, the clinic's side: sending one, writing more, reading the answer,
 * and the app filing its own crashes. Each person sees only what they sent.
 */

import { env } from '../config/env';
import type {
  AppCrash,
  NewSupportRequest,
  SupportRequest,
  SupportSender,
} from '../types/support';
import { logDataAccess, logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { InternalError, NotFoundError, ValidationError } from '../utils/errors';
import { pictureType } from '../utils/picture-type';
import { tellTeam } from './support-notify-service';
import {
  MESSAGES,
  messagesOf,
  PHOTOS,
  REQUEST_RESOURCE,
  REQUEST_WITH_MESSAGES,
  REQUESTS,
  type RequestRow,
  statusOf,
  supportDb,
} from './support-rows';

/** Newest first. Older ones are still kept and the team can still see them. */
const LIST_MAX = 50;

function forClinic(row: RequestRow): SupportRequest {
  const messages = messagesOf(row);
  const readAt = row.clinic_read_at ? Date.parse(row.clinic_read_at) : 0;
  return {
    id: row.id,
    kind: row.kind,
    urgency: row.urgency,
    text: row.body,
    screen: row.screen,
    hasPhoto: row.has_photo,
    status: statusOf(row),
    unread: messages.some((message) => message.fromTeam && Date.parse(message.createdAt) > readAt),
    createdAt: row.created_at,
    messages,
  };
}

async function ownRow(id: string, sender: SupportSender, correlationId: string): Promise<RequestRow> {
  const { data, error } = await supportDb()
    .from(REQUESTS)
    .select(REQUEST_WITH_MESSAGES)
    .eq('id', id)
    .eq('sent_by', sender.userId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('This request is no longer there');
  return data as unknown as RequestRow;
}

/** The requests this person sent, and the number to call when stuck, if there is one. */
export async function listOwnSupportRequests(
  sender: SupportSender,
  correlationId: string
): Promise<{ requests: SupportRequest[]; urgentPhone: string | null }> {
  const { data, error } = await supportDb()
    .from(REQUESTS)
    .select(REQUEST_WITH_MESSAGES)
    .eq('sent_by', sender.userId)
    .order('asked_at', { ascending: false })
    .limit(LIST_MAX);
  if (error) handleSupabaseError(error, correlationId);
  const requests = ((data ?? []) as unknown as RequestRow[]).map(forClinic);
  if (requests.length > 0) await logDataAccess(correlationId, sender.userId, REQUEST_RESOURCE);
  return { requests, urgentPhone: env.SUPPORT_URGENT_PHONE ?? null };
}

/** The screen makes the id, so sending twice keeps one. */
export async function sendSupportRequest(
  request: NewSupportRequest,
  sender: SupportSender,
  correlationId: string
): Promise<SupportRequest> {
  const { data, error } = await supportDb()
    .from(REQUESTS)
    .upsert(
      {
        id: request.id,
        doctor_id: sender.doctorId,
        sent_by: sender.userId,
        from_desk: sender.fromDesk,
        kind: request.kind,
        urgency: request.urgency,
        body: request.text,
        screen: request.screen,
        device: request.device,
        app_version: request.version,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    )
    .select('id');
  if (error) handleSupabaseError(error, correlationId);
  const row = await ownRow(request.id, sender, correlationId);
  if (data?.length) {
    await logDataModification(correlationId, sender.userId, 'create', REQUEST_RESOURCE, row.id);
    // The clinic does not wait for the email. The 10 minute job tries again if it fails.
    void tellTeam(row.id, correlationId);
  }
  return forClinic(row);
}

/** The clinic writes more. It comes back to the team as new, even if it was done. */
export async function addToSupportRequest(
  id: string,
  message: { id: string; text: string },
  sender: SupportSender,
  correlationId: string
): Promise<SupportRequest> {
  await ownRow(id, sender, correlationId);
  const made = await supportDb()
    .from(MESSAGES)
    .upsert(
      { id: message.id, request_id: id, from_team: false, body: message.text },
      { onConflict: 'id', ignoreDuplicates: true }
    )
    .select('id');
  if (made.error) handleSupabaseError(made.error, correlationId);
  if (made.data?.length) {
    const { error } = await supportDb()
      .from(REQUESTS)
      .update({
        asked_at: new Date().toISOString(),
        owner_told_at: null,
        seen_at: null,
        done_at: null,
      })
      .eq('id', id);
    if (error) handleSupabaseError(error, correlationId);
    await logDataModification(correlationId, sender.userId, 'update', REQUEST_RESOURCE, id, [
      'messages',
    ]);
    void tellTeam(id, correlationId);
  }
  return forClinic(await ownRow(id, sender, correlationId));
}

/** One photo for each request. Sending it again puts the new one in its place. */
export async function saveSupportPhoto(
  id: string,
  bytes: Buffer,
  sender: SupportSender,
  correlationId: string
): Promise<void> {
  const contentType = pictureType(bytes);
  if (!contentType) throw new ValidationError('That is not a picture. Use a JPEG, PNG or WebP.');
  const row = await ownRow(id, sender, correlationId);
  if (row.urgency === 'other_clinic') {
    throw new ValidationError("Please don't send a photo of another clinic's patients.");
  }
  const { error } = await supportDb()
    .storage.from(PHOTOS)
    .upload(id, bytes, { contentType, upsert: true });
  if (error) throw new InternalError('Could not keep the photo');
  const marked = await supportDb().from(REQUESTS).update({ has_photo: true }).eq('id', id);
  if (marked.error) handleSupabaseError(marked.error, correlationId);
  await logDataModification(correlationId, sender.userId, 'update', REQUEST_RESOURCE, id, [
    'photo',
  ]);
}

/** Every answer so far has been read by the person it was for. Gives the list, read after that. */
export async function markSupportRepliesRead(
  sender: SupportSender,
  correlationId: string
): Promise<Awaited<ReturnType<typeof listOwnSupportRequests>>> {
  const { error } = await supportDb()
    .from(REQUESTS)
    .update({ clinic_read_at: new Date().toISOString() })
    .eq('sent_by', sender.userId);
  if (error) handleSupabaseError(error, correlationId);
  return listOwnSupportRequests(sender, correlationId);
}

/**
 * What stays the same about a crash from one build to the next. A build changes the
 * code in a file's name, the line and column, and Next's digest.
 */
export function crashKey({ screen, kind, place }: AppCrash): string {
  const file = place?.startsWith('digest:')
    ? 'server'
    : (place ?? '').replace(/:\d+:\d+$/, '').replace(/[-.][0-9a-f]{16}(?=\.js$)/, '');
  return [screen, kind, file].join('|');
}

/** The same crash on the same screen is one row that counts up. */
export async function recordAppCrash(crash: AppCrash, correlationId: string): Promise<void> {
  const { error } = await supportDb().rpc('record_app_crash', {
    p_key: crashKey(crash),
    p_title: `${crash.kind} on ${crash.screen}`,
    p_screen: crash.screen,
    p_kind: crash.kind,
    p_place: crash.place,
    p_version: crash.version,
  });
  if (error) handleSupabaseError(error, correlationId);
}
