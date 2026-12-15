/**
 * Guides on paper, with the prescription or on their own.
 *
 * Only a PDF or a photo can be printed. The newest file is used, the same one that
 * the QR code opens. Never log a title or a file path.
 */

import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { logger } from '../config/logger';
import type { PrintableHandout } from '../types/handout';
import { logDataAccess } from '../utils/audit-logger';
import { NotFoundError } from '../utils/errors';
import { currentVersion, type HandoutVersionRow } from './doctor-handout-service';
import { inTempFolder, makePrintPhoto } from './handout-media';
import { readHandoutFile } from './handout-storage';
import { loadGivenToPatient } from './prescription-handout-service';

const A4 = { short: 595.28, long: 841.89 };
/** What most printers cannot reach, about 8 mm. */
const PHOTO_MARGIN = 24;

/** A version never changes, so its pages are counted once. Null: cannot be read. */
const pageCounts = new Map<string, number | null>();
const PAGE_COUNTS_MAX = 2000;

const isPrintable = (version: HandoutVersionRow): boolean =>
  version.file_path !== null && !version.file_type?.startsWith('video/');

const isPhoto = (version: HandoutVersionRow): boolean =>
  version.file_type?.startsWith('image/') === true;

/** Fails for a PDF with a password. */
async function openPdf(version: HandoutVersionRow): Promise<PDFDocument> {
  return PDFDocument.load(await readHandoutFile(version.file_path!), { updateMetadata: false });
}

async function countPages(version: HandoutVersionRow): Promise<number | null> {
  if (isPhoto(version)) return 1;
  const known = pageCounts.get(version.id);
  if (known !== undefined) return known;
  // Only a file that was read and cannot be used is remembered as such.
  const bytes = await readHandoutFile(version.file_path!).catch(() => undefined);
  if (!bytes) return null;
  const count = await PDFDocument.load(bytes, { updateMetadata: false }).then(
    (pdf) => pdf.getPageCount(),
    () => null
  );
  if (pageCounts.size >= PAGE_COUNTS_MAX) pageCounts.clear();
  pageCounts.set(version.id, count);
  return count;
}

async function addPhoto(target: PDFDocument, version: HandoutVersionRow): Promise<void> {
  const isJpeg = version.file_type === 'image/jpeg';
  const bytes = await inTempFolder(async (folder) => {
    const source = join(folder, 'in');
    const ready = join(folder, isJpeg ? 'out.jpg' : 'out.png');
    await writeFile(source, await readHandoutFile(version.file_path!));
    await makePrintPhoto(source, version.file_type!, ready);
    return readFile(ready);
  });
  const photo = isJpeg ? await target.embedJpg(bytes) : await target.embedPng(bytes);
  const isWide = photo.width > photo.height;
  const page = target.addPage(isWide ? [A4.long, A4.short] : [A4.short, A4.long]);
  const room = {
    width: page.getWidth() - 2 * PHOTO_MARGIN,
    height: page.getHeight() - 2 * PHOTO_MARGIN,
  };
  const size = photo.scaleToFit(room.width, room.height);
  page.drawImage(photo, {
    ...size,
    x: (page.getWidth() - size.width) / 2,
    y: (page.getHeight() - size.height) / 2,
  });
}

async function addGuide(target: PDFDocument, version: HandoutVersionRow): Promise<void> {
  if (isPhoto(version)) return addPhoto(target, version);
  const pdf = await openPdf(version);
  const pages = await target.copyPages(pdf, pdf.getPageIndices());
  pages.forEach((page) => target.addPage(page));
}

/** Takes the place of a guide that failed, so the doctor sees that one is missing. */
async function addMissingNote(target: PDFDocument): Promise<void> {
  const font = await target.embedFont(StandardFonts.Helvetica);
  target
    .addPage([A4.short, A4.long])
    .drawText('One guide could not be printed. Please open it in Handouts and print it there.', {
      x: 56,
      y: A4.long - 72,
      size: 12,
      font,
    });
}

/** The guides of this visit that can go on paper. */
export async function listPrintableHandouts(
  prescriptionId: string,
  doctorId: string,
  correlationId: string
): Promise<PrintableHandout[]> {
  const given = await loadGivenToPatient(prescriptionId, doctorId, correlationId);
  const printable = given.filter((handout) => isPrintable(currentVersion(handout)));
  const list: PrintableHandout[] = [];
  // One at a time: eight large files at once would fill the memory.
  for (const handout of printable) {
    const pages = await countPages(currentVersion(handout));
    list.push({ handoutId: handout.id, title: handout.title, pages });
  }
  return list;
}

/**
 * The chosen guides in one PDF, after the prescription when it is passed in. The
 * prescription always prints: a guide that fails becomes a page that says so.
 */
export async function printHandouts(
  prescriptionId: string,
  handoutIds: readonly string[],
  doctorId: string,
  correlationId: string,
  prescriptionPdf?: Buffer
): Promise<Buffer> {
  const given = await loadGivenToPatient(prescriptionId, doctorId, correlationId);
  const chosen = given.filter(
    (handout) => handoutIds.includes(handout.id) && isPrintable(currentVersion(handout))
  );
  if (chosen.length === 0) {
    if (prescriptionPdf) return prescriptionPdf;
    throw new NotFoundError('Handout not found');
  }
  const target = prescriptionPdf
    ? await PDFDocument.load(prescriptionPdf, { updateMetadata: false })
    : await PDFDocument.create();
  for (const handout of chosen) {
    try {
      await addGuide(target, currentVersion(handout));
    } catch {
      logger.warn({ correlationId, handoutId: handout.id }, 'A handout could not be printed');
      await addMissingNote(target);
    }
  }
  await logDataAccess(correlationId, doctorId, 'prescription_handout', prescriptionId);
  return Buffer.from(await target.save());
}
