/**
 * My notes: pictures on a page (migration 308).
 *
 * A picture can show a patient, so it is handled as PHI: a private bucket, only
 * for the doctor who added it, never logged and never sent to an AI service.
 */

import { getSupabaseAdminClient } from '../config/database';
import { logger } from '../config/logger';
import { logDataAccess, logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { InternalError, NotFoundError, ValidationError } from '../utils/errors';

export const NOTE_PICTURES_MAX = 300;

const TABLE = 'doctor_note_pictures';
const BUCKET = 'doctor-note-pictures';
const RESOURCE = 'doctor_note_picture';
/** Long enough for a page left open. The screen asks again when it runs out. */
const LINK_SECONDS = 60 * 60;
const CLEANUP_BATCH = 200;

function admin(): NonNullable<ReturnType<typeof getSupabaseAdminClient>> {
  const client = getSupabaseAdminClient();
  if (!client) throw new InternalError('Service role client not available');
  return client;
}

/** What the file really is, from its first bytes and not from what the sender says. */
function pictureType(bytes: Buffer): string | null {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image/png';
  const isWebp =
    bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
  return isWebp ? 'image/webp' : null;
}

async function isOwn(id: string, doctorId: string, correlationId: string): Promise<boolean> {
  const { data, error } = await admin()
    .from(TABLE)
    .select('id')
    .eq('id', id)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  return data !== null;
}

/** Keeps a picture under the id the screen gave it. Sending it again is safe. */
export async function saveNotePicture(
  id: string,
  doctorId: string,
  bytes: Buffer,
  correlationId: string
): Promise<void> {
  const contentType = pictureType(bytes);
  if (!contentType) throw new ValidationError('That is not a picture. Use a JPEG, PNG or WebP.');

  if (!(await isOwn(id, doctorId, correlationId))) {
    const { count, error } = await admin()
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
      .eq('doctor_id', doctorId);
    if (error) handleSupabaseError(error, correlationId);
    if ((count ?? 0) >= NOTE_PICTURES_MAX) {
      throw new ValidationError(
        `You have ${NOTE_PICTURES_MAX} pictures. Delete some you no longer need first.`
      );
    }
    // The row comes first, so a file is never left behind that nothing knows about.
    const made = await admin()
      .from(TABLE)
      .upsert({ id, doctor_id: doctorId }, { onConflict: 'id', ignoreDuplicates: true })
      .select('id');
    if (made.error) handleSupabaseError(made.error, correlationId);
    // Another doctor's picture has this id, unless this doctor just sent it twice.
    if (made.data?.length === 0 && !(await isOwn(id, doctorId, correlationId))) {
      throw new NotFoundError('This picture is no longer there');
    }
    await logDataModification(correlationId, doctorId, 'create', RESOURCE, id);
  }

  const { error } = await admin()
    .storage.from(BUCKET)
    .upload(id, bytes, { contentType, upsert: true });
  if (error) throw new InternalError('Could not keep the picture');
}

/** A link to look at the picture. It works for an hour. */
export async function linkToNotePicture(
  id: string,
  doctorId: string,
  correlationId: string
): Promise<string> {
  const own = await isOwn(id, doctorId, correlationId);
  const link = own ? await admin().storage.from(BUCKET).createSignedUrl(id, LINK_SECONDS) : null;
  if (!link?.data) throw new NotFoundError('This picture is no longer there');
  await logDataAccess(correlationId, doctorId, RESOURCE, id);
  return link.data.signedUrl;
}

/** Deletes pictures that have been on no page for a day. Gives how many. */
export async function deleteUnusedNotePictures(correlationId: string): Promise<number> {
  const { data, error } = await admin().rpc('note_pictures_to_delete', { p_limit: CLEANUP_BATCH });
  if (error) handleSupabaseError(error, correlationId);
  const ids = (data ?? []) as string[];
  if (ids.length === 0) return 0;

  // The files go first. If that fails, the rows stay and the next run tries again.
  const files = await admin().storage.from(BUCKET).remove(ids);
  if (files.error) throw new InternalError('Could not delete unused note pictures');
  const gone = await admin().from(TABLE).delete().in('id', ids);
  if (gone.error) handleSupabaseError(gone.error, correlationId);
  logger.info({ correlationId, count: ids.length }, 'note pictures: unused ones deleted');
  return ids.length;
}
