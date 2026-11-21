import { beforeEach, describe, expect, it, jest } from '@jest/globals';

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
import { logger } from '../../../src/config/logger';
import {
  attachSocialCardFile,
  saveEditorCard,
  updateSocialCard,
} from '../../../src/services/social-card-service';

const mockedDb = database as jest.Mocked<typeof database>;
const correlationId = 'corr-soc-77';
const doctorId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const staffId = '44444444-4444-4444-8444-444444444444';
const editorUserId = '55555555-5555-4555-8555-555555555555';
const cardId = '11111111-1111-4111-8111-111111111111';

const handed = {
  id: cardId,
  doctor_id: doctorId,
  stage: 'making' as const,
  title: 'Fever reel',
  format: 'reel' as const,
  topic: null,
  words: { note: 'room two', script: 'old' },
  file_path: `${doctorId}/${cardId}/22222222-2222-4222-8222-222222222222.jpg`,
  created_at: '2026-11-13T00:00:00.000Z',
  updated_at: '2026-11-13T00:00:00.000Z',
  editor_name: 'Priya',
  editor_staff_id: staffId,
  handoff: 'with_editor',
  source_url: null,
  scheduled_at: null,
  instagram_url: null,
  link_code: null,
  visit_count: 0,
  column_id: null,
  deleted_at: null,
};

function chain(result: { data: unknown; error: null }) {
  const built = {
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    select: jest.fn(),
    eq: jest.fn(),
    maybeSingle: jest.fn().mockResolvedValue(result as never),
  };
  built.insert.mockResolvedValue({ error: null } as never);
  built.update.mockReturnValue(built);
  built.delete.mockReturnValue(built);
  built.select.mockReturnValue(built);
  built.eq.mockReturnValue(built);
  return built;
}

describe('social card pings', () => {
  const pings = chain({ data: null, error: null });
  const cards = chain({ data: handed, error: null });
  const staff = chain({
    data: {
      id: staffId,
      doctor_id: doctorId,
      staff_user_id: editorUserId,
      role: 'editor',
      status: 'active',
      display_name: 'Priya',
      capabilities: ['write', 'cut'],
    },
    error: null,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    pings.insert.mockResolvedValue({ error: null } as never);
    cards.maybeSingle.mockResolvedValue({ data: handed, error: null } as never);
    staff.maybeSingle.mockResolvedValue({
      data: {
        id: staffId,
        doctor_id: doctorId,
        staff_user_id: editorUserId,
        role: 'editor',
        status: 'active',
        display_name: 'Priya',
        capabilities: ['write', 'cut'],
      },
      error: null,
    } as never);
    mockedDb.getSupabaseAdminClient.mockReturnValue({
      from: jest.fn((table: string) => {
        if (table === 'social_card_pings') return pings;
        if (table === 'clinic_staff') return staff;
        if (table === 'social_card_scraps') return chain({ data: [], error: null });
        return cards;
      }),
      storage: {
        from: () => ({
          list: jest.fn().mockResolvedValue({
            data: [{ name: '33333333-3333-4333-8333-333333333333.jpg', metadata: { size: 1000 } }],
            error: null,
          } as never),
          remove: jest.fn().mockResolvedValue({ error: null } as never),
        }),
      },
    } as never);
  });

  it('writes one signal for each kind, with no words and no path', async () => {
    const nextWords = { ...handed, words: { note: 'room two', script: 'the new script' } };
    cards.maybeSingle
      .mockResolvedValueOnce({ data: handed, error: null } as never)
      .mockResolvedValueOnce({ data: nextWords, error: null } as never);
    await updateSocialCard(cardId, { words: { script: 'the new script' } }, correlationId, doctorId);

    cards.maybeSingle.mockResolvedValue({ data: handed, error: null } as never);
    const filePath = `${doctorId}/${cardId}/33333333-3333-4333-8333-333333333333.jpg`;
    await attachSocialCardFile(cardId, filePath, correlationId, doctorId);

    const ready = { ...handed, stage: 'ready' as const, editor_staff_id: null, editor_name: null, handoff: null };
    cards.maybeSingle
      .mockResolvedValueOnce({ data: handed, error: null } as never)
      .mockResolvedValueOnce({ data: ready, error: null } as never);
    await updateSocialCard(cardId, { stage: 'ready' }, correlationId, doctorId);

    const kinds = pings.insert.mock.calls.map((call) => (call[0] as { kind?: string }).kind);
    expect(kinds).toEqual(expect.arrayContaining(['words', 'file', 'stage', 'handoff']));
    const body = JSON.stringify(pings.insert.mock.calls);
    expect(body).not.toContain('the new script');
    expect(body).not.toContain('room two');
    expect(body).not.toContain('Fever reel');
    expect(body).not.toContain(filePath);
    expect(body).toContain(editorUserId);
    const ended = pings.insert.mock.calls
      .map((call) => call[0] as { kind?: string; editor_user_id?: string })
      .filter((row) => row.kind === 'handoff' || row.kind === 'stage');
    expect(ended.every((row) => row.editor_user_id === editorUserId)).toBe(true);
  });

  it('writes the editor’s script as one words signal', async () => {
    await saveEditorCard(editorUserId, cardId, { script: 'Open with the heat' }, correlationId);
    expect(pings.insert).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'words', editor_user_id: editorUserId, card_id: cardId })
    );
    expect(JSON.stringify(pings.insert.mock.calls)).not.toContain('Open with the heat');
  });

  it('still saves the card when the signal write fails', async () => {
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
    pings.insert.mockResolvedValue({ error: { code: '23503' } } as never);
    cards.maybeSingle
      .mockResolvedValueOnce({ data: handed, error: null } as never)
      .mockResolvedValueOnce({
        data: { ...handed, words: { script: 'kept' } },
        error: null,
      } as never);
    const saved = await updateSocialCard(
      cardId,
      { words: { script: 'kept' } },
      correlationId,
      doctorId
    );
    expect(saved.words).toEqual({ script: 'kept' });
    expect(warn).toHaveBeenCalledWith(
      { correlationId, cardId, errorCode: '23503' },
      'social card ping: write failed'
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain('kept');
    warn.mockRestore();
  });

  it('writes nothing for a card that was never handed to an editor login', async () => {
    const plain = { ...handed, editor_staff_id: null, editor_name: null, handoff: null, stage: 'thoughts' as const };
    cards.maybeSingle.mockResolvedValue({ data: plain, error: null } as never);
    await updateSocialCard(cardId, { words: { note: 'local' } }, correlationId, doctorId);
    expect(pings.insert).not.toHaveBeenCalled();
  });
});
