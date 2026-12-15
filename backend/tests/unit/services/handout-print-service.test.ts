/** Guides on paper: real small PDFs, put together and read back. */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/utils/audit-logger', () => ({
  logDataAccess: jest.fn(async () => undefined),
  logDataModification: jest.fn(async () => undefined),
}));
jest.mock('../../../src/services/prescription-service', () => ({
  assertPrescriptionContentWritable: jest.fn(async () => undefined),
}));
jest.mock('../../../src/services/handout-video-service', () => ({
  startPhoneCopy: jest.fn(),
  signHandoutVideo: jest.fn(),
}));
jest.mock('../../../src/services/handout-media', () => {
  const actual = jest.requireActual('../../../src/services/handout-media') as object;
  return { ...actual, makePrintPhoto: jest.fn() };
});

import { copyFile } from 'fs/promises';
import { PDFDocument } from 'pdf-lib';
import { getSupabaseAdminClient } from '../../../src/config/database';
import { logger } from '../../../src/config/logger';
import { createDoctorHandout } from '../../../src/services/doctor-handout-service';
import { removeHandouts } from '../../../src/services/doctor-handout-folder-service';
import { makePrintPhoto } from '../../../src/services/handout-media';
import { listPrintableHandouts, printHandouts } from '../../../src/services/handout-print-service';
import { giveHandouts } from '../../../src/services/prescription-handout-service';
import { HandoutFakeDb } from '../../fixtures/handout-fake-db';

const DOCTOR = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RX = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const CORR = 'corr-print';
/** One red dot, 1 by 1. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
  'base64'
);

let db: HandoutFakeDb;
let files = 0;

/** A PDF whose pages can be told apart by their width. */
async function pdf(...widths: number[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  widths.forEach((width) => doc.addPage([width, 500]));
  return Buffer.from(await doc.save());
}

async function widths(bytes: Buffer): Promise<number[]> {
  return (await PDFDocument.load(bytes)).getPages().map((page) => Math.round(page.getWidth()));
}

async function give(title: string, fileType: string, bytes: Buffer): Promise<string> {
  files += 1;
  const ending = { 'application/pdf': 'pdf', 'image/png': 'png', 'video/mp4': 'mp4' }[fileType];
  const filePath = `${DOCTOR}/${String(files).padStart(8, '0')}-0000-4000-8000-000000000000.${ending}`;
  db.files.set(filePath, bytes.length);
  db.contents.set(filePath, bytes);
  const { id } = await createDoctorHandout(
    DOCTOR,
    { title, folderId: null, source: { type: 'file', filePath, fileType } },
    CORR
  );
  await giveHandouts(RX, [id], DOCTOR, CORR);
  return id;
}

beforeEach(() => {
  db = new HandoutFakeDb();
  db.tables.prescriptions = [{ id: RX, doctor_id: DOCTOR }];
  jest.mocked(getSupabaseAdminClient).mockReturnValue(db as never);
  jest
    .mocked(makePrintPhoto)
    .mockImplementation((source, _fileType, target) => copyFile(source, target));
});

describe('printing guides', () => {
  it('lists what can go on paper, with its pages', async () => {
    await give('Diet', 'application/pdf', await pdf(300, 300));
    await give('Wound photo guide', 'image/png', PNG);
    await give('Exercise', 'video/mp4', Buffer.from('video'));
    await give('Locked', 'application/pdf', Buffer.from('not a pdf'));
    const hidden = await give('Old', 'application/pdf', await pdf(300));
    await removeHandouts(DOCTOR, { handoutIds: [hidden], folderIds: [] }, true, CORR);
    const list = await listPrintableHandouts(RX, DOCTOR, CORR);
    expect(list.map(({ title, pages }) => [title, pages])).toEqual([
      ['Diet', 2],
      ['Wound photo guide', 1],
      ['Locked', null],
    ]);
  });

  it('puts the chosen guides after the prescription, and leaves out the rest', async () => {
    const diet = await give('Diet', 'application/pdf', await pdf(301, 302));
    await give('Not chosen', 'application/pdf', await pdf(303));
    const photo = await give('Photo', 'image/png', PNG);
    const both = await printHandouts(RX, [photo, diet], DOCTOR, CORR, await pdf(200));
    expect(await widths(both)).toEqual([200, 301, 302, 595]);
    expect(await widths(await printHandouts(RX, [diet], DOCTOR, CORR))).toEqual([301, 302]);
  });

  it('still prints the prescription when a guide fails, and says that one is missing', async () => {
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const bad = await give('Locked', 'application/pdf', Buffer.from('not a pdf'));
    const good = await give('Diet', 'application/pdf', await pdf(301));
    const printed = await printHandouts(RX, [bad, good], DOCTOR, CORR, await pdf(200));
    expect(await widths(printed)).toEqual([200, 595, 301]);
  });

  it('gives back the prescription as it was when no chosen guide is on the visit', async () => {
    const rx = await pdf(200);
    expect(await printHandouts(RX, [OTHER], DOCTOR, CORR, rx)).toBe(rx);
    await expect(printHandouts(RX, [OTHER], DOCTOR, CORR)).rejects.toThrow('not found');
  });

  it('does not print the guides of another doctor', async () => {
    const id = await give('Diet', 'application/pdf', await pdf(301));
    await expect(printHandouts(RX, [id], OTHER, CORR)).rejects.toThrow('not found');
    await expect(listPrintableHandouts(RX, OTHER, CORR)).rejects.toThrow('not found');
  });
});
