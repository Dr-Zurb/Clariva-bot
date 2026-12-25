import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  agreeHaloSense,
  HALO_SENSE_AGREE,
  HALO_SENSE_MODEL_FAILED,
  HALO_SENSE_OFF,
} from '../../../../src/services/liora/ask';
import { readWeeklyIdeas } from '../../../../src/services/liora/skills/weekly-ideas';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { writeWeeklyIdeas, type WeeklyIdeasDeps } from '../../../../src/services/liora/weekly-ideas';
import { TooManyRequestsError } from '../../../../src/utils/errors';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const ASK = {
  doctorId: 'doctor-a',
  correlationId: 'c1',
  asks: ['About Acne', 'The next part of the weekly series: Myth Monday'],
  avoid: ['Three acne mistakes', 'Follow up with Testa Dummyname'],
  audience: 'Young adults',
  language: 'English',
};

describe('writeWeeklyIdeas', () => {
  let deps: WeeklyIdeasDeps;
  let prompts: string[];
  let audits: Record<string, unknown>[];
  let answer: string;

  beforeEach(async () => {
    prompts = [];
    audits = [];
    answer = JSON.stringify({ titles: ['Why scrubbing makes acne worse', 'Hair fall after a fever'] });
    deps = {
      store: createMemoryLioraStore(),
      now: () => NOW,
      zone: async () => 'Asia/Kolkata',
      profile: async () => 'Specialty: Skin',
      callModel: async (prompt) => {
        prompts.push(prompt);
        return { text: answer, tokensSent: 9, tokensReceived: 8 };
      },
      audit: async (metadata) => {
        audits.push(metadata);
      },
      enabled: true,
      dailyLimit: 2,
      freeTotal: 300,
      isPaying: async () => true,
      isOwner: async () => false,
      modelName: 'test-model',
      patientNames: async () => ({ names: ['Testa Dummyname'], cueNames: [], available: true }),
    };
    await agreeHaloSense('doctor-a', { store: deps.store, enabled: true, now: () => NOW });
  });

  it('returns a title for each line, counts one question, and audits no words', async () => {
    await expect(writeWeeklyIdeas(ASK, deps)).resolves.toEqual([
      'Why scrubbing makes acne worse',
      'Hair fall after a fever',
    ]);
    expect(prompts[0]).toContain('1. about acne\n2. the next part of the weekly series: myth monday');
    expect(prompts[0]).toContain('- Three acne mistakes');
    expect(audits[0]).toMatchObject({ skill_key: 'weekly-ideas', outcome: 'success' });
    expect(JSON.stringify(audits)).not.toMatch(/acne|monday|Skin/i);
    await expect(writeWeeklyIdeas(ASK, deps)).resolves.toHaveLength(2);
    await expect(writeWeeklyIdeas(ASK, deps)).rejects.toBeInstanceOf(TooManyRequestsError);
  });

  it('hides a patient name in a card title, and sends nothing when the names cannot be read', async () => {
    await writeWeeklyIdeas(ASK, deps);
    expect(prompts[0]).not.toMatch(/Testa|Dummyname/);
    prompts.length = 0;
    await expect(
      writeWeeklyIdeas(ASK, { ...deps, patientNames: async () => ({ names: [], cueNames: [], available: false }) })
    ).rejects.toThrow(HALO_SENSE_MODEL_FAILED);
    expect(prompts).toEqual([]);
  });

  it('sends 60 titles at most, and still refuses an older one', async () => {
    const old = 'Why scrubbing makes acne worse';
    const avoid = [...Array.from({ length: 80 }, (_, at) => `Everyday health ${at}`), old];
    await expect(writeWeeklyIdeas({ ...ASK, avoid }, deps)).resolves.toEqual([null, 'Hair fall after a fever']);
    expect(prompts[0]).toContain('- Everyday health 59');
    expect(prompts[0]).not.toContain('- Everyday health 60');
  });

  it('does not call the model when it is off or not agreed to', async () => {
    const callModel = jest.fn(deps.callModel);
    await expect(writeWeeklyIdeas(ASK, { ...deps, callModel, enabled: false })).rejects.toThrow(HALO_SENSE_OFF);
    await expect(writeWeeklyIdeas({ ...ASK, doctorId: 'doctor-b' }, { ...deps, callModel })).rejects.toThrow(
      HALO_SENSE_AGREE
    );
    expect(callModel).not.toHaveBeenCalled();
  });

  it('says it could not answer when no title can be used', async () => {
    answer = JSON.stringify({ titles: ['Three acne mistakes', 'Guaranteed cure for hair fall'] });
    await expect(writeWeeklyIdeas(ASK, deps)).rejects.toThrow(HALO_SENSE_MODEL_FAILED);
    expect(audits[0]).toMatchObject({ outcome: 'failure' });
  });
});

describe('readWeeklyIdeas', () => {
  it('keeps the place of a title it drops', () => {
    expect(
      readWeeklyIdeas({ titles: ['Guaranteed cure for acne', '2. Hair fall after a fever', 'hair fall, after a fever!'] }, 3, [])
    ).toEqual([null, 'Hair fall after a fever', null]);
  });

  it('refuses a short list, because the titles would sit beside the wrong reasons', () => {
    expect(readWeeklyIdeas({ titles: ['One'] }, 2, [])).toBeNull();
    expect(readWeeklyIdeas(null, 1, [])).toBeNull();
  });
});
