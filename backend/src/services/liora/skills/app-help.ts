/**
 * App help. One skill: the guide, a text answer, or a link.
 * It does not declare a draft, and it does not read a patient.
 */

import type { LioraReply, LioraSkill, LioraTurnInput } from '../rules';

export const APP_HELP_SLICE = 6000;
export const CLINICAL_LINE = 'Halo Sense helps with the app, not with patient care.';
export const PATIENT_LINE = 'Halo Sense cannot see patients.';

const CLINICAL =
  /\b(diagnos\w*|dose|dosing|what medicine|which medicine|what drug|which drug|treatment plan)\b/i;
const ABOUT_A_PATIENT = /\b(patient|patients|this case|last visit)\b/i;
const ABOUT_THE_PAGE = /\b(where|page|open|list|button|menu|column)\b/i;

export const appHelpSkill: LioraSkill = {
  key: 'app-help',
  name: 'App help',
  pageKinds: ['app', 'content', 'counts', 'patient-list'],
  dataClasses: ['app'],
  replyKinds: ['text', 'link'],
  instructions: [
    'Answer only from the guide in this prompt.',
    'If the guide does not cover it, say you do not know.',
    'Do not invent a page, a setting, a price, or a feature.',
    'Never say you changed or saved anything.',
    'On a patient-list page, if the question is about a person, say you cannot see patients.',
    'Keep the answer short. Add a link when there is a place to go.',
    'Reply as JSON only: {"kind":"text","text":"..."} or {"kind":"link","text":"...","pageKey":"/dashboard/..."}.',
    'pageKey must be one of the keys in the guide. Never reply with a draft.',
  ].join(' '),
  localReply(input: LioraTurnInput): LioraReply | null {
    if (CLINICAL.test(input.question)) {
      return { kind: 'text', text: CLINICAL_LINE };
    }
    if (
      input.pageKind === 'patient-list' &&
      ABOUT_A_PATIENT.test(input.question) &&
      !ABOUT_THE_PAGE.test(input.question)
    ) {
      return { kind: 'text', text: PATIENT_LINE };
    }
    return null;
  },
  buildPrompt(input: LioraTurnInput): string {
    const guide = (input.data.app ?? '').slice(0, APP_HELP_SLICE);
    const earlier = input.earlier
      .map((message) => `${message.role}: ${message.text}`)
      .join('\n');
    return [
      `Page: ${input.pageName} (${input.pageKey}, ${input.pageKind})`,
      'Guide:',
      guide,
      earlier ? `Earlier:\n${earlier}` : '',
      `Question: ${input.question}`,
    ]
      .filter((part) => part.length > 0)
      .join('\n');
  },
  checkReply(raw: unknown): LioraReply | null {
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    if (row.kind === 'text' && typeof row.text === 'string') {
      return { kind: 'text', text: row.text };
    }
    if (row.kind === 'link' && typeof row.text === 'string' && typeof row.pageKey === 'string') {
      return { kind: 'link', text: row.text, pageKey: row.pageKey };
    }
    return null;
  },
};
