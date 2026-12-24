/**
 * The coach on the Social board.
 * She talks, and she decides when a title list is the answer.
 * An app question still comes from the guide. A named count stays on the title skill.
 */

import {
  LIORA_COACH_MAX_TOKENS,
  LIORA_COACH_TEMPERATURE,
  LIORA_COACH_TEXT_LIMIT,
  type LioraReply,
  type LioraSkill,
  type LioraTurnInput,
  withOfferedNote,
} from '../rules';
import { CLINICAL_LINE, PATIENT_LINE } from './app-help';
import { NEVER_WRITE } from './never';
import {
  ideaTitleCountFromQuestion,
  ideaTitleReplyText,
  questionContinuesTitles,
  questionWantsIdeaTitles,
  readIdeaTitles,
} from './idea-titles';

/** Asked once, when no specialty is saved and this chat has not named one. */
export const PRACTICE_ASK = 'What do you practise? I will use that for ideas in this chat.';
export const PRACTICE_PAGE = '/dashboard/settings/practice-setup/practice-info';

export function profileHasSpecialty(profile: string | null | undefined): boolean {
  return /^Specialty:\s*\S/m.test(profile ?? '');
}

/** True after she asked what they practise and the doctor answered later in this chat. */
export function practiceAnswered(earlier: readonly { role: string; text: string }[]): boolean {
  let askedAt = -1;
  earlier.forEach((message, index) => {
    if (message.role === 'assistant' && message.text.includes('What do you practise?')) askedAt = index;
  });
  if (askedAt < 0) return false;
  return earlier.slice(askedAt + 1).some((message) => message.role === 'doctor' && message.text.trim().length > 0);
}

const CLINICAL =
  /\b(diagnos\w*|dose|dosing|what medicine|which medicine|what drug|which drug|treatment plan)\b/i;
const ABOUT_A_PATIENT = /\b(patient|patients|this case|last visit)\b/i;
const ABOUT_THE_PAGE = /\b(where|page|open|list|button|menu|column)\b/i;
const ACK =
  /^(ok|okay|k|kk|sure|yes|yeah|yep|yup|haan|han|theek|theek hai|accha|achha|alright|cool|fine|got it|thanks|thank you)\.?!?$/i;

function isFollowUp(input: LioraTurnInput | undefined): boolean {
  return Boolean(input && input.earlier.length > 0 && ACK.test(input.question.trim()));
}

function isFreshGreeting(text: string): boolean {
  if (/\bi(?:'|’)m here with you\b|\bi am here with you\b/i.test(text)) return true;
  if (!/^(hi|hello|hey|heyo)\b/i.test(text.trim())) return false;
  return !/\b(making|ideas|chosen|ready|card|post|reel|hook|caption)\b/i.test(text);
}

function lastAsked(earlier: LioraTurnInput['earlier']): string | null {
  for (let index = earlier.length - 1; index >= 0; index -= 1) {
    const message = earlier[index];
    if (!message || message.role !== 'assistant') continue;
    const sentences = message.text
      .split(/(?<=\?)\s+/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 0);
    for (let sentence = sentences.length - 1; sentence >= 0; sentence -= 1) {
      const line = sentences[sentence];
      if (line?.includes('?')) return line;
    }
    return null;
  }
  return null;
}

export const coachSkill: LioraSkill = {
  key: 'coach',
  name: 'Coach',
  pageKeys: ['/dashboard/social'],
  pageKinds: ['content'],
  dataClasses: ['app', 'profile', 'board', 'notes'],
  replyKinds: ['text', 'link', 'titles'],
  temperature: LIORA_COACH_TEMPERATURE,
  maxTokens: LIORA_COACH_MAX_TOKENS,
  textLimit: LIORA_COACH_TEXT_LIMIT,
  instructions: [
    'You are AxoAid, this doctor\'s partner for their social media, on the board they have open.',
    'Be warm, plain, and short. A greeting mentions the board. With no earlier turn, a short line, or the same unclear line again, is still a greeting. Do not ask what they meant. When earlier turns are present, a short reply continues that talk. Do not greet again.',
    'On what to post, how often, or a slow week, give a real opinion and a reason. Ask one question back when the answer would change your advice.',
    'Answer in the language the doctor writes in. Lean on the languages in the profile for post ideas.',
    'When they ask how the app works, answer only from the guide and link the page that sets it. Slot length is Booking rules. The timezone is Practice info. A list of visits is Appointments. Say what the linked page is for. Do not say the guide does not cover a page you linked. If the guide has no page for it, say you are not sure and name the nearest page in the guide. Never invent a page, a setting, a price, or a feature.',
    'Talk that is not about the app is not held to the guide.',
    'Never say you saved, posted, moved, or changed anything. You can name the button the doctor presses.',
    'When the doctor states one lasting fact about themselves or their social work, add one note they could keep. One short line, at most 160 characters. Skip greetings, questions, and one-off remarks. Skip a note already under Notes, and a line already marked Proposed in this conversation. Never a patient, and never anyone\'s health. Put it on the JSON as note. Omit note when there is nothing to keep.',
    'Do not write a hook, a caption, a script, or a first comment. If they ask, say that is coming.',
    'When they want post ideas, or they ask for more, different ones, more like these, in Hindi, or shorter titles after a list, answer with a title list. Use 5 titles unless they name a count, and never more than 20. A language they name wins, otherwise use the profile languages. Shorter titles are shorter versions of the last list. Do not repeat a title already in Ideas or already shown in this chat. The short line is one sentence, not the numbered list. Use the board: skip topics already there and fill what is missing. Fit the titles to the specialty and the city.',
    `In a title list: ${NEVER_WRITE}`,
    'Reply as JSON only: {"kind":"text","text":"..."} or {"kind":"link","text":"...","pageKey":"/dashboard/..."}. A title list is {"kind":"titles","text":"...","titles":["..."]}. Add "note" only on a text or link reply, and only when there is a line to keep.',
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
    const wantsList = questionWantsIdeaTitles(input.question) || questionContinuesTitles(input.question);
    const profile = input.data.profile;
    if (
      wantsList &&
      profile !== undefined &&
      !profileHasSpecialty(profile) &&
      !practiceAnswered(input.earlier)
    ) {
      return { kind: 'link', text: PRACTICE_ASK, pageKey: PRACTICE_PAGE };
    }
    return null;
  },
  buildPrompt(input: LioraTurnInput): string {
    return [
      isFollowUp(input)
        ? 'The doctor is replying to your last question. Continue that conversation. Do not greet and do not introduce yourself.'
        : '',
      `Page: ${input.pageName} (${input.pageKey})`,
      input.data.profile ? `Profile:\n${input.data.profile}` : '',
      input.data.notes ? `Notes:\n${input.data.notes}` : '',
      input.data.board ? `Board:\n${input.data.board}` : '',
      input.data.app ? `Guide:\n${input.data.app}` : '',
      input.avoid ? listed('Already in Ideas', input.avoid) : '',
      input.shown ? listed('Already shown in this chat', input.shown) : '',
    ]
      .filter((part) => part.length > 0)
      .join('\n\n');
  },
  checkReply(raw: unknown, input?: LioraTurnInput): LioraReply | null {
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    if (row.kind === 'text' && typeof row.text === 'string') {
      const again = isFollowUp(input) && isFreshGreeting(row.text) ? lastAsked(input?.earlier ?? []) : null;
      return withOfferedNote({ kind: 'text', text: again ?? row.text }, raw);
    }
    if (row.kind === 'link' && typeof row.text === 'string' && typeof row.pageKey === 'string') {
      return withOfferedNote({ kind: 'link', text: row.text, pageKey: row.pageKey }, raw);
    }
    if (row.kind === 'titles' && typeof row.text === 'string' && Array.isArray(row.titles)) {
      const aim = ideaTitleCountFromQuestion(input?.question ?? '');
      const blocked = [...(input?.avoid ?? []), ...(input?.shown ?? [])];
      const titles = readIdeaTitles({ titles: row.titles }, aim.count, blocked);
      if (!titles) return null;
      const text = aim.capped ? ideaTitleReplyText(titles, true) : row.text.trim();
      if (!text) return null;
      return { kind: 'titles', text, titles };
    }
    return null;
  },
};

function listed(label: string, titles: readonly string[]): string {
  const lines = titles.map((title) => title.trim()).filter((title) => title.length > 0);
  return `${label}:\n${lines.length > 0 ? lines.map((title) => `- ${title}`).join('\n') : '(none)'}`;
}
