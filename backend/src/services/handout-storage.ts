/** Where the library's files are kept (migrations 302 and 304). Private. Never log a path. */

import { createWriteStream } from 'fs';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import type { ReadableStream } from 'stream/web';
import { getSupabaseAdminClient } from '../config/database';
import { InternalError } from '../utils/errors';

export const HANDOUT_BUCKET = 'doctor-handouts';
/** Long enough to read a guide that was opened and left on screen. */
const OPEN_LINK_SECONDS = 60 * 60;

export function handoutAdmin(): NonNullable<ReturnType<typeof getSupabaseAdminClient>> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  return admin;
}

export const handoutBucket = (): ReturnType<ReturnType<typeof handoutAdmin>['storage']['from']> =>
  handoutAdmin().storage.from(HANDOUT_BUCKET);

/** A fresh link to a file. Null when there is no such file. */
export async function signHandoutFile(path: string): Promise<string | null> {
  const { data, error } = await handoutBucket().createSignedUrl(path, OPEN_LINK_SECONDS);
  return error ? null : (data?.signedUrl ?? null);
}

export async function readHandoutFile(path: string): Promise<Buffer> {
  const { data, error } = await handoutBucket().download(path);
  if (error || !data) throw new InternalError('Could not read the handout');
  return Buffer.from(await data.arrayBuffer());
}

/** For a large file: goes to disk in pieces and is never whole in memory. */
export async function saveHandoutFileTo(path: string, target: string): Promise<void> {
  const url = await signHandoutFile(path);
  const res = url ? await fetch(url) : null;
  if (!res?.ok || !res.body) throw new InternalError('Could not read the handout');
  await pipeline(Readable.fromWeb(res.body as ReadableStream), createWriteStream(target));
}
