import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  agreeHaloSense,
  HALO_SENSE_AGREE,
  HALO_SENSE_MODEL_FAILED,
  HALO_SENSE_OFF,
} from '../../../../src/services/liora/ask';
import { suggestPostingPlan, type PostingPlanDeps } from '../../../../src/services/liora/posting-plan';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { TooManyRequestsError } from '../../../../src/utils/errors';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const REPLY = { topics: ['Acne'], audience: 'Young adults', language: 'English', postsPerWeek: 3, series: '' };
const ASK = { doctorId: 'doctor-a', correlationId: 'c1' };

describe('suggestPostingPlan', () => {
  let deps: PostingPlanDeps;
  let prompts: string[];
  let audits: Record<string, unknown>[];
  let answer: string;

  beforeEach(async () => {
    prompts = [];
    audits = [];
    answer = JSON.stringify(REPLY);
    deps = {
      store: createMemoryLioraStore(),
      now: () => NOW,
      zone: async () => 'Asia/Kolkata',
      profile: async () => 'Specialty: Skin\nCity: Ludhiana',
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
    };
    await agreeHaloSense('doctor-a', { store: deps.store, enabled: true, now: () => NOW });
  });

  it('suggests a plan, counts one question, and audits no words from it', async () => {
    await expect(suggestPostingPlan(ASK, deps)).resolves.toEqual({ plan: REPLY, asksLeft: 1 });
    expect(prompts[0]).toContain('Month: December');
    expect(prompts[0]).toContain('Specialty: Skin');
    expect(JSON.stringify(audits)).not.toMatch(/Acne|Ludhiana|Skin/);
    expect(audits[0]).toMatchObject({ skill_key: 'posting-plan', outcome: 'success' });
  });

  it('does not call the model when it is off, not agreed to, or out of questions', async () => {
    const callModel = jest.fn(deps.callModel);
    await expect(suggestPostingPlan(ASK, { ...deps, callModel, enabled: false })).rejects.toThrow(HALO_SENSE_OFF);
    await expect(suggestPostingPlan({ ...ASK, doctorId: 'doctor-b' }, { ...deps, callModel })).rejects.toThrow(
      HALO_SENSE_AGREE
    );
    await expect(suggestPostingPlan(ASK, { ...deps, callModel, dailyLimit: 0 })).rejects.toBeInstanceOf(
      TooManyRequestsError
    );
    expect(callModel).not.toHaveBeenCalled();
  });

  it('says it could not answer when the reply has no topic', async () => {
    answer = JSON.stringify({ topics: ['Guaranteed glow'] });
    await expect(suggestPostingPlan(ASK, deps)).rejects.toThrow(HALO_SENSE_MODEL_FAILED);
    expect(audits[0]).toMatchObject({ outcome: 'failure' });
  });
});
