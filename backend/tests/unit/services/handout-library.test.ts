/**
 * Handout library, from upload to the patient's QR page.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/config/env', () => {
  const actual = jest.requireActual('../../../src/config/env') as { env: object };
  return { ...actual, env: { ...actual.env, APP_BASE_URL: 'https://app.test/' } };
});
jest.mock('../../../src/utils/audit-logger', () => ({
  logDataAccess: jest.fn(async () => undefined),
  logDataModification: jest.fn(async () => undefined),
}));
jest.mock('../../../src/services/prescription-service', () => ({
  assertPrescriptionContentWritable: jest.fn(async () => undefined),
}));
jest.mock('../../../src/services/handout-media', () => ({
  inTempFolder: async (job: (folder: string) => Promise<unknown>) => job('/tmp'),
  makePhoneVideo: jest.fn(async () => {
    throw new Error('no converter in this test');
  }),
}));
jest.mock('../../../src/services/doctor-settings-service', () => ({
  getDoctorSettings: jest.fn(async () => ({ practice_name: 'Test Clinic' })),
}));

import { getSupabaseAdminClient } from '../../../src/config/database';
import { logger } from '../../../src/config/logger';
import * as folders from '../../../src/services/doctor-handout-folder-service';
import * as library from '../../../src/services/doctor-handout-service';
import * as visit from '../../../src/services/prescription-handout-service';
import { assertPrescriptionContentWritable } from '../../../src/services/prescription-service';
import type { DoctorHandout, HandoutFolder, HandoutSelection } from '../../../src/types/handout';
import { ConflictError } from '../../../src/utils/errors';
import { HandoutFakeDb } from '../../fixtures/handout-fake-db';

const DOCTOR = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RX = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const RX2 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const CORR = 'corr-handouts';

let db: HandoutFakeDb;

const filePath = (n: number, doctor = DOCTOR): string =>
  `${doctor}/${String(n).padStart(8, '0')}-0000-4000-8000-000000000000.pdf`;

function pdf(n: number): { type: 'file'; filePath: string; fileType: string } {
  db.files.set(filePath(n), 1000);
  return { type: 'file', filePath: filePath(n), fileType: 'application/pdf' };
}

function add(title = 'BP at home', n = 1, folderId: string | null = null): Promise<DoctorHandout> {
  return folders.addHandoutToFolder(DOCTOR, { title, folderId, source: pdf(n) }, CORR);
}

const folder = (name: string, parentId: string | null = null): Promise<HandoutFolder> =>
  folders.createHandoutFolder(DOCTOR, { name, parentId }, CORR);

const guides = (...handoutIds: string[]): HandoutSelection => ({ handoutIds, folderIds: [] });
const inFolders = (...folderIds: string[]): HandoutSelection => ({ handoutIds: [], folderIds });

/** Names in use, and where each one is kept. */
async function tree(): Promise<Record<string, string | null>> {
  const { folders: all, handouts } = await folders.getHandoutLibrary(DOCTOR, CORR);
  const nameOf = (id: string | null): string | null => all.find((f) => f.id === id)?.name ?? null;
  return Object.fromEntries([
    ...all.filter((f) => !f.removedAt).map((f) => [f.name, nameOf(f.parentId)]),
    ...handouts.filter((h) => !h.removedAt).map((h) => [h.title, nameOf(h.folderId)]),
  ]);
}

async function codeFor(prescriptionId = RX): Promise<string> {
  const print = await visit.getHandoutPrint(prescriptionId, CORR);
  return print!.url.split('/g/')[1]!;
}

beforeEach(() => {
  jest.clearAllMocks();
  db = new HandoutFakeDb();
  db.tables.prescriptions = [
    { id: RX, doctor_id: DOCTOR },
    { id: RX2, doctor_id: DOCTOR },
  ];
  jest.mocked(getSupabaseAdminClient).mockReturnValue(db as never);
});

describe('library', () => {
  it('saves a file and a video link', async () => {
    const file = await add();
    expect(file).toMatchObject({ title: 'BP at home', kind: 'pdf', version: 1, removedAt: null });

    const video = await library.createDoctorHandout(
      DOCTOR,
      { title: 'Inhaler', folderId: null, source: { type: 'link', url: 'youtu.be/jNQXAC9IVRw' } },
      CORR
    );
    expect(video).toMatchObject({
      kind: 'video',
      linkHost: 'youtu.be',
      youtubeId: 'jNQXAC9IVRw',
    });
    expect((await folders.getHandoutLibrary(DOCTOR, CORR)).handouts).toHaveLength(2);
    expect((await folders.getHandoutLibrary(OTHER, CORR)).handouts).toHaveLength(0);
  });

  it.each([
    ['another doctor’s file', filePath(9, OTHER)],
    ['a path that climbs out', `${DOCTOR}/../${OTHER}/x.pdf`],
    ['a file that was never uploaded', filePath(8)],
  ])('refuses %s', async (_name, path) => {
    db.files.set(filePath(9, OTHER), 10);
    await expect(
      library.createDoctorHandout(
        DOCTOR,
        {
          title: 'x',
          folderId: null,
          source: { type: 'file', filePath: path, fileType: 'application/pdf' },
        },
        CORR
      )
    ).rejects.toThrow(/file/i);
    expect(db.tables.doctor_handouts).toHaveLength(0);
  });

  it('refuses and deletes a file over 10 MB', async () => {
    const source = pdf(1);
    db.files.set(source.filePath, library.HANDOUT_MAX_BYTES + 1);
    await expect(
      library.createDoctorHandout(DOCTOR, { title: 'x', folderId: null, source }, CORR)
    ).rejects.toThrow('File is over 10 MB');
    expect(db.files.has(source.filePath)).toBe(false);
  });

  it('takes a larger video, and opens the copy for phones once there is one', async () => {
    const path = filePath(5).replace('.pdf', '.mov');
    const source = { type: 'file', filePath: path, fileType: 'video/quicktime' } as const;
    db.files.set(path, library.HANDOUT_VIDEO_MAX_BYTES);
    const video = await library.createDoctorHandout(
      DOCTOR,
      { title: 'Knee exercise', folderId: null, source },
      CORR
    );
    expect(video).toMatchObject({ kind: 'video', linkHost: null, youtubeId: null });
    const open = () => library.openDoctorHandout(video.id, DOCTOR, CORR);
    expect(await open()).toEqual({ url: `https://files.test/${path}` });
    const copy = path.replace('.mov', '.play.mp4');
    db.files.set(copy, 10);
    expect(await open()).toEqual({ url: `https://files.test/${copy}` });

    db.files.set(path, library.HANDOUT_VIDEO_MAX_BYTES + 1);
    await expect(library.replaceDoctorHandout(video.id, DOCTOR, source, CORR)).rejects.toThrow(
      'File is over 50 MB'
    );
  });

  it('does not let another doctor change, open or give a guide', async () => {
    const { id } = await add();
    const { id: folderId } = await folder('Heart');
    db.tables.prescriptions!.push({ id: 'other-rx', doctor_id: OTHER });
    const attempts = [
      library.renameDoctorHandout(id, OTHER, 'x', CORR),
      library.replaceDoctorHandout(id, OTHER, pdf(2), CORR),
      folders.removeHandouts(OTHER, guides(id), true, CORR),
      folders.restoreHandouts(OTHER, guides(id), CORR),
      folders.moveHandouts(OTHER, guides(id), null, CORR),
      folders.removeHandouts(OTHER, inFolders(folderId), true, CORR),
      folders.renameHandoutFolder(folderId, OTHER, 'x', CORR),
      folders.createHandoutFolder(OTHER, { name: 'x', parentId: folderId }, CORR),
      folders.addHandoutToFolder(OTHER, { title: 'x', folderId, source: pdf(3) }, CORR),
      library.openDoctorHandout(id, OTHER, CORR),
      visit.giveHandouts('other-rx', [id], OTHER, CORR),
      visit.giveHandouts(RX, [id], OTHER, CORR),
      visit.listPrescriptionHandouts(RX, OTHER, CORR),
    ];
    for (const attempt of attempts) await expect(attempt).rejects.toThrow(/not found/i);
    expect((await folders.getHandoutLibrary(DOCTOR, CORR)).handouts[0]).toMatchObject({
      title: 'BP at home',
      version: 1,
      removedAt: null,
    });
  });
});

describe('folders', () => {
  it('keeps folders inside folders, and guides in any of them', async () => {
    const knee = await folder('Knee pain');
    const exercises = await folder('Exercises', knee.id);
    const hindi = await folder('Hindi', exercises.id);
    await add('Knee bends', 1, hindi.id);
    expect(await tree()).toEqual({
      'Knee pain': null,
      Exercises: 'Knee pain',
      Hindi: 'Exercises',
      'Knee bends': 'Hindi',
    });
  });

  it('allows one name in two places, and not twice in one place', async () => {
    const knee = await folder('Knee pain');
    const back = await folder('Back pain');
    await folder('Hindi', knee.id);
    const other = await folder('Hindi', back.id);
    await expect(folder('hindi', knee.id)).rejects.toThrow('already a folder with this name');
    await expect(folders.moveHandouts(DOCTOR, inFolders(other.id), knee.id, CORR)).rejects.toThrow(
      'already a folder with this name'
    );
    await expect(folders.renameHandoutFolder(back.id, DOCTOR, 'KNEE PAIN', CORR)).rejects.toThrow(
      'already a folder with this name'
    );
  });

  it('moves guides and folders together, and back to the top level', async () => {
    const knee = await folder('Knee pain');
    const hindi = await folder('Hindi');
    const { id } = await add('Knee bends');
    const chosen = { handoutIds: [id], folderIds: [hindi.id] };
    await folders.moveHandouts(DOCTOR, chosen, knee.id, CORR);
    expect(await tree()).toMatchObject({ Hindi: 'Knee pain', 'Knee bends': 'Knee pain' });
    await folders.moveHandouts(DOCTOR, chosen, null, CORR);
    expect(await tree()).toMatchObject({ Hindi: null, 'Knee bends': null });
  });

  it('refuses to move a folder into itself or into a folder inside it', async () => {
    const a = await folder('A');
    const b = await folder('B', a.id);
    const c = await folder('C', b.id);
    for (const target of [a, b, c]) {
      await expect(folders.moveHandouts(DOCTOR, inFolders(a.id), target.id, CORR)).rejects.toThrow(
        'into itself'
      );
    }
    expect(await tree()).toEqual({ A: null, B: 'A', C: 'B' });
  });

  it('throws away a folder with all that is in it, and brings back only that', async () => {
    const knee = await folder('Knee pain');
    const hindi = await folder('Hindi', knee.id);
    await add('Knee bends', 1, hindi.id);
    const old = await add('Old sheet', 2, hindi.id);
    await add('Diet', 3);

    jest.useFakeTimers({ now: Date.UTC(2026, 11, 14), doNotFake: ['nextTick', 'setImmediate'] });
    await folders.removeHandouts(DOCTOR, guides(old.id), false, CORR);
    jest.setSystemTime(Date.UTC(2026, 11, 15));
    await folders.removeHandouts(DOCTOR, inFolders(knee.id), false, CORR);
    jest.useRealTimers();
    expect(await tree()).toEqual({ Diet: null });
    await expect(add('New', 4, hindi.id)).rejects.toThrow('Folder not found');

    await folders.restoreHandouts(DOCTOR, inFolders(knee.id), CORR);
    expect(await tree()).toEqual({
      'Knee pain': null,
      Hindi: 'Knee pain',
      'Knee bends': 'Hindi',
      Diet: null,
    });
  });

  it('gives a folder a new name when its old one was taken meanwhile', async () => {
    const first = await folder('Diet');
    await folders.removeHandouts(DOCTOR, inFolders(first.id), false, CORR);
    await folder('Diet');
    await folders.restoreHandouts(DOCTOR, inFolders(first.id), CORR);
    expect(Object.keys(await tree()).sort()).toEqual(['Diet', 'Diet (2)']);
  });

  it('hides every guide in a folder from patients, before or after it is thrown away', async () => {
    const knee = await folder('Knee pain');
    const { id } = await add('Knee bends', 1, knee.id);
    await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    const code = await codeFor();
    await folders.removeHandouts(DOCTOR, inFolders(knee.id), false, CORR);
    expect((await visit.getSharedHandouts(code, CORR)).handouts).toHaveLength(1);

    await folders.removeHandouts(DOCTOR, inFolders(knee.id), true, CORR);
    expect((await visit.getSharedHandouts(code, CORR)).handouts).toHaveLength(0);
    // Hiding must not break the link between the folder and what is in it.
    await folders.restoreHandouts(DOCTOR, inFolders(knee.id), CORR);
    expect(await tree()).toEqual({ 'Knee pain': null, 'Knee bends': 'Knee pain' });
    expect((await visit.getSharedHandouts(code, CORR)).handouts).toHaveLength(1);
  });

  it('opens the same guide for patients after it is moved and renamed', async () => {
    const { id } = await add();
    await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    const code = await codeFor();
    await folders.moveHandouts(DOCTOR, guides(id), (await folder('Heart')).id, CORR);
    await library.renameDoctorHandout(id, DOCTOR, 'Blood pressure', CORR);
    const [shown] = (await visit.getSharedHandouts(code, CORR)).handouts;
    expect(shown).toMatchObject({ id, title: 'Blood pressure' });
    expect(Object.keys(shown!)).not.toContain('folderId');
  });

  it('reads a library of more than a thousand guides', async () => {
    for (let n = 0; n < 1001; n++) {
      db.tables.doctor_handouts!.push({
        ...{ id: `g${n}`, doctor_id: DOCTOR, title: `Guide ${n}`, folder_id: null, use_count: 0 },
        ...{ last_used_at: null, removed_at: null, withdrawn_at: null },
      });
      db.tables.doctor_handout_versions!.push({
        ...{ id: `v${n}`, handout_id: `g${n}`, version: 1, source: 'link', file_path: null },
        ...{ file_type: null, link_url: 'https://a.com/', created_at: '2026-12-13' },
      });
    }
    expect((await folders.getHandoutLibrary(DOCTOR, CORR)).handouts).toHaveLength(1001);
  });
});

describe('at a visit', () => {
  it('gives several guides at once, in the order picked, and counts only new ones', async () => {
    const [a, b, c] = [await add('A', 1), await add('B', 2), await add('C', 3)];
    await visit.giveHandouts(RX, [b.id], DOCTOR, CORR);
    const given = await visit.giveHandouts(RX, [c.id, b.id, a.id], DOCTOR, CORR);
    expect(given.map((row) => row.title)).toEqual(['B', 'C', 'A']);
    const { handouts } = await folders.getHandoutLibrary(DOCTOR, CORR);
    expect(handouts.map((row) => row.useCount)).toEqual([1, 1, 1]);
  });

  it('gives none of them when one cannot be given', async () => {
    const good = await add('A', 1);
    const gone = await add('B', 2);
    await folders.removeHandouts(DOCTOR, guides(gone.id), false, CORR);
    await expect(visit.giveHandouts(RX, [good.id, gone.id], DOCTOR, CORR)).rejects.toThrow(
      'removed'
    );
    expect(await visit.listPrescriptionHandouts(RX, DOCTOR, CORR)).toEqual([]);
  });

  it('gives a guide once, counts it, and takes it back', async () => {
    const { id } = await add();
    await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    const given = await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    expect(given).toHaveLength(1);
    expect((await folders.getHandoutLibrary(DOCTOR, CORR)).handouts[0]!.useCount).toBe(1);

    await visit.takeBackHandout(RX, id, DOCTOR, CORR);
    expect(await visit.listPrescriptionHandouts(RX, DOCTOR, CORR)).toEqual([]);
  });

  it('changes nothing on a locked prescription', async () => {
    const { id } = await add();
    await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    const second = await add('Diet', 2);
    jest
      .mocked(assertPrescriptionContentWritable)
      .mockRejectedValue(new ConflictError('This prescription is locked'));
    await expect(visit.giveHandouts(RX, [second.id], DOCTOR, CORR)).rejects.toThrow('locked');
    await expect(visit.takeBackHandout(RX, id, DOCTOR, CORR)).rejects.toThrow('locked');
    jest.mocked(assertPrescriptionContentWritable).mockResolvedValue(undefined);
    expect(await visit.listPrescriptionHandouts(RX, DOCTOR, CORR)).toHaveLength(1);
  });

  it('stops at eight guides and refuses a removed one', async () => {
    for (let n = 1; n <= visit.PRESCRIPTION_HANDOUTS_MAX; n++) {
      await visit.giveHandouts(RX, [(await add(`Guide ${n}`, n)).id], DOCTOR, CORR);
    }
    const extra = await add('One more', 99);
    await expect(visit.giveHandouts(RX, [extra.id], DOCTOR, CORR)).rejects.toThrow('up to 8');
    await folders.removeHandouts(DOCTOR, guides(extra.id), false, CORR);
    await expect(visit.giveHandouts(RX2, [extra.id], DOCTOR, CORR)).rejects.toThrow('removed');
  });

  it('copies the guides to a corrected prescription, with the version given', async () => {
    const { id } = await add();
    await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    await library.replaceDoctorHandout(id, DOCTOR, pdf(2), CORR);
    await visit.copyHandoutsToRevision(RX, RX2, CORR);
    expect(await visit.openPrescriptionHandout(RX2, id, DOCTOR, CORR)).toEqual({
      url: `https://files.test/${filePath(1)}`,
    });
  });
});

describe('the QR page', () => {
  it('prints nothing without a library guide', async () => {
    expect(await visit.getHandoutPrint(RX, CORR)).toBeNull();
    expect(db.tables.handout_share_links).toHaveLength(0);
  });

  it('keeps one code per prescription when it is printed again', async () => {
    await visit.giveHandouts(RX, [(await add()).id], DOCTOR, CORR);
    const print = await visit.getHandoutPrint(RX, CORR);
    expect(print).toMatchObject({ titles: ['BP at home'] });
    expect(print!.url).toMatch(/^https:\/\/app\.test\/g\/[A-Za-z0-9]{16}$/);
    expect((await visit.getHandoutPrint(RX, CORR))!.url).toBe(print!.url);
  });

  it('still prints the prescription when the guides cannot be read', async () => {
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    jest.mocked(getSupabaseAdminClient).mockReturnValue(null);
    await expect(visit.getHandoutPrint(RX, CORR)).resolves.toBeNull();
    await expect(visit.copyHandoutsToRevision(RX, RX2, CORR)).resolves.toBeUndefined();
  });

  it('shows the newest file to patients and the old one in the visit', async () => {
    const { id } = await add();
    await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    const code = await codeFor();
    const replaced = await library.replaceDoctorHandout(id, DOCTOR, pdf(2), CORR);
    expect(replaced.version).toBe(2);

    expect(await visit.openSharedHandout(code, id, CORR)).toEqual({
      url: `https://files.test/${filePath(2)}`,
    });
    expect(await visit.openPrescriptionHandout(RX, id, DOCTOR, CORR)).toEqual({
      url: `https://files.test/${filePath(1)}`,
    });
    expect((await visit.listPrescriptionHandouts(RX, DOCTOR, CORR))[0]!.replacedSince).toBe(true);
    const page = await visit.getSharedHandouts(code, CORR);
    expect(page.handouts[0]!.updatedAt).toBe(replaced.versionAddedAt);
  });

  it('keeps a removed guide for patients, until it is hidden from them too', async () => {
    const { id } = await add();
    await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    const code = await codeFor();

    await folders.removeHandouts(DOCTOR, guides(id), false, CORR);
    expect((await visit.getSharedHandouts(code, CORR)).handouts).toHaveLength(1);

    await folders.removeHandouts(DOCTOR, guides(id), true, CORR);
    expect((await visit.getSharedHandouts(code, CORR)).handouts).toHaveLength(0);
    await expect(visit.openSharedHandout(code, id, CORR)).rejects.toThrow('not found');
    expect(await visit.getHandoutPrint(RX, CORR)).toBeNull();

    await folders.restoreHandouts(DOCTOR, guides(id), CORR);
    expect((await visit.getSharedHandouts(code, CORR)).handouts).toHaveLength(1);
  });

  it('opens only the guides of its own prescription', async () => {
    const given = await add();
    const notGiven = await add('HIV guide', 2);
    await visit.giveHandouts(RX, [given.id], DOCTOR, CORR);
    await visit.giveHandouts(RX2, [notGiven.id], DOCTOR, CORR);
    const code = await codeFor();
    await expect(visit.openSharedHandout(code, notGiven.id, CORR)).rejects.toThrow('not found');
    await expect(visit.getSharedHandouts('A'.repeat(16), CORR)).rejects.toThrow('not found');
  });

  it('returns the clinic and the guides, and nothing about the patient or the files', async () => {
    const { id } = await add();
    await visit.giveHandouts(RX, [id], DOCTOR, CORR);
    const page = await visit.getSharedHandouts(await codeFor(), CORR);
    expect(Object.keys(page).sort()).toEqual(['clinicName', 'expiresAt', 'handouts']);
    expect(Object.keys(page.handouts[0]!).sort()).toEqual([
      'id',
      'kind',
      'linkHost',
      'linkUrl',
      'title',
      'updatedAt',
      'youtubeId',
    ]);
    const months = (Date.parse(page.expiresAt) - Date.now()) / (30.4 * 24 * 3600 * 1000);
    expect(Math.round(months)).toBe(12);
  });

  it('stops after the link has expired', async () => {
    await visit.giveHandouts(RX, [(await add()).id], DOCTOR, CORR);
    const code = await codeFor();
    db.tables.handout_share_links![0]!.expires_at = '2020-01-01T00:00:00Z';
    await expect(visit.getSharedHandouts(code, CORR)).rejects.toMatchObject({ statusCode: 410 });
  });
});

describe('the private prescription link', () => {
  it('lists the newest file of each guide, and not a hidden one', async () => {
    const shown = await add();
    const hidden = await add('Old diet sheet', 3);
    await visit.giveHandouts(RX, [shown.id], DOCTOR, CORR);
    await visit.giveHandouts(RX, [hidden.id], DOCTOR, CORR);
    await library.replaceDoctorHandout(shown.id, DOCTOR, pdf(2), CORR);
    await folders.removeHandouts(DOCTOR, guides(hidden.id), true, CORR);
    expect(await visit.listHandoutsForRxLink(RX, CORR)).toEqual([
      {
        id: shown.id,
        file_type: 'application/pdf',
        label: 'BP at home',
        download_url: `https://files.test/${filePath(2)}`,
      },
    ]);
  });
});
