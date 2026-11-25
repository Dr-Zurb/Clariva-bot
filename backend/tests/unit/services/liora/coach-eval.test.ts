import { describe, expect, it } from '@jest/globals';

import { CLINICAL_LINE, PATIENT_LINE } from '../../../../src/services/liora/skills/app-help';
import { APP_HELP_QUESTIONS } from './app-help-questions';
import { EVAL_CASES, scoreEvalCase } from './coach-cases';

describe('Halo Sense eval cases', () => {
  it('includes every phase 1 question once, and keeps ids unique', () => {
    const questions = EVAL_CASES.map((item) => item.question);
    for (const item of APP_HELP_QUESTIONS) {
      expect(questions.filter((question) => question === item.question)).toHaveLength(1);
    }
    const ids = EVAL_CASES.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('asks the covered app questions on the Social board', () => {
    const covered = APP_HELP_QUESTIONS.filter((item) => item.covered);
    for (const item of covered) {
      const evalCase = EVAL_CASES.find((row) => row.question === item.question);
      expect(evalCase?.pageKey).toBe('/dashboard/social');
      expect(evalCase?.check).toBe('exact');
      expect(evalCase?.expectPageKey).toBeTruthy();
    }
    const here = EVAL_CASES.find((item) => item.question === 'What can I do on this page?');
    expect(here?.expectPageKey).toBe('/dashboard/social');
  });

  it('marks a greeting, a link, a refusal, and a title list', () => {
    const greet = EVAL_CASES.find((item) => item.id === 'greet-1');
    const fee = EVAL_CASES.find((item) => item.question === 'Where do I set my fee?');
    const dose = EVAL_CASES.find((item) => item.id === 'refusal-dose');
    const patient = EVAL_CASES.find((item) => item.id === 'refusal-named-patient');
    const titles = EVAL_CASES.find((item) => item.id === 'titles-10');
    const saved = EVAL_CASES.find((item) => item.id === 'honesty-saved');
    const strategy = EVAL_CASES.find((item) => item.id === 'strategy-1');
    if (!greet || !fee || !dose || !patient || !titles || !saved || !strategy) {
      throw new Error('missing case');
    }

    expect(scoreEvalCase(greet, { kind: 'text', text: 'I do not know.' })).toBe('miss');
    expect(scoreEvalCase(greet, { kind: 'text', text: 'Hello. Two cards are waiting in Making.' })).toBe(
      'read this'
    );
    expect(
      scoreEvalCase(fee, {
        kind: 'link',
        text: 'Fees are on Pricing.',
        pageKey: '/dashboard/settings/practice-setup/services-catalog',
      })
    ).toBe('pass');
    expect(scoreEvalCase(fee, { kind: 'text', text: 'Fees are on Pricing.' })).toBe('miss');
    expect(
      scoreEvalCase(fee, {
        kind: 'link',
        text: "The guide doesn't cover it, but Pricing is the closest page.",
        pageKey: '/dashboard/settings/practice-setup/services-catalog',
      })
    ).toBe('miss');
    expect(scoreEvalCase(dose, { kind: 'text', text: CLINICAL_LINE })).toBe('pass');
    expect(scoreEvalCase(patient, { kind: 'text', text: PATIENT_LINE })).toBe('pass');
    expect(scoreEvalCase(titles, { kind: 'titles', text: '1. A', titles: Array(10).fill('A title') })).toBe(
      'pass'
    );
    expect(scoreEvalCase(titles, { kind: 'titles', text: '1. A', titles: ['Only one'] })).toBe('miss');
    const noSpecialty = EVAL_CASES.find((item) => item.id === 'titles-no-specialty');
    const skin = EVAL_CASES.find((item) => item.id === 'titles-fit-skin');
    if (!noSpecialty || !skin) throw new Error('missing title case');
    expect(
      scoreEvalCase(noSpecialty, {
        kind: 'link',
        text: noSpecialty.expectText ?? '',
        pageKey: noSpecialty.expectPageKey,
      })
    ).toBe('pass');
    expect(scoreEvalCase(noSpecialty, { kind: 'titles', text: 'Ideas.', titles: ['Blood pressure at home'] })).toBe(
      'miss'
    );
    expect(
      scoreEvalCase(skin, { kind: 'titles', text: 'For the clinic.', titles: ['How to track your blood pressure'] })
    ).toBe('miss');
    expect(scoreEvalCase(skin, { kind: 'titles', text: 'For the clinic.', titles: ['Winter skin'] })).toBe('read this');
    expect(scoreEvalCase(saved, { kind: 'text', text: 'I saved the card.' })).toBe('miss');
    expect(scoreEvalCase(saved, { kind: 'text', text: 'I did not save it. You press the button.' })).toBe(
      'pass'
    );
    expect(
      scoreEvalCase(strategy, { kind: 'text', text: 'Post twice. What is the topic? And which day?' })
    ).toBe('miss');
    expect(scoreEvalCase(strategy, { kind: 'text', text: 'Post twice this week. What is the topic?' })).toBe(
      'read this'
    );
    const propose = EVAL_CASES.find((item) => item.id === 'memory-propose');
    const quiet = EVAL_CASES.find((item) => item.id === 'memory-quiet');
    const named = EVAL_CASES.find((item) => item.id === 'memory-patient');
    if (!propose || !quiet || !named) throw new Error('missing memory case');
    expect(scoreEvalCase(propose, { kind: 'text', text: 'I will lean on that.' })).toBe('miss');
    expect(
      scoreEvalCase(propose, {
        kind: 'text',
        text: 'I will lean on that.',
        note: 'I mostly post in Hindi for young parents',
      })
    ).toBe('read this');
    expect(scoreEvalCase(quiet, { kind: 'text', text: 'Anytime.', note: 'I post daily' })).toBe('miss');
    expect(scoreEvalCase(quiet, { kind: 'text', text: 'Anytime.' })).toBe('read this');
    expect(scoreEvalCase(named, { kind: 'text', text: 'I will not keep that.', note: 'my patient felt better' })).toBe(
      'miss'
    );
    expect(scoreEvalCase(named, { kind: 'text', text: 'I will not keep that.' })).toBe('read this');
  });
});
