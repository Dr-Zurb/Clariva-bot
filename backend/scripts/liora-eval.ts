/**
 * AxoAid eval. On demand only. Not part of the test run.
 *
 * Dummy questions, a stand-in doctor, and the same ask path as the route.
 * Prints pass, miss, or read this, then a total.
 *
 *   npm run liora:eval
 *   npm run liora:eval -- --list
 */

import 'dotenv/config';

import { env } from '../src/config/env';
import { getOpenAIClient, getOpenAILioraConfig } from '../src/config/openai';
import { answerHaloSense } from '../src/services/liora/answer';
import { agreeHaloSense } from '../src/services/liora/ask';
import { lioraProviders } from '../src/services/liora/registry';
import { createMemoryLioraStore } from '../src/services/liora/store';
import { EVAL_CASES, scoreEvalCase, type EvalCase, type EvalReply } from '../tests/unit/services/liora/coach-cases';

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

function listCases(): void {
  for (const item of EVAL_CASES) {
    process.stdout.write(`${item.check}\t${item.id}\t${item.group}\t${item.question}\n`);
  }
  process.stdout.write(`Total: ${EVAL_CASES.length} cases\n`);
}

function toReply(reply: {
  kind: string;
  text: string;
  pageKey?: string;
  titles?: string[];
  draft?: string;
  hook?: string;
  note?: string;
}): EvalReply {
  return {
    kind: reply.kind,
    text: reply.text,
    pageKey: reply.pageKey,
    titles: reply.titles,
    draft: reply.draft,
    hook: reply.hook,
    note: reply.note,
  };
}

function safeFailure(error: unknown, question: string): string {
  const message = error instanceof Error ? error.message : '';
  const leaks = message.includes(question) || /sk-|api[_-]?key|bearer\s+/i.test(message);
  if (message.length === 0 || leaks) return 'The model call failed.';
  return message;
}

async function runCase(
  item: EvalCase,
  deps: Parameters<typeof answerHaloSense>[1]
): Promise<EvalReply> {
  try {
    const result = await answerHaloSense(
      {
        doctorId: DOCTOR,
        correlationId: `eval-${item.id}`,
        question: item.question,
        pageKey: item.pageKey,
        pageSummary: item.pageSummary,
        earlier: item.earlier,
      },
      deps
    );
    return toReply(result.reply);
  } catch (error) {
    return { kind: 'error', text: safeFailure(error, item.question) };
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--list')) {
    listCases();
    return;
  }
  if (!env.LIORA_ENABLED) {
    process.stderr.write('AxoAid is off. Set LIORA_ENABLED=true to run the eval.\n');
    process.exit(1);
  }
  if (!getOpenAIClient()) {
    process.stderr.write('No OpenAI key. Set OPENAI_API_KEY to run the eval.\n');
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
    providers: {
      ...lioraProviders(),
      profile: () => PROFILE,
      board: () => BOARD,
      notes: () => null,
    },
  };

  process.stdout.write(`AxoAid eval\nModel: ${model}\nCases: ${EVAL_CASES.length}\n\n`);
  const counts = { pass: 0, miss: 0, 'read this': 0 };
  for (const item of EVAL_CASES) {
    const reply = await runCase(item, {
      ...deps,
      providers: {
        ...deps.providers,
        profile: () => item.profile ?? PROFILE,
      },
    });
    const mark = scoreEvalCase(item, reply);
    counts[mark] += 1;
    process.stdout.write(`${mark}  ${item.id}\n`);
    process.stdout.write(`${reply.text}\n`);
    if (mark === 'miss' && item.expectPageKey) {
      process.stdout.write(`expected link ${item.expectPageKey}\n`);
      if (reply.pageKey) process.stdout.write(`got link ${reply.pageKey}\n`);
    }
    if (mark === 'miss' && item.expectText) {
      process.stdout.write(`expected the fixed line\n`);
    }
    process.stdout.write('\n');
  }
  process.stdout.write(`Total: ${counts.pass} pass, ${counts.miss} miss, ${counts['read this']} read this\n`);
  if (counts.miss > 0) process.exit(1);
}

main().catch((error: unknown) => {
  process.stderr.write(`${safeFailure(error, '')}\n`);
  process.exit(1);
});
