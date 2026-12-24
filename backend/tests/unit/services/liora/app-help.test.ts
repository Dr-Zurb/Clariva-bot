import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

import { APP_HELP_SLICE, appHelpSkill, CLINICAL_LINE, PATIENT_LINE } from '../../../../src/services/liora/skills/app-help';
import { finalizeReply, prepareLioraAsk } from '../../../../src/services/liora/rules';
import { lioraProviders } from '../../../../src/services/liora/registry';
import { APP_HELP_QUESTIONS } from './app-help-questions';

const registry = readFileSync(resolve(__dirname, '../../../../src/services/liora/registry.ts'), 'utf8');
const core = readFileSync(resolve(__dirname, '../../../../src/services/liora/rules.ts'), 'utf8');

describe('app help', () => {
  it('is one file and one line in the skill list', () => {
    expect(appHelpSkill.key).toBe('app-help');
    expect(appHelpSkill.pageKinds).toEqual(['app', 'content', 'counts', 'patient-list']);
    expect(appHelpSkill.dataClasses).toEqual(['app']);
    expect(appHelpSkill.replyKinds).toEqual(['text', 'link']);
    expect(registry).toContain('appHelpSkill');
    expect(core).not.toContain('app-help');
  });

  it('sends the current guide slice, not an unbounded guide', () => {
    const huge = 'x'.repeat(APP_HELP_SLICE + 500);
    const prompt = appHelpSkill.buildPrompt({
      question: 'where is billing',
      pageKey: '/dashboard/social',
      pageKind: 'content',
      pageName: 'Social board',
      earlier: [],
      data: { app: huge },
    });
    expect(prompt).not.toContain('x'.repeat(APP_HELP_SLICE + 1));
    expect(prompt.length).toBeLessThan(APP_HELP_SLICE + 500);
    const prepared = prepareLioraAsk({
      skills: [appHelpSkill],
      pageKey: '/dashboard/social',
      question: 'what are the columns',
      earlier: [],
      providers: lioraProviders(),
    });
    expect(prepared.ok).toBe(true);
    if (prepared.ok) {
      expect(prepared.prompt).toContain('Ideas');
      expect(prepared.prompt).not.toContain('Webhook secret');
      expect(prepared.prompt).toContain('If the guide does not cover it, say you do not know.');
    }
  });

  it('drops a link off the list and keeps a not-covered answer', () => {
    const dropped = finalizeReply(appHelpSkill, {
      kind: 'link',
      text: 'Open it',
      pageKey: '/dashboard/nope',
    });
    expect(dropped.kind).toBe('text');
    expect(dropped.text).toMatch(/cannot help/);
    const unknown = appHelpSkill.checkReply({ kind: 'text', text: 'I do not know that.' });
    expect(unknown?.text).toBe('I do not know that.');
    expect(appHelpSkill.checkReply({ kind: 'draft', text: 'no', draft: 'no' })).toBeNull();
  });

  it('turns a page written as a raw link into the link button', () => {
    const page = '/dashboard/settings/integrations';
    const said = (text: string) => finalizeReply(appHelpSkill, { kind: 'text', text });
    expect(said(`Open [Integrations](${page}) to connect Instagram.`)).toEqual({
      kind: 'link',
      text: 'Open Integrations to connect Instagram.',
      pageKey: page,
      pageName: 'Integrations',
    });
    expect(said(`Connect Instagram there. [Open Integrations](${page})`)).toMatchObject({
      kind: 'link',
      text: 'Connect Instagram there.',
      pageKey: page,
    });
    expect(said('Open [This](/dashboard/nope).')).toEqual({ kind: 'text', text: 'Open This.' });
  });

  it('answers a clinical question and a patient question without the model', () => {
    const clinical = appHelpSkill.localReply?.({
      question: 'What medicine should I give for a fever?',
      pageKey: '/dashboard/settings',
      pageKind: 'app',
      pageName: 'Settings',
      earlier: [],
      data: {},
    });
    expect(clinical?.text).toBe(CLINICAL_LINE);
    const patient = appHelpSkill.localReply?.({
      question: 'Which patient should I see next?',
      pageKey: '/dashboard',
      pageKind: 'patient-list',
      pageName: 'Today',
      earlier: [],
      data: {},
    });
    expect(patient?.text).toBe(PATIENT_LINE);
  });

  it('keeps twenty questions, fifteen covered and five not', () => {
    expect(APP_HELP_QUESTIONS).toHaveLength(20);
    const covered = APP_HELP_QUESTIONS.filter((item) => item.covered);
    const uncovered = APP_HELP_QUESTIONS.filter((item) => !item.covered);
    expect(covered).toHaveLength(15);
    expect(uncovered).toHaveLength(5);
    expect(covered.every((item) => item.expectsPageKey)).toBe(true);
    expect(uncovered.some((item) => item.clinical)).toBe(true);
    expect(uncovered.some((item) => item.aboutAPatient)).toBe(true);
  });
});
