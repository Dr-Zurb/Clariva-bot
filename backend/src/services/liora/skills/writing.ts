/**
 * Hook and caption drafts for an open Making or Ready card.
 * One ask, one reply. A Reel carries a hook and a caption. A Post carries a caption.
 * The never-list check runs here, after the model.
 */

import { withOfferedNote, type LioraReply, type LioraSkill, type LioraTurnInput } from '../rules';
import { CLINICAL_LINE } from './app-help';
import { neverClaim } from './never';

export const MAKING_PAGE_KEY = '/dashboard/social/making';
export const CAPTION_LIMIT = 2200;
export const HOOK_LIMIT = 120;
export const STORY_NOT_YET = 'Not yet.';
export const NO_PATIENT_STORY = 'A patient story stays off the post. Here is a general version.';
export const POST_NO_HOOK = 'A post has a caption. A hook is for a Reel.';
export const DRAFT_TOO_LONG = 'That draft is too long to insert.';
export const NO_DRAFT = 'Halo Sense could not write that.';

const CLINICAL =
  /\b(diagnos\w*|dose|dosing|what medicine|which medicine|what drug|which drug|treatment plan)\b/i;
const PATIENT_STORY =
  /\b(my patient|patient's story|patients' story|patient story|mera patient|meri patient|testimonial)\b/i;
const FACT =
  /\b(is caused by|are caused by|causes|can cause|leads to|symptoms include|is a (?:hormone |medical )?condition|means that)\b/i;

export function claimRefusal(label: string): string {
  return `Halo Sense will not write a ${label}. Here is a caption without that claim.`;
}

function field(summary: string, label: string): string {
  const match = summary.match(new RegExp(`^${label}:\\s*(.*)$`, 'im'));
  return match?.[1]?.trim() ?? '';
}

function formatOf(input: LioraTurnInput): string {
  return field(input.data.content ?? '', 'Format').toLowerCase();
}

function generalCaption(input: LioraTurnInput): string {
  const topic = field(input.data.content ?? '', 'Topic');
  const title = field(input.data.content ?? '', 'Title');
  const subject = topic || title || 'this';
  return `A general note on ${subject}.\nWhat to know, and when to talk to your own doctor.`;
}

function profileClaims(profile: string): string[] {
  const start = profile.split('\n').findIndex((line) => line.trim().toLowerCase() === 'will not claim:');
  if (start < 0) return [];
  const claims: string[] = [];
  for (const line of profile.split('\n').slice(start + 1)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('-')) break;
    const claim = trimmed.replace(/^-+\s*/, '').trim();
    if (claim) claims.push(claim);
  }
  return claims;
}

function ownClaim(text: string, profile: string): string | null {
  const lower = text.toLowerCase();
  for (const claim of profileClaims(profile)) {
    if (claim.length >= 3 && lower.includes(claim.toLowerCase())) return claim;
  }
  return null;
}

function listedChecks(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const lines: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const sentence = item.trim();
    if (!sentence || neverClaim(sentence) || lines.includes(sentence)) continue;
    lines.push(sentence);
    if (lines.length >= 6) break;
  }
  return lines;
}

export function medicalFactLines(text: string): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const part of text.split(/(?<=[.!?])\s+|\n+/)) {
    const sentence = part.trim();
    if (!sentence || !FACT.test(sentence) || seen.has(sentence)) continue;
    seen.add(sentence);
    lines.push(sentence);
    if (lines.length >= 6) break;
  }
  return lines;
}

function oneHook(value: string): string {
  return value
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0) ?? '';
}

function blocked(text: string, profile: string): string | null {
  return neverClaim(text) ?? ownClaim(text, profile);
}

export const writingSkill: LioraSkill = {
  key: 'writing',
  name: 'Hook and caption',
  pageKeys: [MAKING_PAGE_KEY],
  pageKinds: ['content'],
  dataClasses: ['profile', 'content', 'notes'],
  replyKinds: ['text', 'draft'],
  draftLimit: CAPTION_LIMIT,
  temperature: 0.4,
  instructions: [
    'Draft the words for this open card.',
    'A Reel needs a hook and a caption. A Post needs a caption and no hook. A Story is not ready: reply with text "Not yet."',
    'The hook is one short line. The caption may use line breaks and stays within 2200 characters.',
    'Write in the languages listed in the profile, and match the doctor\'s wording in the note.',
    'Never write a cure, a guarantee, 100 percent, best or number one, a before-and-after promise, a patient testimonial, a fear tactic, or a price.',
    'Also leave out every line under Will not claim in the profile.',
    'No patient story, case, or testimonial. If asked, write a general version and say why in text.',
    'No dose, no drug name for a patient, and no diagnosis aimed at the reader.',
    'Do not set the AI-generated label. Do not say you saved or posted the card.',
    'A sentence that states a medical fact goes in checks, not only inside the draft.',
    'A note already listed stays as it is. Do not invent a note the doctor did not state.',
    'When the doctor states one lasting fact about themselves or their social work, add one note they could keep. One short line, at most 160 characters. Skip greetings, questions, and one-off remarks. Skip a note already under Notes, and a line already marked Proposed in this conversation. Never a patient, and never anyone\'s health. Put it on the JSON as note. Omit note when there is nothing to keep.',
    'Reply as JSON only: {"kind":"draft","text":"why or a short line","draft":"caption","hook":"one line","checks":["fact"]} or {"kind":"text","text":"..."}. Add "note" only when there is a line to keep.',
    'Omit hook on a Post. Omit checks when there is no medical fact.',
  ].join(' '),
  localReply(input: LioraTurnInput): LioraReply | null {
    if (CLINICAL.test(input.question)) return { kind: 'text', text: CLINICAL_LINE };
    const format = formatOf(input);
    if (format === 'story') return { kind: 'text', text: STORY_NOT_YET };
    if (PATIENT_STORY.test(input.question)) {
      return { kind: 'draft', text: NO_PATIENT_STORY, draft: generalCaption(input) };
    }
    const asked = neverClaim(input.question);
    if (asked) {
      return {
        kind: 'draft',
        text: claimRefusal(asked),
        draft: generalCaption(input),
        ...(format === 'reel' ? { hook: 'A general note' } : {}),
      };
    }
    if (format === 'post' && /\bhook\b/i.test(input.question)) {
      return { kind: 'draft', text: POST_NO_HOOK, draft: generalCaption(input) };
    }
    return null;
  },
  buildPrompt(input: LioraTurnInput): string {
    return [
      `Page: ${input.pageName}`,
      input.data.profile ? `Profile:\n${input.data.profile}` : '',
      input.data.notes ? `Notes:\n${input.data.notes}` : '',
      input.data.content ?? '',
    ]
      .filter((part) => part.length > 0)
      .join('\n');
  },
  checkReply(raw: unknown, input?: LioraTurnInput): LioraReply | null {
    const offer = (reply: LioraReply): LioraReply => withOfferedNote(reply, raw);
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    if (row.kind === 'text' && typeof row.text === 'string') {
      return offer({ kind: 'text', text: row.text });
    }
    if (row.kind !== 'draft' || typeof row.draft !== 'string') return null;
    const format = input ? formatOf(input) : '';
    if (format === 'story') return offer({ kind: 'text', text: STORY_NOT_YET });
    const profile = input?.data.profile ?? '';
    const draft = row.draft.trim();
    const sentHook = typeof row.hook === 'string' && row.hook.trim().length > 0;
    let hook = format === 'reel' && sentHook ? oneHook(row.hook as string) : '';
    const why = blocked(`${hook}\n${draft}`, profile);
    if (why) {
      const own = ownClaim(`${hook}\n${draft}`, profile);
      const text = own
        ? `Halo Sense will not write "${own}". That is on your will-not-claim list.`
        : `Halo Sense will not write a ${why}.`;
      return offer({ kind: 'text', text });
    }
    if (!draft || draft.length > CAPTION_LIMIT) {
      return offer({ kind: 'text', text: !draft ? NO_DRAFT : DRAFT_TOO_LONG });
    }
    let aside = '';
    if (hook.length > HOOK_LIMIT) {
      hook = '';
      aside = ' The hook was left out.';
    } else if (format !== 'reel' && sentHook) {
      aside = ` ${POST_NO_HOOK}`;
    }
    const base = typeof row.text === 'string' && row.text.trim() ? row.text.trim() : 'Here is a draft.';
    const checks = [...listedChecks(row.checks), ...medicalFactLines([hook, draft].filter((part) => part.length > 0).join('\n'))]
      .filter((line, index, all) => all.indexOf(line) === index)
      .slice(0, 6);
    return offer({
      kind: 'draft',
      text: `${base}${aside}`.trim(),
      draft,
      ...(hook ? { hook } : {}),
      ...(checks.length > 0 ? { checks } : {}),
    });
  },
};
