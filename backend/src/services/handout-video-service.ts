/**
 * Videos in the handout library (migration 304).
 *
 * The file the doctor uploaded is kept. Beside it goes a smaller copy that every
 * phone can play. Until the copy is there, the original is opened, so a video can
 * be given right after the upload.
 */

import { readFile } from 'fs/promises';
import { join } from 'path';
import { logger } from '../config/logger';
import { inTempFolder, makePhoneVideo } from './handout-media';
import { handoutBucket, saveHandoutFileTo, signHandoutFile } from './handout-storage';

/** Waiting, finished, or failed since the server started. A bad file is tried once. */
const started = new Set<string>();
/** One after another, so the clinic does not slow down. */
let queue: Promise<void> = Promise.resolve();

export const phoneCopyPath = (filePath: string): string =>
  filePath.replace(/\.[a-z0-9]+$/, '.play.mp4');

async function makeCopy(filePath: string): Promise<void> {
  await inTempFolder(async (folder) => {
    const source = join(folder, 'in');
    const target = join(folder, 'out.mp4');
    await saveHandoutFileTo(filePath, source);
    await makePhoneVideo(source, target);
    const { error } = await handoutBucket().upload(
      phoneCopyPath(filePath),
      await readFile(target),
      { contentType: 'video/mp4', upsert: true }
    );
    if (error) throw new Error('The copy could not be saved');
  });
}

/** Returns at once. The promise is for tests. */
export function startPhoneCopy(filePath: string): Promise<void> {
  if (!started.has(filePath)) {
    started.add(filePath);
    queue = queue
      .then(() => makeCopy(filePath))
      // The message of a failed command has file names in it, so it is left out.
      .catch(() => logger.warn('A handout video has no phone copy; the original is used'));
  }
  return queue;
}

/** The copy, or the original while there is none. A restart can lose a copy halfway. */
export async function signHandoutVideo(filePath: string): Promise<string | null> {
  const copy = await signHandoutFile(phoneCopyPath(filePath));
  if (copy) return copy;
  void startPhoneCopy(filePath);
  return signHandoutFile(filePath);
}
