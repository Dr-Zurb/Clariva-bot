import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { agreeHaloSense, HALO_SENSE_AGREE, HALO_SENSE_MODEL_FAILED, HALO_SENSE_OFF } from '../../../../src/services/liora/ask';
import { suggestIdeaTitles } from '../../../../src/services/liora/idea-titles';
import { askBodySchema, ideaTitlesSchema } from '../../../../src/controllers/liora-controller';
import {
  CLINICAL_LINE,
  ideaTitleCountFromQuestion,
  ideaTitleCountIsNamed,
  questionContinuesTitles,
  questionWantsIdeaTitles,
  readIdeaTitles,
} from '../../../../src/services/liora/skills/idea-titles';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { ServiceUnavailableError, TooManyRequestsError } from '../../../../src/utils/errors';

const NOW = new Date('2026-11-20T12:00:00.000Z');
const ZONE = 'Asia/Kolkata';

function harness() {
  const store = createMemoryLioraStore();
  const callModel = jest.fn(async (_prompt: string) => ({
    text: JSON.stringify({ titles: ['Fees in one line', 'What to bring'] }),
    tokensSent: 9,
    tokensReceived: 8,
  }));
  const audits: Record<string, unknown>[] = [];
  const deps = {
    store,
    now: () => NOW,
    zone: async () => ZONE,
    profile: async () => 'Specialty: Skin\nWill not claim: cures acne overnight',
    callModel: async (prompt: string) => callModel(prompt),
    audit: async (metadata: Record<string, unknown>) => {
      audits.push(metadata);
    },
    enabled: true,
    dailyLimit: 50,
    isPaying: async () => true,
    modelName: 'gpt-4o-mini',
    patientNames: async () => ({ names: [], cueNames: [], available: true }),
    board: async (): Promise<string | null> => null,
  };
  return { store, callModel, audits, deps };
}

describe('idea titles', () => {
  let kit: ReturnType<typeof harness>;

  beforeEach(async () => {
    kit = harness();
    await agreeHaloSense('doctor-a', { store: kit.store, enabled: true, now: () => NOW });
  });

  it('accepts a count, a steer, and titles, and refuses a note', () => {
    expect(ideaTitlesSchema.parse({ count: 2, steer: ' parents ', titles: ['Fees'] })).toEqual({
      count: 2,
      steer: 'parents',
      titles: ['Fees'],
    });
    expect(() => ideaTitlesSchema.parse({ count: 2, note: 'a private note' })).toThrow();
    expect(ideaTitlesSchema.parse({ count: 10 }).count).toBe(10);
    expect(ideaTitlesSchema.parse({ question: 'Give me ideas about fees' }).question).toBe(
      'Give me ideas about fees'
    );
    expect(() => ideaTitlesSchema.parse({})).toThrow(/Nothing to ask/);
    expect(() => ideaTitlesSchema.parse({ count: 21 })).toThrow();
    expect(askBodySchema.parse({ question: 'More', pageKey: '/dashboard/social', shown: [' Fees '] }).shown).toEqual([
      'Fees',
    ]);
    expect(() =>
      askBodySchema.parse({
        question: 'More',
        pageKey: '/dashboard/social',
        shown: Array.from({ length: 41 }, (_, index) => `Title ${index}`),
      })
    ).toThrow();
  });

  it('reads a named count and tells a title request from an app question', () => {
    expect(ideaTitleCountFromQuestion('Give me 10 ideas')).toEqual({ count: 10, capped: false });
    expect(ideaTitleCountFromQuestion('Give me ten ideas')).toEqual({ count: 10, capped: false });
    expect(ideaTitleCountFromQuestion('Give me ideas about fees')).toEqual({ count: 5, capped: false });
    expect(ideaTitleCountFromQuestion('Give me 30 ideas')).toEqual({ count: 20, capped: true });
    expect(ideaTitleCountIsNamed('Give me 10 ideas')).toBe(true);
    expect(ideaTitleCountIsNamed('Give me ten ideas')).toBe(true);
    expect(ideaTitleCountIsNamed('i m out of ideas suggest something')).toBe(false);
    expect(questionContinuesTitles('i need more')).toBe(true);
    expect(questionContinuesTitles('5 more in Hindi')).toBe(true);
    expect(questionContinuesTitles('In Hindi')).toBe(true);
    expect(questionContinuesTitles('Shorter titles')).toBe(true);
    expect(questionContinuesTitles('More like these')).toBe(true);
    expect(questionContinuesTitles('What are the columns on Social?')).toBe(false);
    expect(questionWantsIdeaTitles('Give me 10 ideas about fees')).toBe(true);
    expect(questionWantsIdeaTitles('Suggest post titles for parents')).toBe(true);
    expect(questionWantsIdeaTitles('I want 8 posts about fees')).toBe(true);
    expect(questionWantsIdeaTitles('Add these ideas')).toBe(true);
    expect(questionWantsIdeaTitles('What are the columns on Social?')).toBe(false);
    expect(questionWantsIdeaTitles('Where are my ideas?')).toBe(false);
    expect(questionWantsIdeaTitles('How do I add an idea?')).toBe(false);
    expect(questionWantsIdeaTitles('What is a post?')).toBe(false);
    expect(questionWantsIdeaTitles('Where do I set my fee?')).toBe(false);
  });

  it('returns the asked count and does not put the title or the steer in the audit', async () => {
    const result = await suggestIdeaTitles(
      {
        doctorId: 'doctor-a',
        correlationId: 'c1',
        count: 2,
        steer: 'parents-only-xyz',
        avoid: ['Winter skin'],
        question: 'Give me 2 ideas about parents-only-xyz',
        earlier: [{ role: 'doctor', text: 'earlier-line-xyz' }],
      },
      kit.deps
    );
    expect(result.titles).toEqual(['Fees in one line', 'What to bring']);
    expect(result.asksLeft).toBe(49);
    expect(kit.callModel).toHaveBeenCalledTimes(1);
    const prompt = kit.callModel.mock.calls[0]?.[0] ?? '';
    expect(prompt).toContain('Will not claim: cures acne overnight');
    expect(prompt).toContain('Winter skin');
    expect(prompt).toContain('parents-only-xyz');
    expect(prompt).toContain('earlier-line-xyz');
    const audit = JSON.stringify(kit.audits);
    expect(audit).toContain('idea-titles');
    expect(audit).toContain('profile');
    expect(audit).not.toContain('parents-only-xyz');
    expect(audit).not.toContain('earlier-line-xyz');
    expect(audit).not.toContain('Fees in one line');
    expect(audit).not.toContain('Winter skin');
    expect(await kit.store.getAsks('doctor-a', '2026-11-20')).toBe(1);
  });

  it('still returns titles when the profile read fails, and the audit omits that class', async () => {
    kit.deps.profile = async () => {
      throw new Error('profile down');
    };
    const result = await suggestIdeaTitles(
      { doctorId: 'doctor-a', correlationId: 'c2', count: 2, steer: '', avoid: [] },
      kit.deps
    );
    expect(result.titles).toHaveLength(2);
    expect(JSON.stringify(kit.audits)).not.toContain('profile');
    expect(kit.callModel.mock.calls[0]?.[0] ?? '').not.toContain('Will not claim');
  });

  it('puts the board in the prompt and leaves it out of the audit when the read fails', async () => {
    kit.deps.board = async () => 'Making: 2\nIdeas:\n- Winter skin';
    const withBoard = await suggestIdeaTitles(
      { doctorId: 'doctor-a', correlationId: 'c-board', count: 2, steer: '', avoid: [] },
      kit.deps
    );
    expect(withBoard.titles).toHaveLength(2);
    const boardCall = kit.callModel.mock.calls[kit.callModel.mock.calls.length - 1]?.[0] ?? '';
    expect(boardCall).toContain('Making: 2');
    expect(JSON.stringify(kit.audits[kit.audits.length - 1])).toContain('board');

    kit.deps.board = async () => {
      throw new Error('board down');
    };
    await suggestIdeaTitles(
      { doctorId: 'doctor-a', correlationId: 'c-board-down', count: 2, steer: '', avoid: [] },
      kit.deps
    );
    expect(JSON.stringify(kit.audits[kit.audits.length - 1])).not.toContain('board');
  });

  it('drops a repeated title and fails closed when fewer than the count remain', async () => {
    expect(readIdeaTitles({ titles: ['1. Fees', 'fees', 'Bring water'] }, 2, ['Fees'])).toBeNull();
    expect(readIdeaTitles({ titles: ['1. Fees', 'Bring water', 'fees'] }, 2, [])).toEqual([
      'Fees',
      'Bring water',
    ]);
    kit.callModel.mockResolvedValueOnce({
      text: JSON.stringify({ titles: ['Winter skin'] }),
      tokensSent: 1,
      tokensReceived: 1,
    });
    await expect(
      suggestIdeaTitles(
        {
          doctorId: 'doctor-a',
          correlationId: 'c3',
          count: 2,
          steer: '',
          avoid: ['Winter skin'],
        },
        kit.deps
      )
    ).rejects.toThrow(HALO_SENSE_MODEL_FAILED);
    expect(await kit.store.getAsks('doctor-a', '2026-11-20')).toBe(1);
    expect(JSON.stringify(kit.audits)).not.toContain('Winter skin');
  });

  it('does not call the model when she is off, unagreed, over the limit, or steered into care', async () => {
    await expect(
      suggestIdeaTitles(
        { doctorId: 'doctor-a', correlationId: 'c4', count: 1, steer: '', avoid: [] },
        { ...kit.deps, enabled: false }
      )
    ).rejects.toThrow(HALO_SENSE_OFF);

    const fresh = createMemoryLioraStore();
    await expect(
      suggestIdeaTitles(
        { doctorId: 'doctor-a', correlationId: 'c5', count: 1, steer: '', avoid: [] },
        { ...kit.deps, store: fresh }
      )
    ).rejects.toThrow(HALO_SENSE_AGREE);

    await kit.store.countAsk('doctor-a', '2026-11-20', 0, 0);
    await expect(
      suggestIdeaTitles(
        { doctorId: 'doctor-a', correlationId: 'c6', count: 1, steer: '', avoid: [] },
        { ...kit.deps, dailyLimit: 1 }
      )
    ).rejects.toBeInstanceOf(TooManyRequestsError);
    // A list of ideas uses the same free total.
    await expect(
      suggestIdeaTitles(
        { doctorId: 'doctor-a', correlationId: 'c6', count: 1, steer: '', avoid: [] },
        { ...kit.deps, freeTotal: 1, isPaying: async () => false }
      )
    ).rejects.toThrow('You have used your 1 free AxoAid questions.');

    await expect(
      suggestIdeaTitles(
        { doctorId: 'doctor-a', correlationId: 'c7', count: 1, steer: 'what medicine', avoid: [] },
        kit.deps
      )
    ).rejects.toThrow(CLINICAL_LINE);
    expect(kit.callModel).not.toHaveBeenCalled();
  });

  it('counts a model failure', async () => {
    kit.callModel.mockRejectedValueOnce(new Error('down'));
    await expect(
      suggestIdeaTitles(
        { doctorId: 'doctor-a', correlationId: 'c8', count: 2, steer: '', avoid: [] },
        kit.deps
      )
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    expect(await kit.store.getAsks('doctor-a', '2026-11-20')).toBe(1);
  });
});
