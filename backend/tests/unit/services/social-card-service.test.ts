/**
 * Social cards — soc-03.
 * Owner scope, rejected patient fields, audit ids only.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { ZodError } from 'zod';

jest.mock('../../../src/config/database', () => ({
  getSupabaseAdminClient: jest.fn(),
}));
jest.mock('../../../src/utils/audit-logger', () => ({
  logDataAccess: jest.fn().mockResolvedValue(undefined as never),
  logDataModification: jest.fn().mockResolvedValue(undefined as never),
}));
jest.mock('../../../src/services/doctor-settings-service', () => ({
  getDoctorTimezone: jest.fn().mockResolvedValue('Asia/Kolkata' as never),
}));
jest.mock('../../../src/services/playable-video', () => ({
  toPlayableMp4: jest.fn(async () => Buffer.from('mp4-bytes')),
}));

import * as database from '../../../src/config/database';
import { logDataModification } from '../../../src/utils/audit-logger';
import {
  createSocialCard,
  ensureSocialCardLink,
  findSocialCardLink,
  getSocialCardFileUrl,
  getSocialPagePath,
  listSocialCards,
  listEditorCards,
  getEditorCard,
  getEditorCardFileUrl,
  saveEditorCard,
  listEditorCardTurns,
  markEditorCardRead,
  addEditorCardTurn,
  createEditorCardStillUpload,
  createEditorCardFileUpload,
  attachEditorCardFile,
  attachSocialCardFile,
  sendSocialCardRound,
  listSocialCardTimeline,
  listEditorCardTimeline,
  orderSocialCardFrames,
  purgeBinnedSocialCard,
  recordSocialCardVisit,
  removeSocialCardFile,
  reuseSocialCard,
  updateSocialCard,
  addSocialCardTurn,
  addSocialCardChange,
  addEditorCardChange,
  rewordEditorCardChange,
  tickSocialCardChange,
  removeSocialCardChange,
  rewordSocialCardChange,
  updateSocialCardFrameMarks,
  listSocialCardTurns,
  markSocialCardRead,
  createSocialColumn,
  renameSocialColumn,
  deleteSocialColumn,
} from '../../../src/services/social-card-service';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../src/utils/errors';
import {
  addSocialCardChangeSchema,
  sendSocialCardRoundSchema,
  createSocialCardSchema,
  frameMarksSchema,
  patchSocialCardChangeSchema,
  socialCardTurnSchema,
  updateSocialCardSchema,
} from '../../../src/controllers/social-card-controller';

const mockedDb = database as jest.Mocked<typeof database>;
const mockedAudit = logDataModification as jest.MockedFunction<typeof logDataModification>;

const correlationId = 'corr-soc-03';
const doctorId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const otherDoctorId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

const row = {
  id: '11111111-1111-1111-1111-111111111111',
  doctor_id: doctorId,
  stage: 'thoughts' as const,
  title: 'Fees for a first visit',
  format: null,
  topic: null,
  words: {},
  file_path: null,
  created_at: '2026-10-11T00:00:00.000Z',
  updated_at: '2026-10-11T00:00:00.000Z',
};

function listChain(rows: unknown[]) {
  const chain = {
    select: jest.fn(),
    eq: jest.fn(),
    is: jest.fn(),
    in: jest.fn(),
    order: jest.fn(),
    then(onFulfilled: (v: { data: unknown[]; error: null }) => unknown) {
      return Promise.resolve(onFulfilled({ data: rows, error: null }));
    },
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.is.mockReturnValue(chain);
  chain.in.mockReturnValue(chain);
  chain.order.mockReturnValue(chain);
  return chain;
}

function writeChain(result: { data: unknown; error: null }) {
  const chain = {
    insert: jest.fn(),
    update: jest.fn(),
    select: jest.fn(),
    eq: jest.fn(),
    gte: jest.fn(),
    order: jest.fn(),
    limit: jest.fn(),
    delete: jest.fn(),
    upsert: jest.fn(),
    single: jest.fn().mockResolvedValue(result as never),
    maybeSingle: jest.fn().mockResolvedValue(result as never),
  };
  chain.insert.mockReturnValue(chain);
  chain.update.mockReturnValue(chain);
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.gte.mockReturnValue(chain);
  chain.order.mockReturnValue(chain);
  chain.limit.mockReturnValue(chain);
  chain.delete.mockReturnValue(chain);
  chain.upsert.mockResolvedValue({ error: null } as never);
  return chain;
}

describe('social cards', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists only the caller doctor', async () => {
    const chain = listChain([row]);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    const cards = await listSocialCards(correlationId, doctorId);

    expect(cards).toEqual([
      {
        id: row.id,
        stage: 'thoughts',
        axoaidReason: null,
        title: row.title,
        format: null,
        topic: null,
        words: {},
        hasFile: false,
        fileKind: null,
        postable: false,
        scraps: [],
        fileId: null,
        frames: [],
        links: [],
        sourceUrl: null,
        scheduledAt: null,
        makeAt: null,
        editorName: null,
        handoff: null,
        publishError: null,
        instagramUrl: null,
        visitCount: 0,
        columnId: null,
        linkCode: null,
        deletedAt: null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        unread: 0,
      },
    ]);
    expect(chain.eq).toHaveBeenCalledWith('doctor_id', doctorId);
    expect(chain.eq).not.toHaveBeenCalledWith('doctor_id', otherDoctorId);
    expect(chain.is).toHaveBeenCalledWith('deleted_at', null);
  });

  it('creates a card for the caller in a column that has no file', async () => {
    const making = { ...row, stage: 'making' as const };
    const chain = writeChain({ data: making, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    const card = await createSocialCard(
      { title: 'Fees for a first visit', stage: 'making' },
      correlationId,
      doctorId
    );

    expect(card.stage).toBe('making');
    expect(chain.insert).toHaveBeenCalledWith(
      expect.objectContaining({ doctor_id: doctorId, stage: 'making' })
    );
    const auditPayload = JSON.stringify(mockedAudit.mock.calls);
    expect(auditPayload).toContain(row.id);
    expect(auditPayload).not.toContain('Fees for a first visit');
  });

  it('rejects Ready without a file', async () => {
    await expect(
      createSocialCard({ title: 'Fees for a first visit', stage: 'ready' }, correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);
    expect(() =>
      createSocialCardSchema.parse({ title: 'Fees for a first visit', stage: 'ready' })
    ).toThrow(ZodError);
  });

  it('saves a Post without a shot list', () => {
    const parsed = createSocialCardSchema.parse({
      title: 'Fees for a first visit',
      format: 'post',
      words: { caption: 'What a first visit costs', firstComment: 'The page is here' },
    });
    expect(parsed.words?.shots).toBeUndefined();
    expect(
      createSocialCardSchema.parse({
        title: 'Fees for a first visit',
        words: { note: 'Parents keep asking when to come in' },
      }).words?.note
    ).toBe('Parents keep asking when to come in');
    expect(
      createSocialCardSchema.parse({
        title: 'Fees for a first visit',
        words: { note: 'a'.repeat(20000) },
      }).words?.note
    ).toHaveLength(20000);
    expect(() =>
      createSocialCardSchema.parse({
        title: 'Fees for a first visit',
        words: { note: 'a'.repeat(20001) },
      })
    ).toThrow(ZodError);
  });

  it('creates Ready when the file belongs to this doctor', async () => {
    const fileName = '11111111-1111-4111-8111-111111111111.jpg';
    const filePath = `${doctorId}/${fileName}`;
    const ready = { ...row, stage: 'ready' as const, file_path: filePath };
    const chain = writeChain({ data: ready, error: null });
    const list = jest.fn().mockResolvedValue({
      data: [{ name: fileName, metadata: { size: 1200 } }],
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: { from: jest.fn(() => ({ list })) },
    } as never);

    const card = await createSocialCard(
      { title: 'Fees for a first visit', stage: 'ready', filePath },
      correlationId,
      doctorId
    );

    expect(card.stage).toBe('ready');
    expect(card.hasFile).toBe(true);
    expect(chain.insert).toHaveBeenCalledWith(
      expect.objectContaining({ stage: 'ready', file_path: filePath, doctor_id: doctorId })
    );
    expect(list).toHaveBeenCalled();
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(filePath);
  });

  it('rejects a PDF on Ready and removes it', async () => {
    const fileName = '11111111-1111-4111-8111-111111111111.pdf';
    const filePath = `${doctorId}/${fileName}`;
    const list = jest.fn().mockResolvedValue({
      data: [{ name: fileName, metadata: { size: 1200 } }],
      error: null,
    } as never);
    const remove = jest.fn().mockResolvedValue({ error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(),
      storage: { from: jest.fn(() => ({ list, remove })) },
    } as never);

    await expect(
      createSocialCard({ title: 'A poster', stage: 'ready', filePath }, correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);
    expect(remove).toHaveBeenCalledWith([filePath]);
  });

  it('rejects a photo over 10 MB', async () => {
    const fileName = '11111111-1111-4111-8111-111111111111.jpg';
    const filePath = `${doctorId}/${fileName}`;
    const list = jest.fn().mockResolvedValue({
      data: [{ name: fileName, metadata: { size: 11 * 1024 * 1024 } }],
      error: null,
    } as never);
    const remove = jest.fn().mockResolvedValue({ error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(),
      storage: { from: jest.fn(() => ({ list, remove })) },
    } as never);

    await expect(
      createSocialCard({ title: 'A poster', stage: 'thoughts', filePath }, correlationId, doctorId)
    ).rejects.toThrow('Photo is over 10 MB');
    expect(remove).toHaveBeenCalledWith([filePath]);
  });

  it('rejects a GIF on Ready', async () => {
    const fileName = '11111111-1111-4111-8111-111111111111.gif';
    const filePath = `${doctorId}/${fileName}`;
    const list = jest.fn().mockResolvedValue({
      data: [{ name: fileName, metadata: { size: 1200 } }],
      error: null,
    } as never);
    const remove = jest.fn().mockResolvedValue({ error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(),
      storage: { from: jest.fn(() => ({ list, remove })) },
    } as never);

    await expect(
      createSocialCard({ title: 'A clip', stage: 'ready', filePath }, correlationId, doctorId)
    ).rejects.toThrow('Ready needs a JPEG, PNG, WebP, MP4, or MOV');
  });

  it('keeps a Word file on a thought', async () => {
    const fileName = '11111111-1111-4111-8111-111111111111.docx';
    const filePath = `${doctorId}/${fileName}`;
    const thought = { ...row, file_path: filePath };
    const chain = writeChain({ data: thought, error: null });
    const list = jest.fn().mockResolvedValue({
      data: [{ name: fileName, metadata: { size: 1200 } }],
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: { from: jest.fn(() => ({ list })) },
    } as never);

    const card = await createSocialCard(
      { title: 'A handout', stage: 'thoughts', filePath },
      correlationId,
      doctorId
    );

    expect(card.stage).toBe('thoughts');
    expect(card.fileKind).toBe('document');
  });

  it('keeps a file on a thought', async () => {
    const fileName = '11111111-1111-4111-8111-111111111111.jpg';
    const filePath = `${doctorId}/${fileName}`;
    const thought = { ...row, file_path: filePath };
    const chain = writeChain({ data: thought, error: null });
    const list = jest.fn().mockResolvedValue({
      data: [{ name: fileName, metadata: { size: 1200 } }],
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: { from: jest.fn(() => ({ list })) },
    } as never);

    const card = await createSocialCard(
      { title: 'Fees for a first visit', stage: 'thoughts', filePath },
      correlationId,
      doctorId
    );

    expect(card.stage).toBe('thoughts');
    expect(card.hasFile).toBe(true);
    expect(chain.insert).toHaveBeenCalledWith(
      expect.objectContaining({ stage: 'thoughts', file_path: filePath, doctor_id: doctorId })
    );
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(filePath);
  });

  it('moves a card out of Ready when the file is removed', async () => {
    const filePath = `${doctorId}/11111111-1111-4111-8111-111111111111.jpg`;
    const ready = { ...row, stage: 'ready' as const, file_path: filePath };
    const making = { ...row, stage: 'making' as const, file_path: null };
    const chain = writeChain({ data: null, error: null });
    chain.maybeSingle
      .mockResolvedValueOnce({ data: ready, error: null } as never)
      .mockResolvedValueOnce({ data: making, error: null } as never);
    const remove = jest.fn().mockResolvedValue({ error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: { from: jest.fn(() => ({ remove })) },
    } as never);

    const card = await removeSocialCardFile(row.id, correlationId, doctorId);

    expect(card.stage).toBe('making');
    expect(card.hasFile).toBe(false);
    expect(chain.update).toHaveBeenCalledWith({
      file_path: null,
      stage: 'making',
      scheduled_at: null,
      words: {},
    });
    expect(remove).toHaveBeenCalledWith([filePath]);
  });

  it('does not open another doctor file', async () => {
    const chain = writeChain({ data: null, error: null });
    const signed = jest.fn();
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: { from: jest.fn(() => ({ createSignedUrl: signed })) },
    } as never);

    await expect(getSocialCardFileUrl(row.id, correlationId, otherDoctorId)).rejects.toBeInstanceOf(
      NotFoundError
    );
    expect(signed).not.toHaveBeenCalled();
    expect(chain.eq).toHaveBeenCalledWith('doctor_id', otherDoctorId);
  });

  it('keeps a QuickTime file as an MP4 the browser can play', async () => {
    const mov = `${doctorId}/${row.id}/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.mov`;
    const chain = writeChain({ data: { ...row, file_path: mov }, error: null });
    const download = jest.fn().mockResolvedValue({
      data: { arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer },
      error: null,
    } as never);
    const upload = jest.fn().mockResolvedValue({ error: null } as never);
    const remove = jest.fn().mockResolvedValue({ error: null } as never);
    const signed = jest.fn().mockResolvedValue({
      data: { signedUrl: 'https://files.example/play.mp4' },
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: {
        from: jest.fn(() => ({ download, upload, remove, createSignedUrl: signed })),
      },
    } as never);

    const file = await getSocialCardFileUrl(row.id, correlationId, doctorId);

    expect(file.downloadUrl).toBe('https://files.example/play.mp4');
    expect(upload).toHaveBeenCalledWith(expect.stringMatching(/\.mp4$/), expect.any(Buffer), {
      contentType: 'video/mp4',
      upsert: false,
    });
    expect(chain.update).toHaveBeenCalledWith(
      expect.objectContaining({ file_path: expect.stringMatching(/\.mp4$/) })
    );
    expect(remove).toHaveBeenCalledWith([mov]);
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(mov);
  });

  it('saves a time on a Ready card and clears it back to Ready', async () => {
    const when = '2026-10-13T13:39:00.000Z';
    const ready = { ...row, stage: 'ready' as const, file_path: `${doctorId}/file.jpg` };
    const timed = { ...ready, scheduled_at: when };
    const cleared = { ...ready, scheduled_at: null };
    const chain = writeChain({ data: null, error: null });
    chain.maybeSingle
      .mockResolvedValueOnce({ data: ready, error: null } as never)
      .mockResolvedValueOnce({ data: timed, error: null } as never)
      .mockResolvedValueOnce({ data: timed, error: null } as never)
      .mockResolvedValueOnce({ data: cleared, error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    const saved = await updateSocialCard(row.id, { scheduledAt: when }, correlationId, doctorId);
    expect(saved.stage).toBe('ready');
    expect(saved.scheduledAt).toBe(when);
    const minted = chain.update.mock.calls[0]?.[0] as { scheduled_at?: string; link_code?: string };
    expect(minted.scheduled_at).toBe(when);
    expect(minted.link_code).toMatch(
      /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]{10}$/
    );

    const back = await updateSocialCard(row.id, { scheduledAt: null }, correlationId, doctorId);
    expect(back.stage).toBe('ready');
    expect(back.scheduledAt).toBeNull();
    expect(chain.update).toHaveBeenLastCalledWith({ scheduled_at: null });
    const auditPayload = JSON.stringify(mockedAudit.mock.calls);
    expect(auditPayload).not.toContain(when);
    expect(auditPayload).not.toContain(minted.link_code);
  });

  it('saves a start time on Chosen and clears it when the card is Ready', async () => {
    const when = '2026-11-12T03:30:00.000Z';
    const chosen = { ...row, stage: 'chosen' as const, file_path: `${doctorId}/file.jpg` };
    const timed = { ...chosen, make_at: when };
    const ready = { ...timed, stage: 'ready' as const, make_at: null };
    const chain = writeChain({ data: null, error: null });
    chain.maybeSingle
      .mockResolvedValueOnce({ data: chosen, error: null } as never)
      .mockResolvedValueOnce({ data: timed, error: null } as never)
      .mockResolvedValueOnce({ data: timed, error: null } as never)
      .mockResolvedValueOnce({ data: timed, error: null } as never)
      .mockResolvedValueOnce({ data: ready, error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    const saved = await updateSocialCard(row.id, { makeAt: when }, correlationId, doctorId);
    expect(saved.makeAt).toBe(when);
    expect(chain.update).toHaveBeenLastCalledWith({ make_at: when });

    await expect(
      updateSocialCard(row.id, { makeAt: when, stage: 'ready' }, correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);

    const moved = await updateSocialCard(row.id, { stage: 'ready' }, correlationId, doctorId);
    expect(moved.stage).toBe('ready');
    expect(moved.makeAt).toBeNull();
    expect(chain.update).toHaveBeenLastCalledWith({ stage: 'ready', make_at: null });
  });

  it('clears the start time when a Chosen card starts making', async () => {
    const when = '2026-11-12T03:30:00.000Z';
    const chosen = { ...row, stage: 'chosen' as const, make_at: when };
    const making = { ...chosen, stage: 'making' as const, make_at: null };
    const chain = writeChain({ data: null, error: null });
    chain.maybeSingle
      .mockResolvedValueOnce({ data: chosen, error: null } as never)
      .mockResolvedValueOnce({ data: making, error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    const started = await updateSocialCard(row.id, { stage: 'making' }, correlationId, doctorId);
    expect(started.stage).toBe('making');
    expect(started.makeAt).toBeNull();
    expect(chain.update).toHaveBeenCalledWith({
      stage: 'making',
      scheduled_at: null,
      make_at: null,
    });
  });

  it('hands a Making card to an editor and keeps the note off the handoff', async () => {
    const note = 'the thought stays on the card';
    const staffId = '44444444-4444-4444-8444-444444444444';
    const making = { ...row, stage: 'making' as const, words: { note } };
    const handed = {
      ...making,
      editor_name: 'Cutter',
      editor_staff_id: staffId,
      handoff: 'with_editor',
    };
    const cards = writeChain({ data: null, error: null });
    cards.maybeSingle
      .mockResolvedValueOnce({ data: making, error: null } as never)
      .mockResolvedValueOnce({ data: handed, error: null } as never)
      .mockResolvedValueOnce({ data: null, error: null } as never);
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        role: 'editor',
        status: 'active',
        display_name: 'Cutter',
        rounds_included: 3,
      },
      error: null,
    });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'clinic_staff' ? staff : cards)),
    } as never);

    const saved = await updateSocialCard(row.id, { editorStaffId: staffId }, correlationId, doctorId);
    expect(saved.editorName).toBe('Cutter');
    expect(saved.handoff).toBe('with_editor');
    expect(saved.words).toEqual({ note });
    expect(cards.update).toHaveBeenLastCalledWith({
      editor_staff_id: staffId,
      editor_name: 'Cutter',
      handoff: 'with_editor',
    });
    expect(cards.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        step: 'handed',
        handoff_no: 1,
        rounds_included: 3,
        actor: 'doctor',
      })
    );
    expect(JSON.stringify(cards.update.mock.calls)).not.toContain('note');
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Cutter');

    await expect(
      updateSocialCard(row.id, { editorStaffId: staffId }, correlationId, otherDoctorId)
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(cards.eq).toHaveBeenCalledWith('doctor_id', otherDoctorId);
  });

  it('refuses a handoff that is not this doctor’s active editor', async () => {
    const staffId = '44444444-4444-4444-8444-444444444444';
    const making = { ...row, stage: 'making' as const };
    const cases = [
      null,
      { id: staffId, doctor_id: otherDoctorId, role: 'editor', status: 'active', display_name: 'Cutter' },
      { id: staffId, doctor_id: doctorId, role: 'receptionist', status: 'active', display_name: 'Cutter' },
      { id: staffId, doctor_id: doctorId, role: 'editor', status: 'suspended', display_name: 'Cutter' },
    ];
    for (const seat of cases) {
      const cards = writeChain({ data: making, error: null });
      const staff = writeChain({ data: seat, error: null });
      mockedDb.getSupabaseAdminClient.mockReturnValue({
        from: jest.fn((table: string) => (table === 'clinic_staff' ? staff : cards)),
      } as never);
      await expect(
        updateSocialCard(row.id, { editorStaffId: staffId }, correlationId, doctorId)
      ).rejects.toBeInstanceOf(ValidationError);
      expect(cards.update).not.toHaveBeenCalled();
    }
    expect(updateSocialCardSchema.safeParse({ editorName: 'Cutter' }).success).toBe(false);
  });

  it('clears the handoff when the card leaves Making', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      file_path: `${doctorId}/file.jpg`,
      editor_name: 'Priya',
      handoff: 'with_editor',
      words: { note: 'kept' },
    };
    const ready = { ...making, stage: 'ready' as const, editor_name: null, handoff: null };
    const cards = writeChain({ data: null, error: null });
    cards.maybeSingle
      .mockResolvedValueOnce({ data: making, error: null } as never)
      .mockResolvedValueOnce({ data: ready, error: null } as never);
    const turns = {
      delete: jest.fn(),
      eq: jest.fn(),
      select: jest.fn(() => ({
        eq: () => ({
          eq: () => Promise.resolve({ data: [], error: null }),
        }),
      })),
      then(onFulfilled: (value: { error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ error: null }));
      },
    };
    turns.delete.mockReturnValue(turns);
    turns.eq.mockReturnValue(turns);
    const changes = {
      delete: jest.fn(),
      eq: jest.fn(),
      then(onFulfilled: (value: { error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ error: null }));
      },
    };
    changes.delete.mockReturnValue(changes);
    changes.eq.mockReturnValue(changes);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'social_card_turns') return turns;
        if (table === 'social_card_changes') return changes;
        return cards;
      }),
    } as never);

    const moved = await updateSocialCard(row.id, { stage: 'ready' }, correlationId, doctorId);
    expect(moved.editorName).toBeNull();
    expect(moved.handoff).toBeNull();
    expect(moved.words).toEqual({ note: 'kept' });
    expect(cards.update).toHaveBeenLastCalledWith({
      stage: 'ready',
      make_at: null,
      editor_staff_id: null,
      editor_name: null,
      handoff: null,
    });
    expect(turns.delete).toHaveBeenCalled();
    expect(changes.delete).toHaveBeenCalled();
    expect(cards.insert).toHaveBeenCalledWith(
      expect.objectContaining({ step: 'ready', actor: 'doctor' })
    );
    expect(cards.delete).toHaveBeenCalled();
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Priya');
  });

  it('saves a stretch on the handed card and refuses another card file', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const scrapId = '22222222-2222-4222-8222-222222222222';
    const cards = writeChain({ data: null, error: null });
    const scraps = writeChain({ data: null, error: null });
    const turns = writeChain({ data: null, error: null });
    cards.maybeSingle.mockResolvedValue({ data: making, error: null } as never);
    scraps.maybeSingle
      .mockResolvedValueOnce({ data: { id: scrapId }, error: null } as never)
      .mockResolvedValueOnce({ data: null, error: null } as never);
    const saved = {
      id: '33333333-3333-4333-8333-333333333333',
      body: 'Shorten this',
      at_ms: 3000,
      end_ms: 8000,
      scrap_id: scrapId,
      created_at: '2026-10-31T00:00:00.000Z',
    };
    turns.single.mockResolvedValue({ data: saved, error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'social_card_turns') return turns;
        if (table === 'social_card_scraps') return scraps;
        return cards;
      }),
    } as never);

    const turn = await addSocialCardTurn(
      row.id,
      { text: 'Shorten this', atMs: 3000, endMs: 8000, scrapId },
      correlationId,
      doctorId
    );
    expect(turn).toEqual({
      id: saved.id,
      text: 'Shorten this',
      atMs: 3000,
      endMs: 8000,
      atIndex: 0,
      marks: [{ atMs: 3000, endMs: 8000, atIndex: 0 }],
      scrapId,
      stillUrl: null,
      stillMs: null,
      stillMarks: null,
      stills: [],
      createdAt: saved.created_at,
      writer: 'doctor',
      cut: null,
    });
    expect(turns.insert).toHaveBeenCalledWith({
      doctor_id: doctorId,
      card_id: row.id,
      body: 'Shorten this',
      at_ms: 3000,
      end_ms: 8000,
      at_index: 0,
      marks: [{ atMs: 3000, endMs: 8000, atIndex: 0 }],
      scrap_id: scrapId,
      still_path: null,
      still_ms: null,
      still_marks: null,
      writer: 'doctor',
    });
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Shorten this');

    await expect(
      addSocialCardTurn(row.id, { text: 'Add this', scrapId }, correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('replaces the drawing on a frame already in the thread', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const cards = writeChain({ data: making, error: null });
    const turns = writeChain({ data: null, error: null });
    const turnId = '33333333-3333-4333-8333-333333333333';
    const existing = {
      id: turnId,
      body: 'Move the caption up',
      at_ms: null,
      end_ms: null,
      at_index: null,
      marks: null,
      scrap_id: null,
      still_path: 'doc/card/frame.jpg',
      still_ms: 4000,
      still_marks: null,
      created_at: '2026-10-31T00:00:00.000Z',
      writer: 'doctor',
    };
    const storedMarks = {
      marks: [
        {
          type: 'circle' as const,
          color: '#ff3b30',
          x: 0.1,
          y: 0.2,
          w: 0.3,
          h: 0.2,
          weight: 'medium' as const,
        },
      ],
    };
    turns.maybeSingle
      .mockResolvedValueOnce({ data: existing, error: null } as never)
      .mockResolvedValueOnce({ data: { ...existing, still_marks: storedMarks }, error: null } as never);
    const storage = {
      createSignedUrl: jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://files.example/still' },
        error: null,
      } as never),
    };
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_turns' ? turns : cards)),
      storage: { from: () => storage },
    } as never);

    expect(frameMarksSchema.parse({ stillMarks: null })).toEqual({ stillMarks: null });
    expect(() => frameMarksSchema.parse({ stillMarks: { marks: [] } })).toThrow(ZodError);

    const turn = await updateSocialCardFrameMarks(
      row.id,
      turnId,
      0,
      storedMarks,
      correlationId,
      doctorId
    );
    expect(turns.update).toHaveBeenCalledWith({
      still_marks: {
        marks: [{ ...storedMarks.marks[0], by: 'doctor' }],
      },
    });
    expect(turns.insert).not.toHaveBeenCalled();
    expect(turn.text).toBe('Move the caption up');
    expect(turn.stillMarks?.marks[0]).toEqual(storedMarks.marks[0]);
    const audit = JSON.stringify(mockedAudit.mock.calls);
    expect(audit).toContain('still_marks');
    expect(audit).not.toContain('Move the caption up');
    expect(audit).not.toContain('#ff3b30');
  });

  it('keeps the other side of a frame and stamps the caller', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const cards = writeChain({ data: making, error: null });
    const turns = writeChain({ data: null, error: null });
    const turnId = '33333333-3333-4333-8333-333333333333';
    const editorCircle = {
      type: 'circle' as const,
      color: '#ff3b30',
      x: 0.1,
      y: 0.2,
      w: 0.3,
      h: 0.2,
      weight: 'medium' as const,
      by: 'editor' as const,
    };
    const existing = {
      id: turnId,
      body: 'Move the caption up',
      at_ms: null,
      end_ms: null,
      at_index: null,
      marks: null,
      scrap_id: null,
      still_path: 'doc/card/frame.jpg',
      still_ms: 4000,
      still_marks: { marks: [editorCircle] },
      created_at: '2026-10-31T00:00:00.000Z',
      writer: 'doctor',
    };
    const arrow = {
      type: 'arrow' as const,
      color: '#34c759',
      head: true,
      weight: 'medium' as const,
      x1: 0.2,
      y1: 0.2,
      x2: 0.6,
      y2: 0.2,
      by: 'doctor' as const,
    };
    turns.maybeSingle
      .mockResolvedValueOnce({ data: existing, error: null } as never)
      .mockResolvedValueOnce({
        data: { ...existing, still_marks: { marks: [editorCircle, arrow] } },
        error: null,
      } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_turns' ? turns : cards)),
      storage: {
        from: () => ({
          createSignedUrl: jest.fn().mockResolvedValue({
            data: { signedUrl: 'https://files.example/still' },
            error: null,
          } as never),
        }),
      },
    } as never);

    await updateSocialCardFrameMarks(
      row.id,
      turnId,
      0,
      { marks: [editorCircle, arrow] },
      correlationId,
      doctorId
    );
    expect(turns.update).toHaveBeenCalledWith({
      still_marks: { marks: [editorCircle, arrow] },
    });

    const moved = writeChain({ data: existing, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_turns' ? moved : cards)),
      storage: { from: () => ({ createSignedUrl: jest.fn() }) },
    } as never);
    await expect(
      updateSocialCardFrameMarks(
        row.id,
        turnId,
        0,
        { marks: [{ ...editorCircle, x: 0.4 }] },
        correlationId,
        doctorId
      )
    ).rejects.toThrow('That mark is not yours');
    expect(moved.update).not.toHaveBeenCalled();
  });

  it('refuses a line that says anyone else wrote it', async () => {
    expect(() =>
      socialCardTurnSchema.parse({ text: 'Shorten this', writer: 'editor' })
    ).toThrow(ZodError);
    await expect(
      addSocialCardTurn(
        row.id,
        { text: 'Shorten this', writer: 'editor' },
        correlationId,
        doctorId
      )
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('reads an older line as the doctor’s', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const cards = writeChain({ data: null, error: null });
    const turns = writeChain({ data: null, error: null });
    cards.maybeSingle.mockResolvedValue({ data: making, error: null } as never);
    const older = {
      id: '33333333-3333-4333-8333-333333333333',
      body: 'Shorten this',
      at_ms: null,
      end_ms: null,
      scrap_id: null,
      created_at: '2026-10-31T00:00:00.000Z',
    };
    turns.order.mockResolvedValue({ data: [older], error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_turns' ? turns : cards)),
    } as never);

    const listed = await listSocialCardTurns(row.id, correlationId, doctorId);
    expect(listed.turns).toHaveLength(1);
    expect(listed.turns[0]?.writer).toBe('doctor');
    expect(listed.reads).toEqual({ doctor: null, editor: null });
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Shorten this');
  });

  it('reads a stored editor line as the editor’s', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const cards = writeChain({ data: null, error: null });
    const turns = writeChain({ data: null, error: null });
    cards.maybeSingle.mockResolvedValue({ data: making, error: null } as never);
    turns.order.mockResolvedValue({
      data: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          body: 'Moved it',
          at_ms: 4000,
          end_ms: null,
          scrap_id: null,
          created_at: '2026-10-31T00:00:00.000Z',
          writer: 'editor',
        },
      ],
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_turns' ? turns : cards)),
    } as never);

    const listed = await listSocialCardTurns(row.id, correlationId, doctorId);
    expect(listed.turns[0]?.writer).toBe('editor');
    expect(turns.gte).not.toHaveBeenCalled();
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Moved it');
  });

  it('asks for lines from a time, including that time', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const cards = writeChain({ data: null, error: null });
    const turns = writeChain({ data: null, error: null });
    cards.maybeSingle.mockResolvedValue({ data: making, error: null } as never);
    const at = '2026-10-31T00:00:00.000Z';
    turns.order.mockResolvedValue({
      data: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          body: 'Moved it',
          at_ms: null,
          end_ms: null,
          scrap_id: null,
          created_at: at,
          writer: 'editor',
        },
      ],
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_turns' ? turns : cards)),
    } as never);

    const listed = await listSocialCardTurns(row.id, correlationId, doctorId, at);
    expect(turns.gte).toHaveBeenCalledWith('created_at', at);
    expect(listed.turns).toHaveLength(1);
    expect(listed.turns[0]?.createdAt).toBe(at);
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Moved it');
  });

  it('moves a read time forward only, and never past the newest line', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const newest = '2026-11-12T10:05:00.000Z';
    const cards = writeChain({ data: making, error: null });
    const turns = writeChain({ data: { created_at: newest }, error: null });
    const reads = writeChain({ data: [], error: null });
    reads.order.mockResolvedValue({ data: [], error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'social_card_turns') return turns;
        if (table === 'social_card_reads') return reads;
        return cards;
      }),
    } as never);

    const moved = await markSocialCardRead(
      row.id,
      '2026-11-12T11:00:00.000Z',
      correlationId,
      doctorId
    );
    expect(moved.doctor).toBe(newest);
    expect(reads.upsert).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          card_id: row.id,
          doctor_id: doctorId,
          reader: 'doctor',
          read_at: newest,
        }),
      ],
      { onConflict: 'card_id,reader', defaultToNull: false }
    );
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Priya');

    reads.order.mockResolvedValue({
      data: [{ reader: 'doctor', read_at: newest }],
      error: null,
    } as never);
    const held = await markSocialCardRead(
      row.id,
      '2026-11-12T10:00:00.000Z',
      correlationId,
      doctorId
    );
    expect(held.doctor).toBe(newest);
    expect(reads.upsert).toHaveBeenCalledTimes(1);

    reads.order.mockResolvedValue({
      data: [{ reader: 'doctor', read_at: '2026-11-12T10:00:00.000Z' }],
      error: null,
    } as never);
    const stepped = await markSocialCardRead(
      row.id,
      '2026-11-12T10:02:00.000Z',
      correlationId,
      doctorId
    );
    expect(stepped.doctor).toBe('2026-11-12T10:02:00.000Z');
    expect(reads.upsert).toHaveBeenCalledTimes(2);
  });

  it('refuses a read on a card that is not handed over, and on another editor’s card', async () => {
    const plain = writeChain({ data: row, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => plain),
    } as never);
    await expect(
      markSocialCardRead(row.id, '2026-11-12T10:00:00.000Z', correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);

    const staffId = '44444444-4444-4444-8444-444444444444';
    const editorUserId = '55555555-5555-4555-8555-555555555555';
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: [],
      },
      error: null,
    });
    const cards = writeChain({
      data: {
        id: row.id,
        doctor_id: doctorId,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: '99999999-9999-4999-8999-999999999999',
        file_path: null,
        deleted_at: null,
      },
      error: null,
    });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'clinic_staff' ? staff : cards)),
    } as never);
    await expect(
      markEditorCardRead(editorUserId, row.id, '2026-11-12T10:00:00.000Z', correlationId)
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('keeps a still from this card and refuses one from somewhere else', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const cards = writeChain({ data: null, error: null });
    const turns = writeChain({ data: null, error: null });
    cards.maybeSingle.mockResolvedValue({ data: making, error: null } as never);
    const stillPath = `${doctorId}/${row.id}/still.jpg`;
    const saved = {
      id: '33333333-3333-4333-8333-333333333333',
      body: 'Move the caption up',
      at_ms: 4000,
      end_ms: null,
      scrap_id: null,
      still_path: stillPath,
      created_at: '2026-10-31T00:00:00.000Z',
    };
    turns.single.mockResolvedValue({ data: saved, error: null } as never);
    const storage = {
      list: jest.fn().mockResolvedValue({
        data: [{ name: 'still.jpg', metadata: { size: 1200 } }],
        error: null,
      } as never),
      createSignedUrl: jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://files.example/still' },
        error: null,
      } as never),
    };
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_turns' ? turns : cards)),
      storage: { from: () => storage },
    } as never);

    const turn = await addSocialCardTurn(
      row.id,
      { text: 'Move the caption up', atMs: 4000, stillPath },
      correlationId,
      doctorId
    );
    expect(turn.stillUrl).toBe('https://files.example/still');
    expect(turn.atMs).toBe(4000);
    expect(turn.stillMs).toBe(4000);
    expect(turn.stillMarks).toBeNull();
    expect(turns.insert).toHaveBeenCalledWith(
      expect.objectContaining({ still_path: stillPath, at_ms: 4000 })
    );
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(stillPath);

    await expect(
      addSocialCardTurn(
        row.id,
        { text: 'Move the caption up', atMs: 4000, stillPath: `${otherDoctorId}/no.jpg` },
        correlationId,
        doctorId
      )
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      addSocialCardTurn(row.id, { text: 'Move the caption up', stillPath }, correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('keeps the frame time and the circle apart from the sentence', async () => {
    const making = {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor',
      editor_name: 'Priya',
    };
    const cards = writeChain({ data: null, error: null });
    const turns = writeChain({ data: null, error: null });
    cards.maybeSingle.mockResolvedValue({ data: making, error: null } as never);
    const stillPath = `${doctorId}/${row.id}/still.jpg`;
    const stillMarks = {
      marks: [
        {
          type: 'arrow' as const,
          color: 'red' as const,
          head: true,
          weight: 'thick' as const,
          x1: 0.1,
          y1: 0.2,
          x2: 0.6,
          y2: 0.7,
        },
        {
          type: 'circle' as const,
          color: 'yellow' as const,
          x: 0.2,
          y: 0.4,
          w: 0.3,
          h: 0.2,
        },
        {
          type: 'text' as const,
          color: 'yellow' as const,
          x: 0.1,
          y: 0.15,
          size: 0.045,
          text: 'Cut here',
          angle: 15,
          bold: true,
        },
      ],
    };
    const storedMarks = {
      marks: [
        {
          type: 'arrow' as const,
          color: '#ff3b30',
          head: true,
          weight: 'thick' as const,
          x1: 0.1,
          y1: 0.2,
          x2: 0.6,
          y2: 0.7,
        },
        {
          type: 'circle' as const,
          color: '#ffcc00',
          weight: 'medium' as const,
          x: 0.2,
          y: 0.4,
          w: 0.3,
          h: 0.2,
        },
        {
          type: 'text' as const,
          color: '#ffcc00',
          x: 0.1,
          y: 0.15,
          size: 0.045,
          text: 'Cut here',
          angle: 15,
          bold: true,
        },
      ],
    };
    const legacyMarks = {
      circle: { x: 0.5, y: 0.5, r: 0.1 },
      arrow: { x1: 0.1, y1: 0.2, x2: 0.6, y2: 0.7 },
    };
    const saved = {
      id: '33333333-3333-4333-8333-333333333333',
      body: 'Move the caption up',
      at_ms: 1000,
      end_ms: null,
      at_index: 0,
      marks: [{ atMs: 1000, endMs: null, atIndex: 0 }],
      scrap_id: null,
      still_path: stillPath,
      still_ms: 8000,
      still_marks: legacyMarks,
      created_at: '2026-10-31T00:00:00.000Z',
    };
    turns.single.mockResolvedValue({ data: saved, error: null } as never);
    const storage = {
      list: jest.fn().mockResolvedValue({
        data: [{ name: 'still.jpg', metadata: { size: 1200 } }],
        error: null,
      } as never),
      createSignedUrl: jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://files.example/still' },
        error: null,
      } as never),
    };
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_turns' ? turns : cards)),
      storage: { from: () => storage },
    } as never);

    const turn = await addSocialCardTurn(
      row.id,
      {
        text: 'Move the caption up',
        marks: [{ atMs: 1000, endMs: null, atIndex: 0 }],
        stillPath,
        stillMs: 8000,
        stillMarks,
      },
      correlationId,
      doctorId
    );
    expect(turn.atMs).toBe(1000);
    expect(turn.stillMs).toBe(8000);
    expect(turn.stillMarks).toEqual({
      marks: [
        {
          type: 'circle',
          color: '#ffffff',
          weight: 'medium',
          x: 0.4,
          y: 0.4,
          w: 0.2,
          h: 0.2,
        },
        {
          type: 'arrow',
          color: '#ffffff',
          head: true,
          weight: 'medium',
          x1: 0.1,
          y1: 0.2,
          x2: 0.6,
          y2: 0.7,
        },
      ],
    });
    expect(turns.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        at_ms: 1000,
        still_path: stillPath,
        still_ms: 8000,
        still_marks: storedMarks,
      })
    );
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(stillPath);

    await addSocialCardTurn(
      row.id,
      {
        text: 'Move the caption up',
        stills: [
          { stillPath, stillMs: 1000 },
          { stillPath, stillMs: 4000 },
        ],
      },
      correlationId,
      doctorId
    );
    expect(turns.insert).toHaveBeenLastCalledWith(
      expect.objectContaining({
        still_path: stillPath,
        still_ms: 1000,
        still_marks: {
          frames: [
            { path: stillPath, ms: 1000, marks: null },
            { path: stillPath, ms: 4000, marks: null },
          ],
        },
      })
    );

    await expect(
      addSocialCardTurn(
        row.id,
        {
          text: 'Move the caption up',
          stillPath,
          stillMs: 8000,
          stillMarks: {
            marks: [
              {
                type: 'arrow',
                color: 'red',
                head: true,
                x1: 0.2,
                y1: 0.2,
                x2: 0.2,
                y2: 0.2,
              },
            ],
          },
        },
        correlationId,
        doctorId
      )
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      addSocialCardTurn(
        row.id,
        {
          text: 'Move the caption up',
          stillMarks: {
            marks: [
              {
                type: 'circle',
                color: 'red',
                x: 0.2,
                y: 0.4,
                w: 0.2,
                h: 0.2,
              },
            ],
          },
        },
        correlationId,
        doctorId
      )
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('keeps a card code the next day and still expires a chat code', async () => {
    const code = '23456789AB';
    const chain = writeChain({
      data: { id: row.id, doctor_id: doctorId },
      error: null,
    });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await expect(findSocialCardLink(code, correlationId)).resolves.toEqual({
      cardId: row.id,
      doctorId,
    });
    expect(chain.eq).toHaveBeenCalledWith('link_code', code);
    await expect(findSocialCardLink('23456789', correlationId)).resolves.toBeNull();

    const chat = readFileSync(
      path.join(__dirname, '../../../src/services/visit-page-link-service.ts'),
      'utf8'
    );
    expect(chat).toContain('const LINK_TTL_MS = 60 * 60 * 1000');
    expect(chat).toContain('expires_at');
  });

  it('gives a posted card one code and hides it from another doctor', async () => {
    const chain = writeChain({ data: null, error: null });
    chain.maybeSingle
      .mockResolvedValueOnce({ data: row, error: null } as never)
      .mockResolvedValueOnce({
        data: { ...row, link_code: '23456789AB' },
        error: null,
      } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    const card = await ensureSocialCardLink(row.id, correlationId, doctorId);
    expect(card.linkCode).toBe('23456789AB');
    const minted = chain.update.mock.calls[0]?.[0] as { link_code?: string };
    expect(minted.link_code).toMatch(
      /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]{10}$/
    );
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(minted.link_code);

    chain.maybeSingle.mockResolvedValue({ data: null, error: null } as never);
    await expect(ensureSocialCardLink(row.id, correlationId, otherDoctorId)).rejects.toBeInstanceOf(
      NotFoundError
    );
  });

  it('pastes an Instagram URL, leaves Ready, and keeps the page code', async () => {
    const url = 'https://www.instagram.com/p/DummyPost01/';
    const filePath = `${doctorId}/11111111-1111-4111-8111-111111111111.jpg`;
    const ready = {
      ...row,
      stage: 'ready' as const,
      file_path: filePath,
      scheduled_at: '2026-10-13T13:39:00.000Z',
      link_code: '23456789AB',
    };
    const posted = {
      ...ready,
      stage: 'posted' as const,
      file_path: null,
      instagram_url: url,
    };
    const chain = writeChain({ data: null, error: null });
    chain.maybeSingle
      .mockResolvedValueOnce({ data: ready, error: null } as never)
      .mockResolvedValueOnce({ data: posted, error: null } as never);
    const remove = jest.fn().mockResolvedValue({ error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: { from: jest.fn(() => ({ remove })) },
    } as never);

    const card = await updateSocialCard(row.id, { instagramUrl: url }, correlationId, doctorId);

    expect(card.stage).toBe('posted');
    expect(card.scheduledAt).toBe('2026-10-13T13:39:00.000Z');
    expect(card.hasFile).toBe(false);
    expect(card.instagramUrl).toBe(url);
    expect(card.linkCode).toBe('23456789AB');
    expect(card.visitCount).toBe(0);
    expect(chain.update).toHaveBeenCalledWith({
      stage: 'posted',
      instagram_url: url,
      file_path: null,
    });
    expect(remove).toHaveBeenCalledWith([filePath]);
    const auditPayload = JSON.stringify(mockedAudit.mock.calls);
    expect(auditPayload).not.toContain(url);
    expect(auditPayload).not.toContain('23456789AB');
  });

  it('gives a pasted card a page code when it does not have one', async () => {
    const url = 'https://www.instagram.com/reel/DummyReel01/';
    const filePath = `${doctorId}/11111111-1111-4111-8111-111111111111.jpg`;
    const ready = { ...row, stage: 'ready' as const, file_path: filePath };
    const chain = writeChain({ data: null, error: null });
    chain.maybeSingle
      .mockResolvedValueOnce({ data: ready, error: null } as never)
      .mockResolvedValueOnce({
        data: {
          ...ready,
          stage: 'posted',
          file_path: null,
          instagram_url: url,
          link_code: '23456789AB',
        },
        error: null,
      } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: {
        from: jest.fn(() => ({ remove: jest.fn().mockResolvedValue({ error: null } as never) })),
      },
    } as never);

    await updateSocialCard(row.id, { instagramUrl: url }, correlationId, doctorId);
    const minted = chain.update.mock.calls[0]?.[0] as { link_code?: string };
    expect(minted.link_code).toMatch(
      /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]{10}$/
    );
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(minted.link_code);
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(url);
  });

  it('rejects a link that is not an Instagram post', async () => {
    const ready = {
      ...row,
      stage: 'ready' as const,
      file_path: `${doctorId}/11111111-1111-4111-8111-111111111111.jpg`,
    };
    const chain = writeChain({ data: ready, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await expect(
      updateSocialCard(
        row.id,
        { instagramUrl: 'https://example.com/p/DummyPost01' },
        correlationId,
        doctorId
      )
    ).rejects.toBeInstanceOf(ValidationError);
    expect(chain.update).not.toHaveBeenCalled();
    expect(() =>
      updateSocialCardSchema.parse({
        instagramUrl: 'https://www.instagram.com/p/DummyPost01/',
        title: 'Fees',
      })
    ).toThrow(ZodError);
    expect(
      updateSocialCardSchema.parse({
        instagramUrl: 'https://www.instagram.com/p/DummyPost01/',
      }).instagramUrl
    ).toBe('https://www.instagram.com/p/DummyPost01/');
  });

  it('accepts a caption of 2200 characters and keeps a hidden hook', () => {
    const caption = 'a'.repeat(2200);
    const parsed = updateSocialCardSchema.parse({
      format: 'post',
      words: { caption, hook: 'Three signs' },
    });
    expect(parsed.words?.caption).toHaveLength(2200);
    expect(parsed.words?.hook).toBe('Three signs');
    expect(() => updateSocialCardSchema.parse({ words: { caption: 'a'.repeat(2201) } })).toThrow(
      ZodError
    );
    expect(() => updateSocialCardSchema.parse({ words: { patientName: 'no' } })).toThrow(ZodError);
    expect(updateSocialCardSchema.parse({ words: { byHand: true } }).words?.byHand).toBe(true);
    expect(
      updateSocialCardSchema.parse({ words: { handNote: 'Pin the clinic' } }).words?.handNote
    ).toBe('Pin the clinic');
    expect(() => updateSocialCardSchema.parse({ words: { handNote: 'a'.repeat(501) } })).toThrow(
      ZodError
    );
    expect(updateSocialCardSchema.parse({ manualPosted: true }).manualPosted).toBe(true);
    expect(updateSocialCardSchema.parse({ postNow: true }).postNow).toBe(true);
    expect(() => updateSocialCardSchema.parse({ manualPosted: true, title: 'Fees' })).toThrow(
      ZodError
    );
  });

  it('refuses Post now while the card is being sent', async () => {
    const sending = {
      ...row,
      stage: 'ready' as const,
      file_path: `${doctorId}/file.jpg`,
      publish_attempt_at: new Date().toISOString(),
      publish_error: null,
    };
    const chain = writeChain({ data: sending, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await expect(
      updateSocialCard(row.id, { postNow: true }, correlationId, doctorId)
    ).rejects.toBeInstanceOf(ConflictError);
    expect(chain.update).not.toHaveBeenCalled();
  });

  it('clears the last send error when Post now starts again', async () => {
    const failed = {
      ...row,
      stage: 'ready' as const,
      file_path: `${doctorId}/file.jpg`,
      link_code: '23456789AB',
      publish_attempt_at: new Date(Date.now() - 60 * 1000).toISOString(),
      publish_error: 'meta_rejected',
    };
    const chain = writeChain({ data: failed, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await updateSocialCard(row.id, { postNow: true }, correlationId, doctorId);

    expect(chain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduled_at: expect.any(String),
        publish_attempt_at: null,
        publish_error: null,
      })
    );
  });

  it('rejects a time when the card has no file', async () => {
    const chain = writeChain({ data: row, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await expect(
      updateSocialCard(row.id, { scheduledAt: '2026-10-13T13:39:00.000Z' }, correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);
    expect(chain.update).not.toHaveBeenCalled();
  });

  it('shows the public page without a card code', async () => {
    const chain = {
      select: jest.fn(),
      eq: jest.fn(),
      maybeSingle: jest
        .fn()
        .mockResolvedValue({ data: { public_slug: 'fees' }, error: null } as never),
    };
    chain.select.mockReturnValue(chain);
    chain.eq.mockReturnValue(chain);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await expect(getSocialPagePath(doctorId, correlationId)).resolves.toBe('/d/fees');
  });

  it('does not publish to Instagram', () => {
    const service = readFileSync(
      path.join(__dirname, '../../../src/services/social-card-service.ts'),
      'utf8'
    );
    const controller = readFileSync(
      path.join(__dirname, '../../../src/controllers/social-card-controller.ts'),
      'utf8'
    );
    expect(service + controller).not.toMatch(
      /graph\.facebook|content_publish|graph\.instagram|api\.instagram/i
    );
    expect(service + controller).not.toMatch(/\bfetch\s*\(/);
  });

  it('rejects a move to Ready when the card has no file', async () => {
    const chain = writeChain({ data: row, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await expect(
      updateSocialCard(row.id, { stage: 'ready' }, correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);
    expect(chain.update).not.toHaveBeenCalled();
  });

  it('does not update another doctor card', async () => {
    const chain = writeChain({ data: null, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await expect(
      updateSocialCard(row.id, { title: 'Other' }, correlationId, otherDoctorId)
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(chain.eq).toHaveBeenCalledWith('doctor_id', otherDoctorId);
  });

  it('rejects a patient field on create', () => {
    expect(() =>
      createSocialCardSchema.parse({
        title: 'Fees for a first visit',
        patientId: 'p-1',
        patientName: 'Ada',
        phone: '555',
      })
    ).toThrow(ZodError);
  });

  it('migration keeps owner RLS and has no patient column', () => {
    const sql = readFileSync(
      path.join(__dirname, '../../../migrations/246_social_cards.sql'),
      'utf8'
    );
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('doctor_id = auth.uid()');
    expect(sql).toContain('ON DELETE CASCADE');
    expect(sql).not.toMatch(/^\s*patient_id\s+/im);
    expect(sql).toContain("'patient_id'");
  });

  it('adds one visit for this doctor and ignores a missing code', async () => {
    const code = '23456789AB';
    const chain = {
      select: jest.fn(),
      update: jest.fn(),
      eq: jest.fn(),
      maybeSingle: jest
        .fn()
        .mockResolvedValueOnce({ data: { id: row.id, visit_count: 0 }, error: null } as never)
        .mockResolvedValueOnce({ data: { id: row.id, visit_count: 1 }, error: null } as never)
        .mockResolvedValueOnce({ data: null, error: null } as never),
      then(onFulfilled: (value: { error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ error: null }));
      },
    };
    chain.select.mockReturnValue(chain);
    chain.update.mockReturnValue(chain);
    chain.eq.mockReturnValue(chain);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await recordSocialCardVisit(code, doctorId, correlationId);
    await recordSocialCardVisit(undefined, doctorId, correlationId);
    await recordSocialCardVisit(code, doctorId, correlationId);
    await recordSocialCardVisit(code, otherDoctorId, correlationId);

    expect(chain.select).toHaveBeenCalledWith('id, visit_count');
    expect(chain.update).toHaveBeenNthCalledWith(1, { visit_count: 1 });
    expect(chain.update).toHaveBeenNthCalledWith(2, { visit_count: 2 });
    expect(chain.update).toHaveBeenCalledTimes(2);
    expect(chain.eq).toHaveBeenCalledWith('doctor_id', doctorId);
    expect(chain.eq).toHaveBeenCalledWith('doctor_id', otherDoctorId);
    const payload = JSON.stringify({
      update: chain.update.mock.calls,
      audit: mockedAudit.mock.calls,
    });
    expect(payload).not.toContain(code);
    expect(payload).not.toMatch(/patient|phone|appointment/i);
  });

  it('copies a posted card into Thoughts without the post', async () => {
    const posted = {
      ...row,
      stage: 'posted' as const,
      format: 'post' as const,
      topic: 'Cough',
      words: { caption: 'Hello', noRegistrationLine: true },
      instagram_url: 'https://www.instagram.com/p/DummyPost01/',
      link_code: '23456789AB',
      visit_count: 3,
      scheduled_at: null,
      file_path: null,
    };
    const copy = {
      ...row,
      id: '22222222-2222-4222-8222-222222222222',
      stage: 'thoughts' as const,
      format: 'post' as const,
      topic: 'Cough',
      words: { caption: 'Hello' },
      visit_count: 0,
    };
    const chain = writeChain({ data: null, error: null });
    chain.maybeSingle.mockResolvedValueOnce({ data: posted, error: null } as never);
    chain.single.mockResolvedValueOnce({ data: copy, error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    const card = await reuseSocialCard(row.id, correlationId, doctorId);

    expect(card.id).not.toBe(row.id);
    expect(card.stage).toBe('thoughts');
    expect(card.instagramUrl).toBeNull();
    expect(card.visitCount).toBe(0);
    expect(card.hasFile).toBe(false);
    expect(card.scheduledAt).toBeNull();
    const inserted = chain.insert.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(inserted).toMatchObject({
      stage: 'thoughts',
      title: row.title,
      format: 'post',
      topic: 'Cough',
      words: { caption: 'Hello' },
      file_path: null,
    });
    // The line is back on for the new post.
    expect(inserted.words).toEqual({ caption: 'Hello' });
    expect(inserted).not.toHaveProperty('instagram_url');
    expect(inserted).not.toHaveProperty('scheduled_at');
    expect(inserted).not.toHaveProperty('link_code');
    expect(inserted).not.toHaveProperty('visit_count');
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(
      'https://www.instagram.com/p/DummyPost01/'
    );

    chain.maybeSingle.mockResolvedValue({ data: row, error: null } as never);
    chain.insert.mockClear();
    await expect(reuseSocialCard(row.id, correlationId, doctorId)).rejects.toBeInstanceOf(
      ValidationError
    );
    expect(chain.insert).not.toHaveBeenCalled();
  });

  it('stores a pasted URL on the card and does not fetch it', () => {
    const sql = readFileSync(
      path.join(__dirname, '../../../migrations/250_social_card_posted.sql'),
      'utf8'
    );
    expect(sql).toContain("'posted'");
    expect(sql).toContain('instagram_url');
    expect(sql).not.toMatch(/graph\.facebook|fetch\s*\(/i);
    const visits = readFileSync(
      path.join(__dirname, '../../../migrations/251_social_card_visits.sql'),
      'utf8'
    );
    expect(visits).toContain('visit_count');
    expect(visits).not.toMatch(/^\s*(patient_id|appointment_id|phone)\s+/im);
    expect(sql).not.toMatch(/^\s*patient_id\s+/im);
    const columns = readFileSync(
      path.join(__dirname, '../../../migrations/252_social_columns.sql'),
      'utf8'
    );
    expect(columns).toContain('social_columns');
    expect(columns).toContain("'custom'");
    expect(columns).toContain('ON DELETE RESTRICT');
    expect(columns).toContain('doctor_id = auth.uid()');
    expect(columns).not.toMatch(/^\s*(patient_id|appointment_id|phone)\s+/im);
  });

  it('keeps the card code off the chat-link table', () => {
    const sql = readFileSync(
      path.join(__dirname, '../../../migrations/249_social_card_link.sql'),
      'utf8'
    );
    const chat = readFileSync(
      path.join(__dirname, '../../../migrations/245_visit_page_links.sql'),
      'utf8'
    );
    expect(sql).toContain('link_code');
    expect(sql).not.toContain('expires_at');
    expect(sql).not.toContain('conversation_id');
    expect(sql).not.toMatch(/^\s*patient_id\s+/im);
    expect(chat).toContain('expires_at');
    expect(chat).toContain('conversation_id');
  });

  it('keeps the marketing file out of visit documents and branding', () => {
    const sql = readFileSync(
      path.join(__dirname, '../../../migrations/247_social_card_files.sql'),
      'utf8'
    );
    expect(sql).toContain("VALUES ('social-card-files', 'social-card-files', false)");
    expect(sql).toContain('auth.uid()');
    expect(sql).toContain("stage = 'ready'");
    expect(sql).not.toContain("bucket_id = 'prescription-attachments'");
    expect(sql).not.toContain("bucket_id = 'clinic-branding'");
  });

  it('does not erase a card that is still on the board', async () => {
    const chain = writeChain({ data: row, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
    } as never);

    await expect(purgeBinnedSocialCard(row.id, correlationId, doctorId)).rejects.toBeInstanceOf(
      NotFoundError
    );
  });

  it('erases a binned card and does not log the file path', async () => {
    const filePath = `${doctorId}/11111111-1111-4111-8111-111111111111.jpg`;
    const binned = { ...row, deleted_at: '2026-10-01T00:00:00.000Z', file_path: filePath };
    const chain = writeChain({ data: binned, error: null });
    const removeRow = jest.fn().mockReturnValue(chain);
    Object.assign(chain, { delete: removeRow });
    const remove = jest.fn().mockResolvedValue({ error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => chain),
      storage: { from: jest.fn(() => ({ remove })) },
    } as never);

    await purgeBinnedSocialCard(row.id, correlationId, doctorId);

    expect(remove).toHaveBeenCalledWith([filePath]);
    expect(removeRow).toHaveBeenCalled();
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(filePath);
  });

  it('keeps each picture id when the order changes', async () => {
    const fileA = `${doctorId}/11111111-1111-4111-8111-111111111111.jpg`;
    const fileB = `${doctorId}/11111111-1111-4111-8111-222222222222.jpg`;
    const frameId = '22222222-2222-4222-8222-222222222222';
    const storedFileId = '33333333-3333-4333-8333-333333333333';
    let current = {
      ...row,
      stage: 'making' as const,
      format: 'post' as const,
      file_path: fileA,
      words: { fileId: storedFileId, frameStore: [{ id: frameId, path: fileB }] },
    };
    const from = jest.fn(() => {
      const chain = {
        select: jest.fn(),
        eq: jest.fn(),
        update: jest.fn(),
        maybeSingle: jest.fn(),
      };
      chain.select.mockReturnValue(chain);
      chain.eq.mockReturnValue(chain);
      chain.update.mockImplementation((patch: unknown) => {
        const next = patch as { file_path?: string; words?: typeof current.words };
        current = { ...current, ...next };
        return chain;
      });
      chain.maybeSingle.mockImplementation(() => Promise.resolve({ data: current, error: null }));
      return chain;
    });
    mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);

    const moved = await orderSocialCardFrames(
      row.id,
      [frameId, storedFileId],
      correlationId,
      doctorId
    );

    expect(moved.fileId).toBe(frameId);
    expect(moved.frames.map((frame) => frame.id)).toEqual([storedFileId]);
    expect(current.file_path).toBe(fileB);
    expect(current.words.fileId).toBe(frameId);
    expect(current.words.frameStore).toEqual([{ id: storedFileId, path: fileA }]);

    const back = await orderSocialCardFrames(
      row.id,
      [storedFileId, frameId],
      correlationId,
      doctorId
    );

    expect(back.fileId).toBe(storedFileId);
    expect(back.frames.map((frame) => frame.id)).toEqual([frameId]);
    expect(current.file_path).toBe(fileA);
  });
});

describe('social card changes', () => {
  const editorUserId = '55555555-5555-4555-8555-555555555555';
  const staffId = '44444444-4444-4444-8444-444444444444';
  const changeId = '99999999-9999-4999-8999-999999999999';
  const turnId = '88888888-8888-4888-8888-888888888888';
  const text = 'Fix the opening';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function handed() {
    return {
      ...row,
      stage: 'making' as const,
      handoff: 'with_editor' as const,
      editor_name: 'Priya',
      editor_staff_id: staffId,
      file_path: `${doctorId}/${row.id}/cut.mp4`,
      deleted_at: null,
      title: 'Fever reel',
      format: 'reel' as const,
      words: {},
    };
  }

  function changeRow(patch: Record<string, unknown> = {}) {
    return {
      id: changeId,
      body: text,
      added_by: 'doctor',
      turn_id: turnId,
      at_ms: 5000,
      end_ms: 8000,
      still_index: 0,
      done_by: null,
      done_at: null,
      cut: null,
      created_at: '2026-11-17T00:00:00.000Z',
      ...patch,
    };
  }

  function mount(options?: {
    count?: number;
    current?: Record<string, unknown> | null;
    turn?: Record<string, unknown> | null;
    card?: Record<string, unknown>;
  }) {
    const state = {
      count: options?.count ?? 0,
      current: options?.current === undefined ? changeRow() : options.current,
      inserted: null as Record<string, unknown> | null,
      updated: null as Record<string, unknown> | null,
    };
    const changes = {
      select: jest.fn(),
      eq: jest.fn(),
      is: jest.fn(),
      not: jest.fn(),
      insert: jest.fn(),
      update: jest.fn((payload: unknown) => {
        state.updated = payload as Record<string, unknown>;
        if (state.current) Object.assign(state.current, payload as Record<string, unknown>);
        return changes;
      }),
      delete: jest.fn(),
      single: jest.fn(async () => ({
        data: changeRow({
          body: state.inserted?.body,
          added_by: state.inserted?.added_by,
          turn_id: state.inserted?.turn_id ?? null,
          at_ms: state.inserted?.at_ms ?? null,
          end_ms: state.inserted?.end_ms ?? null,
          still_index: state.inserted?.still_index ?? null,
        }),
        error: null,
      })),
      maybeSingle: jest.fn(async () => ({ data: state.current, error: null })),
      then(onFulfilled: (value: { data: unknown[]; count: number; error: null }) => unknown) {
        return Promise.resolve(
          onFulfilled({
            data: state.current ? [state.current] : [],
            count: state.count,
            error: null,
          })
        );
      },
    };
    changes.select.mockReturnValue(changes);
    changes.eq.mockReturnValue(changes);
    changes.is.mockReturnValue(changes);
    changes.not.mockReturnValue(changes);
    changes.insert.mockImplementation((payload: unknown) => {
      state.inserted = payload as Record<string, unknown>;
      return changes;
    });
    changes.delete.mockReturnValue(changes);
    const cards = writeChain({ data: options?.card ?? handed(), error: null });
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: [],
      },
      error: null,
    });
    const turns = writeChain({
      data: options?.turn === undefined
        ? {
            id: turnId,
            body: 'Cut the start',
            at_ms: 5000,
            end_ms: 8000,
            still_path: `${doctorId}/${row.id}/still.jpg`,
            still_ms: 5000,
            still_marks: null,
            writer: 'doctor',
          }
        : options.turn,
      error: null,
    });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'clinic_staff') return staff;
        if (table === 'social_card_turns') return turns;
        if (table === 'social_card_changes') return changes;
        return cards;
      }),
    } as never);
    return { state, changes, cards };
  }

  it('refuses a body that picks the author', () => {
    expect(addSocialCardChangeSchema.safeParse({ text, by: 'editor' }).success).toBe(false);
    expect(patchSocialCardChangeSchema.safeParse({ text, done: true }).success).toBe(false);
    expect(addSocialCardChangeSchema.safeParse({ text: 'Line one\nLine two' }).success).toBe(false);
    expect(sendSocialCardRoundSchema.safeParse({}).success).toBe(true);
    expect(sendSocialCardRoundSchema.safeParse({ extra: true }).success).toBe(true);
    expect(sendSocialCardRoundSchema.safeParse({ extra: false }).success).toBe(false);
    expect(sendSocialCardRoundSchema.safeParse({ round: 2 }).success).toBe(false);
  });

  it('lets the editor add a row and the doctor tick it', async () => {
    const added = mount({ count: 0, current: null });
    const change = await addEditorCardChange(editorUserId, row.id, text, turnId, correlationId);
    expect(added.state.inserted).toMatchObject({
      body: text,
      added_by: 'editor',
      turn_id: turnId,
      at_ms: 5000,
      end_ms: 8000,
      still_index: 0,
    });
    expect(change.by).toBe('editor');
    expect(change.stillIndex).toBe(0);
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(text);

    const ticked = mount({ current: changeRow({ added_by: 'editor' }) });
    const done = await tickSocialCardChange(row.id, changeId, true, correlationId, doctorId);
    expect(ticked.state.updated).toMatchObject({ done_by: 'doctor' });
    expect(done.doneBy).toBe('doctor');
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(text);
  });

  it('lets a person reword only their own current row', async () => {
    const editor = mount({ current: changeRow({ added_by: 'doctor' }) });
    await expect(
      rewordEditorCardChange(editorUserId, row.id, changeId, 'Shorter', correlationId)
    ).rejects.toThrow('That change is not yours');
    expect(editor.changes.update).not.toHaveBeenCalled();

    const folded = mount({ current: changeRow({ cut: 1, done_by: 'doctor', done_at: '2026-11-17T01:00:00.000Z' }) });
    await expect(
      tickSocialCardChange(row.id, changeId, false, correlationId, doctorId)
    ).rejects.toThrow('That change is already folded');
    await expect(
      removeSocialCardChange(row.id, changeId, correlationId, doctorId)
    ).rejects.toThrow('That change is already folded');
    expect(folded.changes.update).not.toHaveBeenCalled();
    expect(folded.changes.delete).not.toHaveBeenCalled();
  });

  it('refuses a 31st row and another editor', async () => {
    const full = mount({ count: 30, current: null });
    await expect(
      addSocialCardChange(row.id, text, undefined, correlationId, doctorId)
    ).rejects.toThrow('30 changes is the limit');
    expect(full.changes.insert).not.toHaveBeenCalled();

    mount({
      card: { ...handed(), editor_staff_id: '77777777-7777-4777-8777-777777777777' },
    });
    await expect(
      addEditorCardChange(editorUserId, row.id, text, undefined, correlationId)
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('folds done rows under cut 1 when the next file replaces the first', async () => {
    const oldPath = `${doctorId}/${row.id}/11111111-1111-4111-8111-111111111111.mp4`;
    const nextPath = `${doctorId}/${row.id}/22222222-2222-4222-8222-222222222222.mp4`;
    const { changes } = mount({
      card: { ...handed(), file_path: oldPath, words: { caption: 'Keep this' } },
      current: null,
    });
    const timeline = {
      select: jest.fn(),
      eq: jest.fn(),
      order: jest.fn(),
      insert: jest.fn().mockResolvedValue({ error: null } as never),
      then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown) {
        return Promise.resolve(
          onFulfilled({
            data: [
              {
                step: 'cut',
                step_no: 1,
                handoff_no: 1,
                rounds_included: null,
                extra: null,
                created_at: '2026-11-18T00:00:00.000Z',
              },
            ],
            error: null,
          })
        );
      },
    };
    timeline.select.mockReturnValue(timeline);
    timeline.eq.mockReturnValue(timeline);
    timeline.order.mockReturnValue(timeline);
    const client = mockedDb.getSupabaseAdminClient() as unknown as {
      from: (table: string) => unknown;
      storage?: unknown;
    };
    const previousFrom = client.from;
    client.from = (table: string) => (table === 'social_card_timeline' ? timeline : previousFrom(table));
    const rows = [
      { id: changeId, cut: null, done_by: 'doctor' },
      { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', cut: null, done_by: null },
    ];
    changes.then = ((onFulfilled: (value: { data: unknown[]; count: number; error: null }) => unknown) =>
      Promise.resolve(onFulfilled({ data: rows, count: 2, error: null }))) as typeof changes.then;
    const storage = {
      list: jest.fn().mockResolvedValue({
        data: [{ name: '22222222-2222-4222-8222-222222222222.mp4', metadata: { size: 1000 } }],
        error: null,
      } as never),
      remove: jest.fn().mockResolvedValue({ error: null } as never),
    };
    client.storage = { from: () => storage };

    const saved = await attachEditorCardFile(editorUserId, row.id, nextPath, correlationId);
    expect(saved.stage).toBe('making');
    expect(changes.update).toHaveBeenCalledWith({ cut: 1 });
    expect(changes.is).toHaveBeenCalledWith('cut', null);
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(text);
  });

  it('does not fold when the card gets its first file', async () => {
    const nextPath = `${doctorId}/${row.id}/22222222-2222-4222-8222-222222222222.mp4`;
    const { changes } = mount({
      card: { ...handed(), file_path: null },
    });
    const storage = {
      list: jest.fn().mockResolvedValue({
        data: [{ name: '22222222-2222-4222-8222-222222222222.mp4', metadata: { size: 1000 } }],
        error: null,
      } as never),
      remove: jest.fn().mockResolvedValue({ error: null } as never),
    };
    const client = mockedDb.getSupabaseAdminClient() as { storage?: unknown };
    client.storage = { from: () => storage };

    await attachEditorCardFile(editorUserId, row.id, nextPath, correlationId);
    expect(changes.update).not.toHaveBeenCalled();
  });

  it('refuses to reword a row that was already sent', async () => {
    mount({ current: changeRow({ round: 1 }) });
    await expect(
      rewordSocialCardChange(row.id, changeId, 'Again', correlationId, doctorId)
    ).rejects.toThrow('That change was already sent');
  });

  it('numbers three editor files as cuts 1, 2, and 3, including a cut with nothing ticked', async () => {
    const steps: Record<string, unknown>[] = [];
    const timeline = {
      select: jest.fn(),
      eq: jest.fn(),
      order: jest.fn(),
      insert: jest.fn((payload: Record<string, unknown>) => {
        steps.push({ ...payload, created_at: '2026-11-18T00:00:00.000Z' });
        return Promise.resolve({ error: null });
      }),
      then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ data: steps, error: null }));
      },
    };
    timeline.select.mockReturnValue(timeline);
    timeline.eq.mockReturnValue(timeline);
    timeline.order.mockReturnValue(timeline);
    const paths = [1, 2, 3].map(
      (n) => `${doctorId}/${row.id}/00000000-0000-4000-8000-00000000000${n}.mp4`
    );
    let filePath: string | null = null;
    const cards = writeChain({ data: handed(), error: null });
    cards.maybeSingle.mockImplementation(
      () => Promise.resolve({ data: { ...handed(), file_path: filePath }, error: null }) as never
    );
    const changes = {
      select: jest.fn(),
      eq: jest.fn(),
      is: jest.fn(),
      update: jest.fn(),
      then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ data: [], error: null }));
      },
    };
    changes.select.mockReturnValue(changes);
    changes.eq.mockReturnValue(changes);
    changes.is.mockReturnValue(changes);
    changes.update.mockReturnValue(changes);
    const storage = {
      list: jest.fn().mockResolvedValue({
        data: [{ name: 'file.mp4', metadata: { size: 1000 } }],
        error: null,
      } as never),
      remove: jest.fn().mockResolvedValue({ error: null } as never),
    };
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'clinic_staff') {
          return writeChain({
            data: {
              id: staffId,
              doctor_id: doctorId,
              staff_user_id: editorUserId,
              role: 'editor',
              status: 'active',
              capabilities: [],
            },
            error: null,
          });
        }
        if (table === 'social_card_timeline') return timeline;
        if (table === 'social_card_changes') return changes;
        return cards;
      }),
      storage: { from: () => storage },
    } as never);

    for (const path of paths) {
      const names = path.split('/');
      storage.list.mockResolvedValue({
        data: [{ name: names[names.length - 1], metadata: { size: 1000 } }],
        error: null,
      } as never);
      await attachEditorCardFile(editorUserId, row.id, path, correlationId);
      filePath = path;
    }

    const cuts = steps.filter((step) => step.step === 'cut');
    expect(cuts.map((step) => step.step_no)).toEqual([1, 2, 3]);
    expect(cuts.map((step) => step.requested)).toEqual([true, false, false]);
    expect(changes.update).not.toHaveBeenCalled();

    await attachEditorCardFile(editorUserId, row.id, paths[2]!, correlationId);
    expect(steps.filter((step) => step.step === 'cut')).toHaveLength(3);
  });

  it('records a doctor file during a handoff with no cut number', async () => {
    const steps: Record<string, unknown>[] = [];
    const timeline = {
      select: jest.fn(),
      eq: jest.fn(),
      order: jest.fn(),
      insert: jest.fn((payload: Record<string, unknown>) => {
        steps.push(payload);
        return Promise.resolve({ error: null });
      }),
      then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ data: steps, error: null }));
      },
    };
    timeline.select.mockReturnValue(timeline);
    timeline.eq.mockReturnValue(timeline);
    timeline.order.mockReturnValue(timeline);
    const filePath = `${doctorId}/${row.id}/33333333-3333-4333-8333-333333333333.mp4`;
    const cards = writeChain({ data: handed(), error: null });
    const storage = {
      list: jest.fn().mockResolvedValue({
        data: [{ name: '33333333-3333-4333-8333-333333333333.mp4', metadata: { size: 1000 } }],
        error: null,
      } as never),
      remove: jest.fn().mockResolvedValue({ error: null } as never),
    };
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_card_timeline' ? timeline : cards)),
      storage: { from: () => storage },
    } as never);

    await attachSocialCardFile(row.id, filePath, correlationId, doctorId);
    expect(steps).toEqual([
      expect.objectContaining({ step: 'doctor_file', step_no: null, actor: 'doctor' }),
    ]);
  });

  function roundSend(options: {
    steps: Record<string, unknown>[];
    rows: Record<string, unknown>[];
    insertError?: { code: string } | null;
  }) {
    const inserted: Record<string, unknown>[] = [];
    const timeline = {
      select: jest.fn(),
      eq: jest.fn(),
      order: jest.fn(),
      insert: jest.fn((payload: Record<string, unknown>) => {
        inserted.push(payload);
        return Promise.resolve({ error: options.insertError ?? null });
      }),
      then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ data: options.steps, error: null }));
      },
    };
    timeline.select.mockReturnValue(timeline);
    timeline.eq.mockReturnValue(timeline);
    timeline.order.mockReturnValue(timeline);
    const changes = {
      select: jest.fn(),
      eq: jest.fn(),
      is: jest.fn(),
      update: jest.fn(),
      then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ data: options.rows, error: null }));
      },
    };
    changes.select.mockReturnValue(changes);
    changes.eq.mockReturnValue(changes);
    changes.is.mockReturnValue(changes);
    changes.update.mockReturnValue(changes);
    const cards = writeChain({ data: handed(), error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'social_card_timeline') return timeline;
        if (table === 'social_card_changes') return changes;
        if (table === 'clinic_staff') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: staffId,
                    doctor_id: doctorId,
                    staff_user_id: editorUserId,
                    role: 'editor',
                    status: 'active',
                    capabilities: ['cut'],
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        return cards;
      }),
    } as never);
    return { changes, inserted };
  }

  it('refuses to send while the editor has the card, or when no row is open', async () => {
    roundSend({
      steps: [
        {
          step: 'handed',
          step_no: null,
          handoff_no: 1,
          rounds_included: 2,
          extra: null,
          created_at: '2026-11-18T00:00:00.000Z',
        },
      ],
      rows: [{ round: null, cut: null }],
    });
    await expect(sendSocialCardRound(row.id, false, correlationId, doctorId)).rejects.toThrow(
      'The card is with the editor'
    );

    const empty = roundSend({
      steps: [
        {
          step: 'cut',
          step_no: 1,
          handoff_no: 1,
          rounds_included: null,
          extra: null,
          created_at: '2026-11-18T00:00:00.000Z',
        },
      ],
      rows: [{ round: 1, cut: 1 }],
    });
    await expect(sendSocialCardRound(row.id, false, correlationId, doctorId)).rejects.toThrow(
      'Add a change first'
    );
    expect(empty.changes.update).not.toHaveBeenCalled();
  });

  it('asks before a round past the copied number, then saves it as extra', async () => {
    const steps = [
      {
        step: 'handed',
        step_no: null,
        handoff_no: 1,
        rounds_included: 1,
        extra: null,
        created_at: '2026-11-18T00:00:00.000Z',
      },
      {
        step: 'cut',
        step_no: 1,
        handoff_no: 1,
        rounds_included: null,
        extra: null,
        created_at: '2026-11-18T01:00:00.000Z',
      },
      {
        step: 'sent',
        step_no: 1,
        handoff_no: 1,
        rounds_included: null,
        extra: false,
        created_at: '2026-11-18T02:00:00.000Z',
      },
      {
        step: 'cut',
        step_no: 2,
        handoff_no: 1,
        rounds_included: null,
        extra: null,
        created_at: '2026-11-18T03:00:00.000Z',
      },
    ];
    const blocked = roundSend({
      steps,
      rows: [
        { round: null, cut: null },
        { round: 1, cut: null },
      ],
    });
    await expect(sendSocialCardRound(row.id, false, correlationId, doctorId)).rejects.toThrow(
      'This is past the rounds included'
    );
    expect(blocked.changes.update).not.toHaveBeenCalled();

    const saved = roundSend({ steps, rows: [{ round: null, cut: null }, { round: 1, cut: null }] });
    await sendSocialCardRound(row.id, true, correlationId, doctorId);
    expect(saved.changes.update).toHaveBeenCalledWith({ round: 2 });
    expect(saved.changes.is).toHaveBeenCalledWith('round', null);
    expect(saved.inserted[0]).toEqual(
      expect.objectContaining({ step: 'sent', step_no: 2, extra: true, actor: 'doctor' })
    );
  });

  it('refuses a second send of the same round', async () => {
    roundSend({
      steps: [
        {
          step: 'cut',
          step_no: 1,
          handoff_no: 1,
          rounds_included: null,
          extra: null,
          created_at: '2026-11-18T00:00:00.000Z',
        },
      ],
      rows: [{ round: null, cut: null }],
      insertError: { code: '23505' },
    });
    await expect(sendSocialCardRound(row.id, false, correlationId, doctorId)).rejects.toThrow(
      'That round was just sent'
    );
  });

  it('reads the timeline for the doctor and only the current handoff for the editor', async () => {
    const steps = [
      {
        step: 'handed',
        step_no: null,
        handoff_no: 1,
        rounds_included: 2,
        extra: null,
        requested: null,
        actor: 'doctor',
        created_at: '2026-11-18T00:00:00.000Z',
      },
      {
        step: 'cut',
        step_no: 1,
        handoff_no: 1,
        rounds_included: null,
        extra: null,
        requested: true,
        actor: 'editor',
        created_at: '2026-11-18T01:00:00.000Z',
      },
      {
        step: 'handed',
        step_no: null,
        handoff_no: 2,
        rounds_included: null,
        extra: null,
        requested: null,
        actor: 'doctor',
        created_at: '2026-11-18T02:00:00.000Z',
      },
    ];
    roundSend({ steps, rows: [] });
    const doctor = await listSocialCardTimeline(row.id, correlationId, doctorId);
    expect(doctor.map((step) => step.handoff)).toEqual([1, 1, 2]);
    expect(doctor[1]).toMatchObject({ step: 'cut', number: 1, requested: true, who: 'editor' });
    expect(JSON.stringify(doctor)).not.toContain('editor_staff');

    const editor = await listEditorCardTimeline(editorUserId, row.id, correlationId);
    expect(editor.map((step) => step.handoff)).toEqual([2]);
  });
});

describe('social columns', () => {
  const columnId = '22222222-2222-2222-2222-222222222222';
  const readyId = '33333333-3333-3333-3333-333333333333';

  function chainFor(initialRows: unknown[]) {
    let rows = initialRows;
    const chain = {
      insert: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      select: jest.fn(),
      eq: jest.fn(),
      order: jest.fn(),
      single: jest.fn(),
      maybeSingle: jest.fn(),
      setRows(next: unknown[]) {
        rows = next;
      },
      then(onFulfilled: (value: { data: unknown[]; error: null }) => unknown) {
        return Promise.resolve(onFulfilled({ data: rows, error: null }));
      },
    };
    chain.insert.mockReturnValue(chain);
    chain.update.mockReturnValue(chain);
    chain.delete.mockReturnValue(chain);
    chain.select.mockReturnValue(chain);
    chain.eq.mockReturnValue(chain);
    chain.order.mockReturnValue(chain);
    chain.single.mockResolvedValue({ data: null, error: null } as never);
    chain.maybeSingle.mockResolvedValue({ data: null, error: null } as never);
    return chain;
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('adds a named column immediately before Ready, and the next one too', async () => {
    const opening = [
      { id: 't', doctor_id: doctorId, kind: 'thoughts', name: 'Thoughts and ideas', position: 0 },
      { id: 'c', doctor_id: doctorId, kind: 'chosen', name: 'Chosen', position: 1 },
      { id: 'm', doctor_id: doctorId, kind: 'making', name: 'Making', position: 2 },
      { id: readyId, doctor_id: doctorId, kind: 'ready', name: 'Ready', position: 3 },
    ];
    const columns = chainFor(opening);
    columns.insert.mockImplementation((payload: unknown) => {
      const body = payload as { name: string; position: number };
      columns.single.mockResolvedValue({
        data: {
          id: columnId,
          doctor_id: doctorId,
          kind: 'custom',
          name: body.name,
          position: body.position,
        },
        error: null,
      } as never);
      return columns;
    });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => columns),
    } as never);

    const first = await createSocialColumn('Film on Sunday', correlationId, doctorId);
    expect(first).toEqual({
      id: columnId,
      kind: 'custom',
      name: 'Film on Sunday',
      position: 3,
    });
    expect(columns.update).toHaveBeenCalledWith({ position: 4 });
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Film on Sunday');

    columns.setRows([
      ...opening.slice(0, 3),
      { id: columnId, doctor_id: doctorId, kind: 'custom', name: 'Film on Sunday', position: 3 },
      { id: readyId, doctor_id: doctorId, kind: 'ready', name: 'Ready', position: 4 },
    ]);
    columns.update.mockClear();
    const second = await createSocialColumn('Monday cut', correlationId, doctorId);
    expect(second.position).toBe(4);
    expect(columns.update).toHaveBeenCalledTimes(1);
    expect(columns.update).toHaveBeenCalledWith({ position: 5 });
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Monday cut');
  });

  it('refuses to rename or delete an opening column', async () => {
    const columns = chainFor([]);
    columns.maybeSingle.mockResolvedValue({
      data: {
        id: readyId,
        doctor_id: doctorId,
        kind: 'thoughts',
        name: 'Thoughts and ideas',
        position: 0,
      },
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => columns),
    } as never);

    await expect(
      renameSocialColumn(readyId, 'Ideas', correlationId, doctorId)
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(deleteSocialColumn(readyId, correlationId, doctorId)).rejects.toBeInstanceOf(
      ValidationError
    );
    expect(columns.update).not.toHaveBeenCalled();
    expect(columns.delete).not.toHaveBeenCalled();
  });

  it('sends cards back to thoughts when a named column is deleted', async () => {
    const columns = chainFor([]);
    const cards = chainFor([]);
    columns.maybeSingle.mockResolvedValue({
      data: {
        id: columnId,
        doctor_id: doctorId,
        kind: 'custom',
        name: 'Film on Sunday',
        position: 3,
      },
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_cards' ? cards : columns)),
    } as never);

    await deleteSocialColumn(columnId, correlationId, doctorId);

    expect(cards.update).toHaveBeenCalledWith({
      stage: 'thoughts',
      column_id: null,
      scheduled_at: null,
      make_at: null,
    });
    expect(cards.eq).toHaveBeenCalledWith('stage', 'custom');
    expect(columns.delete).toHaveBeenCalled();
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Film on Sunday');
  });

  it('keeps the file when a Ready card moves into a named column', async () => {
    const columns = chainFor([]);
    const cards = chainFor([]);
    columns.maybeSingle.mockResolvedValue({
      data: {
        id: columnId,
        doctor_id: doctorId,
        kind: 'custom',
        name: 'Film on Sunday',
        position: 3,
      },
      error: null,
    } as never);
    cards.maybeSingle.mockResolvedValue({
      data: {
        ...row,
        stage: 'ready',
        file_path: `${doctorId}/file.mp4`,
        scheduled_at: '2026-10-13T13:39:00.000Z',
      },
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'social_columns' ? columns : cards)),
      storage: {
        from: jest.fn(() => ({
          remove: jest.fn().mockResolvedValue({ error: null } as never),
        })),
      },
    } as never);

    await updateSocialCard(row.id, { columnId }, correlationId, doctorId);

    expect(cards.update).toHaveBeenCalledWith({
      stage: 'custom',
      column_id: columnId,
      scheduled_at: null,
      make_at: null,
    });
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Film on Sunday');
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(`${doctorId}/file.mp4`);
  });

  it('does not reveal another doctor column', async () => {
    const columns = chainFor([]);
    columns.maybeSingle.mockResolvedValue({ data: null, error: null } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn(() => columns),
    } as never);

    await expect(
      renameSocialColumn(columnId, 'Film on Sunday', correlationId, doctorId)
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Film on Sunday');
  });

  it('lists only Making cards handed to this editor and omits the note', async () => {
    const staffId = '44444444-4444-4444-8444-444444444444';
    const editorUserId = '55555555-5555-4555-8555-555555555555';
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: [],
      },
      error: null,
    });
    const cards = listChain([
      {
        id: row.id,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        file_path: 'cut.mp4',
        deleted_at: null,
        words: { note: 'room two' },
      },
      {
        id: '66666666-6666-4666-8666-666666666666',
        title: 'Typed only',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: null,
        file_path: null,
        deleted_at: null,
      },
    ]);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'clinic_staff' ? staff : cards)),
    } as never);

    const listed = await listEditorCards(editorUserId, correlationId);
    expect(listed).toEqual([{ id: row.id, title: 'Fever reel', hasFile: true, unread: 0 }]);
    expect(JSON.stringify(listed)).not.toContain('room two');
    expect(JSON.stringify(listed)).not.toContain('Typed only');
  });

  it('counts the other side after the read time, and every line when there is no read row', async () => {
    const staffId = '44444444-4444-4444-8444-444444444444';
    const editorUserId = '55555555-5555-4555-8555-555555555555';
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: [],
      },
      error: null,
    });
    const editorLines = [
      { writer: 'doctor', created_at: '2026-11-12T10:00:00.000Z', body: 'room two' },
      { writer: null, created_at: '2026-11-12T10:04:00.000Z' },
      { writer: 'editor', created_at: '2026-11-12T10:05:00.000Z' },
      { writer: 'doctor', created_at: '2026-11-12T09:00:00.000Z' },
    ];
    const cards = listChain([
      {
        id: row.id,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        file_path: null,
        deleted_at: null,
        words: { note: 'room two' },
        social_card_turns: editorLines,
        social_card_reads: [{ reader: 'editor', read_at: '2026-11-12T10:01:00.000Z' }],
      },
      {
        id: '66666666-6666-4666-8666-666666666666',
        title: 'No read',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        file_path: null,
        deleted_at: null,
        social_card_turns: editorLines,
      },
    ]);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'clinic_staff' ? staff : cards)),
    } as never);

    const listed = await listEditorCards(editorUserId, correlationId);
    expect(listed).toEqual([
      { id: row.id, title: 'Fever reel', hasFile: false, unread: 1 },
      { id: '66666666-6666-4666-8666-666666666666', title: 'No read', hasFile: false, unread: 3 },
    ]);
    expect(JSON.stringify(listed)).not.toContain('room two');
    expect(String(cards.select.mock.calls[0]?.[0])).toContain('social_card_turns(writer, created_at)');
    expect(String(cards.select.mock.calls[0]?.[0])).not.toContain('body');
    expect(cards.select.mock.calls.slice(1).map((call) => String(call[0]))).toEqual([
      'step, step_no, handoff_no, rounds_included, extra, requested, actor, created_at',
      'step, step_no, handoff_no, rounds_included, extra, requested, actor, created_at',
    ]);

    const doctorChain = listChain([
      {
        ...row,
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        editor_name: 'Priya',
        social_card_turns: [
          { writer: 'doctor', created_at: '2026-11-12T10:00:00.000Z' },
          { writer: 'editor', created_at: '2026-11-12T10:01:00.000Z' },
          { writer: 'editor', created_at: '2026-11-12T10:05:00.000Z' },
          { writer: null, created_at: '2026-11-12T10:06:00.000Z' },
        ],
        social_card_reads: [{ reader: 'doctor', read_at: '2026-11-12T10:02:00.000Z' }],
      },
      {
        ...row,
        id: '22222222-2222-4222-8222-222222222222',
        stage: 'making',
        title: 'Not handed',
        social_card_turns: [{ writer: 'editor', created_at: '2026-11-12T10:05:00.000Z' }],
      },
      {
        ...row,
        id: '33333333-3333-4333-8333-333333333333',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        title: 'No read yet',
        social_card_turns: [
          { writer: 'editor', created_at: '2026-11-12T10:01:00.000Z' },
          { writer: 'editor', created_at: '2026-11-12T10:02:00.000Z' },
          { writer: 'doctor', created_at: '2026-11-12T10:03:00.000Z' },
        ],
      },
    ]);
    const doctorFrom = jest.fn(() => doctorChain);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: doctorFrom,
    } as never);
    const board = await listSocialCards(correlationId, doctorId);
    expect(board.find((card) => card.id === row.id)?.unread).toBe(1);
    expect(board.find((card) => card.title === 'Not handed')?.unread).toBe(0);
    expect(board.find((card) => card.title === 'No read yet')?.unread).toBe(2);
    expect(JSON.stringify(board)).not.toContain('room two');
    expect(doctorFrom).not.toHaveBeenCalledWith('social_card_turns');
  });

  it('opens a handed card with the draft and refuses another editor', async () => {
    const staffId = '44444444-4444-4444-8444-444444444444';
    const editorUserId = '55555555-5555-4555-8555-555555555555';
    const scrapId = '22222222-2222-4222-8222-222222222222';
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: [],
      },
      error: null,
    });
    const cards = writeChain({
      data: {
        id: row.id,
        doctor_id: doctorId,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        file_path: null,
        deleted_at: null,
        words: { note: 'room two' },
      },
      error: null,
    });
    const scraps = listChain([{ id: scrapId, file_path: 'still.jpg', position: 0 }]);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'clinic_staff') return staff;
        if (table === 'social_card_scraps') return scraps;
        return cards;
      }),
    } as never);

    const opened = await getEditorCard(editorUserId, row.id, correlationId);
    expect(opened.words).toEqual({ note: 'room two' });
    expect(opened.stage).toBe('making');
    expect(opened.scraps).toEqual([
      { id: scrapId, fileKind: 'photo', postable: true, face: null },
    ]);

    cards.maybeSingle.mockResolvedValue({
      data: {
        id: row.id,
        doctor_id: doctorId,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: '77777777-7777-4777-8777-777777777777',
        file_path: null,
        deleted_at: null,
      },
      error: null,
    } as never);
    await expect(getEditorCard(editorUserId, row.id, correlationId)).rejects.toBeInstanceOf(
      NotFoundError
    );
  });

  it('refuses the file without cut and saves a script or a time without sending', async () => {
    const staffId = '44444444-4444-4444-8444-444444444444';
    const editorUserId = '55555555-5555-4555-8555-555555555555';
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: ['write'],
      },
      error: null,
    });
    const cards = writeChain({
      data: {
        id: row.id,
        doctor_id: doctorId,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        file_path: 'cut.mp4',
        deleted_at: null,
        format: 'reel',
        words: { note: 'room two', caption: 'Keep this' },
      },
      error: null,
    });
    const scraps = listChain([]);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'clinic_staff') return staff;
        if (table === 'social_card_scraps') return scraps;
        return cards;
      }),
    } as never);

    await expect(getEditorCardFileUrl(editorUserId, row.id, correlationId)).rejects.toBeInstanceOf(
      ForbiddenError
    );
    await expect(
      saveEditorCard(editorUserId, row.id, { scheduledAt: '2026-11-17T13:30:00.000Z' }, correlationId)
    ).rejects.toBeInstanceOf(ForbiddenError);

    const saved = await saveEditorCard(
      editorUserId,
      row.id,
      { script: 'Open with the heat' },
      correlationId
    );
    expect(saved.stage).toBe('making');
    expect(cards.update).toHaveBeenCalledWith(
      expect.objectContaining({
        words: expect.objectContaining({ note: 'room two', script: 'Open with the heat' }),
      })
    );
    expect(JSON.stringify(cards.update.mock.calls)).not.toContain('stage');
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Open with the heat');
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('room two');

    staff.maybeSingle.mockResolvedValue({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: ['schedule'],
      },
      error: null,
    } as never);
    await saveEditorCard(
      editorUserId,
      row.id,
      { scheduledAt: '2026-11-17T13:30:00.000Z', caption: 'Drink water' },
      correlationId
    );
    expect(cards.update).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduled_at: '2026-11-17T13:30:00.000Z',
        words: expect.objectContaining({ caption: 'Drink water', note: 'room two' }),
      })
    );
    expect(JSON.stringify(cards.update.mock.calls)).not.toContain('"stage"');
  });

  it('records the editor on a handed card and refuses anyone else', async () => {
    const staffId = '44444444-4444-4444-8444-444444444444';
    const editorUserId = '55555555-5555-4555-8555-555555555555';
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: [],
      },
      error: null,
    });
    const cards = writeChain({
      data: {
        id: row.id,
        doctor_id: doctorId,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        file_path: 'cut.mp4',
        deleted_at: null,
      },
      error: null,
    });
    const saved = {
      id: '33333333-3333-4333-8333-333333333333',
      body: 'Moved the caption',
      at_ms: 4000,
      end_ms: null,
      scrap_id: null,
      created_at: '2026-10-31T00:00:00.000Z',
      writer: 'editor',
    };
    const turns = writeChain({ data: saved, error: null });
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'clinic_staff') return staff;
        if (table === 'social_card_turns') return turns;
        return cards;
      }),
    } as never);

    const turn = await addEditorCardTurn(
      editorUserId,
      row.id,
      { text: 'Moved the caption', atMs: 4000 },
      correlationId
    );
    expect(turn.writer).toBe('editor');
    expect(turns.insert).toHaveBeenCalledWith(
      expect.objectContaining({ writer: 'editor', body: 'Moved the caption' })
    );
    expect(cards.update).not.toHaveBeenCalled();
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('Moved the caption');
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain('cut.mp4');

    await expect(
      addEditorCardTurn(
        editorUserId,
        row.id,
        { text: 'Moved the caption', writer: 'doctor' },
        correlationId
      )
    ).rejects.toBeInstanceOf(ValidationError);

    cards.maybeSingle.mockResolvedValue({
      data: {
        id: row.id,
        doctor_id: doctorId,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: null,
        file_path: 'cut.mp4',
        deleted_at: null,
      },
      error: null,
    } as never);
    await expect(
      addEditorCardTurn(editorUserId, row.id, { text: 'Moved the caption' }, correlationId)
    ).rejects.toBeInstanceOf(NotFoundError);

    staff.maybeSingle.mockResolvedValue({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'suspended',
        capabilities: [],
      },
      error: null,
    } as never);
    await expect(
      listEditorCardTurns(editorUserId, row.id, correlationId)
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('mints a JPEG for the editor and leaves the card file alone', async () => {
    const staffId = '44444444-4444-4444-8444-444444444444';
    const editorUserId = '55555555-5555-4555-8555-555555555555';
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: [],
      },
      error: null,
    });
    const cards = writeChain({
      data: {
        id: row.id,
        doctor_id: doctorId,
        title: 'Fever reel',
        stage: 'making',
        handoff: 'with_editor',
        editor_staff_id: staffId,
        file_path: 'cut.mp4',
        deleted_at: null,
      },
      error: null,
    });
    const storage = {
      createSignedUploadUrl: jest.fn(async (path: string) => ({
        data: { path, token: 'up-token' },
        error: null,
      })),
    };
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => (table === 'clinic_staff' ? staff : cards)),
      storage: { from: () => storage },
    } as never);

    const minted = await createEditorCardStillUpload(
      editorUserId,
      row.id,
      'image/jpeg',
      correlationId
    );
    expect(minted.token).toBe('up-token');
    expect(minted.path).toMatch(new RegExp(`^${doctorId}/${row.id}/.+\\.jpg$`));
    expect(cards.update).not.toHaveBeenCalled();
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(minted.path);

    await expect(
      createEditorCardStillUpload(editorUserId, row.id, 'video/mp4', correlationId)
    ).rejects.toBeInstanceOf(ValidationError);
    expect(storage.createSignedUploadUrl).toHaveBeenCalledTimes(1);
  });

  it('replaces the file on a handed card and leaves the card in Making', async () => {
    const staffId = '44444444-4444-4444-8444-444444444444';
    const editorUserId = '55555555-5555-4555-8555-555555555555';
    const oldPath = `${doctorId}/${row.id}/11111111-1111-4111-8111-111111111111.mp4`;
    const handed = {
      id: row.id,
      doctor_id: doctorId,
      title: 'Fever reel',
      stage: 'making' as const,
      format: 'reel' as const,
      handoff: 'with_editor' as const,
      editor_staff_id: staffId,
      file_path: oldPath,
      deleted_at: null,
      words: { caption: 'Keep this', note: 'room two' },
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
    const staff = writeChain({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        capabilities: [],
      },
      error: null,
    });
    const cards = writeChain({ data: handed, error: null });
    const scraps = listChain([]);
    const storage = {
      createSignedUploadUrl: jest.fn(async (path: string) => ({
        data: { path, token: 'up-token' },
        error: null,
      })),
      list: jest.fn().mockResolvedValue({
        data: [],
        error: null,
      } as never),
      remove: jest.fn().mockResolvedValue({ error: null } as never),
    };
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'clinic_staff') return staff;
        if (table === 'social_card_scraps') return scraps;
        return cards;
      }),
      storage: { from: () => storage },
    } as never);

    const minted = await createEditorCardFileUpload(
      editorUserId,
      row.id,
      'video/mp4',
      correlationId
    );
    expect(minted.path).toMatch(new RegExp(`^${doctorId}/${row.id}/.+\\.mp4$`));
    expect(cards.update).not.toHaveBeenCalled();
    const nextName = minted.path.slice(minted.path.lastIndexOf('/') + 1);
    storage.list.mockResolvedValue({
      data: [{ name: nextName, metadata: { size: 1000 } }],
      error: null,
    } as never);

    const saved = await attachEditorCardFile(editorUserId, row.id, minted.path, correlationId);
    expect(saved.words).toEqual({ caption: 'Keep this', note: 'room two' });
    expect(saved.hasFile).toBe(true);
    expect(saved.fileKind).toBe('video');
    expect(saved.format).toBe('reel');
    expect(saved.stage).toBe('making');
    expect(saved.scraps).toEqual([]);
    expect(cards.update).toHaveBeenCalledWith(
      expect.objectContaining({
        file_path: minted.path,
        words: expect.objectContaining({ caption: 'Keep this' }),
      })
    );
    const payload = cards.update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload.stage).toBeUndefined();
    expect(payload.scheduled_at).toBeUndefined();
    expect(payload.handoff).toBeUndefined();
    expect(storage.remove).toHaveBeenCalledWith([oldPath]);
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(minted.path);
    expect(JSON.stringify(mockedAudit.mock.calls)).not.toContain(oldPath);

    await expect(
      createEditorCardFileUpload(editorUserId, row.id, 'video/webm', correlationId)
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      attachEditorCardFile(
        editorUserId,
        row.id,
        `${doctorId}/66666666-6666-4666-8666-666666666666/${nextName}`,
        correlationId
      )
    ).rejects.toBeInstanceOf(ValidationError);

    cards.maybeSingle.mockResolvedValue({
      data: { ...handed, editor_staff_id: '77777777-7777-4777-8777-777777777777' },
      error: null,
    } as never);
    await expect(
      attachEditorCardFile(editorUserId, row.id, minted.path, correlationId)
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
