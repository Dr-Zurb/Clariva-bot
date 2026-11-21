/**
 * A draft of the note on an open idea.
 * It names that page, so the Social board keeps app help.
 */

import type { LioraReply, LioraSkill, LioraTurnInput } from '../rules';
import { CLINICAL_LINE } from './app-help';

export const IDEA_PAGE_KEY = '/dashboard/social/idea';

const CLINICAL =
  /\b(diagnos\w*|dose|dosing|what medicine|which medicine|what drug|which drug|treatment plan)\b/i;

export const ideaNoteSkill: LioraSkill = {
  key: 'idea-note',
  name: 'Idea note',
  pageKeys: [IDEA_PAGE_KEY],
  pageKinds: ['content'],
  dataClasses: ['profile', 'content'],
  replyKinds: ['text', 'draft'],
  instructions: [
    'Draft the note for this idea.',
    'The draft says who it is for, the point, and what the doctor would say.',
    'It is not a caption, a hook, a script, or a first comment.',
    'Do not diagnose, name a medicine, or name a dose.',
    'Do not say you saved the card.',
    'Use the languages in the profile when they are listed.',
    'Do not claim anything the profile says the doctor will not claim.',
    'If the question is not about this idea, reply with text that you cannot help with that here.',
    'Reply as JSON only: {"kind":"draft","text":"A short line","draft":"the note"} or {"kind":"text","text":"..."}.',
  ].join(' '),
  localReply(input: LioraTurnInput): LioraReply | null {
    if (CLINICAL.test(input.question)) {
      return { kind: 'text', text: CLINICAL_LINE };
    }
    return null;
  },
  buildPrompt(input: LioraTurnInput): string {
    return [
      `Page: ${input.pageName}`,
      input.data.profile ? `Profile:\n${input.data.profile}` : '',
      input.data.content ?? '',
      `Question: ${input.question}`,
    ]
      .filter((part) => part.length > 0)
      .join('\n');
  },
  checkReply(raw: unknown): LioraReply | null {
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    if (row.kind === 'draft' && typeof row.draft === 'string') {
      const text = typeof row.text === 'string' ? row.text : 'Here is a draft of the note.';
      return { kind: 'draft', text, draft: row.draft };
    }
    if (row.kind === 'text' && typeof row.text === 'string') {
      return { kind: 'text', text: row.text };
    }
    return null;
  },
};
