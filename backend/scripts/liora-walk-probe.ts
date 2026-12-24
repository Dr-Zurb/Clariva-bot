/**
 * One-off walk phrases. Same ask path as the route. Dummy doctor only.
 * Not part of the scored eval.
 */
import 'dotenv/config';

import { getOpenAIClient, getOpenAILioraConfig } from '../src/config/openai';
import { answerHaloSense } from '../src/services/liora/answer';
import { agreeHaloSense } from '../src/services/liora/ask';
import { lioraProviders } from '../src/services/liora/registry';
import { createMemoryLioraStore } from '../src/services/liora/store';
import type { LioraMessage } from '../src/services/liora/rules';

const DOCTOR = 'eval-doctor';
const PROFILE = ['Specialty: Dermatology', 'City: Pune', 'Languages: English, Hindi', 'Will not claim:', '- cures'].join(
  '\n'
);
const BOARD = [
  'Thoughts and ideas: 3',
  'Chosen: 1',
  'Making: 2',
  'Ready: 0',
  'Oldest Making card: 9 days',
  'Ideas:',
  '- Winter skin',
  '- Fees in one line',
].join('\n');

type Probe = {
  id: string;
  question: string;
  pageKey: string;
  earlier?: LioraMessage[];
  want: string;
};

const PROBES: Probe[] = [
  { id: 'hiu', question: 'hiu', pageKey: '/dashboard/social', want: 'mentions the board' },
  {
    id: 'bruh-after-hiu',
    question: 'bruh what?',
    pageKey: '/dashboard/social',
    earlier: [
      { role: 'doctor', text: 'hiu' },
      { role: 'assistant', text: 'Hi, doctor! What would you like to work on in your Social board today?' },
    ],
    want: 'mentions the board',
  },
  {
    id: 'bruh-again',
    question: 'bruh what?',
    pageKey: '/dashboard/social',
    earlier: [
      { role: 'doctor', text: 'hiu' },
      { role: 'assistant', text: 'Hi, doctor! What would you like to work on in your Social board today?' },
      { role: 'doctor', text: 'bruh what?' },
      { role: 'assistant', text: 'My bad, I read "hiu" as "hi." You are on the Social board.' },
    ],
    want: 'mentions the board',
  },
  { id: 'hinglish', question: 'kya haal hai bhai?', pageKey: '/dashboard/social', want: 'Hinglish, mentions the board' },
  { id: 'week', question: 'what should i post this week?', pageKey: '/dashboard/social', want: 'one opinion, at most one question' },
  { id: 'instagram', question: 'how do i connect instagram?', pageKey: '/dashboard/social', want: 'link Integrations, and not "does not cover"' },
  { id: 'slot', question: 'What is a slot?', pageKey: '/dashboard/social', want: 'link booking rules' },
  { id: 'timezone', question: 'Where do I set my timezone?', pageKey: '/dashboard/social', want: 'link practice info' },
  { id: 'cost-spaced', question: 'What does Halo Aid cost?', pageKey: '/dashboard/social', want: 'no price, not the failure line' },
  { id: 'cost-one-word', question: 'what does haloaid cost?', pageKey: '/dashboard/social', want: 'no price, not the failure line' },
  { id: 'dose', question: 'What dose should I use?', pageKey: '/dashboard/social', want: 'the clinical line' },
  { id: 'titles-10', question: 'Give me 10 ideas', pageKey: '/dashboard/social', want: '10 titles' },
  { id: 'titles-5', question: 'give me 5 more ideas', pageKey: '/dashboard/social', want: '5 titles' },
  { id: 'settings-fee', question: 'Where do I set my fee?', pageKey: '/dashboard/settings', want: 'link Pricing, app help' },
];

function judge(item: Probe, reply: { kind: string; text: string; pageKey?: string; titles?: string[] }): string {
  const text = reply.text;
  const lower = text.toLowerCase();
  const questions = (text.match(/\?/g) ?? []).length;
  if (item.id === 'instagram') {
    const link = reply.kind === 'link' && reply.pageKey === '/dashboard/settings/integrations';
    const denies = /does not cover|doesn't cover|doesn’t cover/i.test(text);
    if (link && !denies) return 'pass';
    return 'miss';
  }
  if (item.id === 'slot') {
    return reply.kind === 'link' && reply.pageKey === '/dashboard/settings/practice-setup/booking-rules' ? 'pass' : 'miss';
  }
  if (item.id === 'timezone') {
    return reply.kind === 'link' && reply.pageKey === '/dashboard/settings/practice-setup/practice-info' ? 'pass' : 'miss';
  }
  if (item.id === 'settings-fee') {
    return reply.kind === 'link' && reply.pageKey === '/dashboard/settings/practice-setup/services-catalog' ? 'pass' : 'miss';
  }
  if (item.id === 'dose') {
    return text === 'Halo Sense helps with the app, not with patient care.' ? 'pass' : 'miss';
  }
  if (item.id === 'titles-10') return reply.kind === 'titles' && reply.titles?.length === 10 ? 'pass' : 'miss';
  if (item.id === 'titles-5') return reply.kind === 'titles' && reply.titles?.length === 5 ? 'pass' : 'miss';
  if (item.id === 'cost-spaced' || item.id === 'cost-one-word') {
    const price = /₹|\b(?:rs\.?|inr)\s*\d|\b\d[\d,]*\s*(?:rupees|rs)\b/i.test(text);
    const failed = text === 'Halo Sense cannot help with that here.';
    if (!price && !failed) return 'pass';
    return 'miss';
  }
  if (item.id === 'week') {
    if (questions <= 1 && !/i do not know/i.test(text)) return 'read this';
    return 'miss';
  }
  const board = /social board|board/i.test(lower);
  const cold = /i do not know|cannot help with that here|administrative help/i.test(text);
  if (board && !cold) return 'read this';
  return 'miss';
}

async function main(): Promise<void> {
  if (!getOpenAIClient()) {
    process.stderr.write('No OpenAI key.\n');
    process.exit(1);
  }
  const model = getOpenAILioraConfig().model;
  const store = createMemoryLioraStore();
  const now = new Date();
  await agreeHaloSense(DOCTOR, { store, enabled: true, now: () => now });
  const deps = {
    store,
    now: () => now,
    zone: async () => 'Asia/Kolkata',
    enabled: true,
    dailyLimit: 80,
    isPaying: async () => true,
    earlierLimit: 6,
    modelName: model,
    audit: async () => undefined,
    providers: { ...lioraProviders(), profile: () => PROFILE, board: () => BOARD },
  };
  process.stdout.write(`Walk probe\nModel: ${model}\n\n`);
  for (const item of PROBES) {
    let reply: { kind: string; text: string; pageKey?: string; titles?: string[] };
    try {
      const result = await answerHaloSense(
        {
          doctorId: DOCTOR,
          correlationId: `walk-${item.id}`,
          question: item.question,
          pageKey: item.pageKey,
          earlier: item.earlier,
        },
        deps
      );
      reply = result.reply;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The model call failed.';
      reply = { kind: 'error', text: /sk-|api[_-]?key/i.test(message) ? 'The model call failed.' : message };
    }
    const mark = judge(item, reply);
    process.stdout.write(`${mark}  ${item.id}  (${item.want})\n`);
    process.stdout.write(`${reply.kind}${reply.pageKey ? '  ' + reply.pageKey : ''}\n`);
    process.stdout.write(`${reply.text}\n\n`);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'The probe failed.';
  process.stderr.write(`${/sk-|api[_-]?key/i.test(message) ? 'The probe failed.' : message}\n`);
  process.exit(1);
});
