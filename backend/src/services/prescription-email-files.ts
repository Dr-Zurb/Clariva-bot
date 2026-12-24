/**
 * The guides and files a doctor gave at a visit, ready to attach to the
 * prescription email. Never log a file's name or link.
 */

import type { EmailAttachment } from '../config/email';
import { logger } from '../config/logger';
import { listAdviceHandoutsForPublicShare } from './prescription-attachment-service';
import { listHandoutsForRxLink } from './prescription-handout-service';

/** Gmail refuses an email over 25 MB, and files grow by a third inside one. */
const FILES_MAX_BYTES = 15 * 1024 * 1024;
const READ_TIMEOUT_MS = 20_000;

/** Only what opens from an email. Videos are too large, and a pasted link is not a file. */
const EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface PrescriptionEmailFiles {
  attachments: EmailAttachment[];
  /** How many could not be attached: videos, pasted links, unreadable or too large files. */
  leftOut: number;
}

function fileNameFor(label: string, extension: string): string {
  // eslint-disable-next-line no-control-regex
  const name = label.replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'File';
  const hasExtension = new RegExp(`\\.${extension === 'jpg' ? 'jpe?g' : extension}$`, 'i').test(name);
  return hasExtension ? name : `${name}.${extension}`;
}

/** The file, or null when it cannot be read or does not fit. */
async function readFile(url: string, roomLeft: number): Promise<Buffer | null> {
  const res = await fetch(url, { signal: AbortSignal.timeout(READ_TIMEOUT_MS) });
  if (!res.ok || Number(res.headers.get('content-length')) > roomLeft) {
    await res.body?.cancel();
    return null;
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  return bytes.length <= roomLeft ? bytes : null;
}

/** Never throws: the prescription must go out even when a file cannot. */
export async function loadPrescriptionEmailFiles(
  prescriptionId: string,
  correlationId: string
): Promise<PrescriptionEmailFiles> {
  const failed = (error: unknown): null => {
    logger.warn(
      {
        correlationId,
        prescriptionId,
        error: error instanceof Error ? error.name : 'unknown',
      },
      'A file was left out of the prescription email'
    );
    return null;
  };

  const lists = await Promise.all([
    listHandoutsForRxLink(prescriptionId, correlationId).catch(failed),
    listAdviceHandoutsForPublicShare(prescriptionId, correlationId).catch(failed),
  ]);

  const attachments: EmailAttachment[] = [];
  let leftOut = 0;
  let roomLeft = FILES_MAX_BYTES;
  // One at a time, so what is already attached decides whether the next one fits.
  for (const file of lists.flatMap((list) => list ?? [])) {
    const extension = EXTENSIONS[file.file_type];
    const content = extension ? await readFile(file.download_url, roomLeft).catch(failed) : null;
    if (!content) {
      leftOut += 1;
      continue;
    }
    roomLeft -= content.length;
    attachments.push({
      filename: fileNameFor(file.label, extension!),
      content,
      contentType: file.file_type,
    });
  }
  return { attachments, leftOut };
}
