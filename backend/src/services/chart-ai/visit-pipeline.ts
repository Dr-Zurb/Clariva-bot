/**
 * One visit turn for the live eval (cai-69).
 * Same mask, model, trace, and reply check as a visit ask.
 * Gates and counters are skipped. The chart string stands in for the database read.
 * The prompt stays in memory. Callers must not print it.
 */

import { getOpenAIClient, getOpenAIClinicalAiConfig, lioraChatRequest } from '../../config/openai';
import { CHART_RECORD_PAGE } from '../liora/pages';
import { parseModelReply, prepareLioraAsk, type LioraMessage } from '../liora/rules';
import { chartAgentSkill } from '../liora/skills/chart-agent';
import { defaultNameCatalogs, runWithNameCatalogs, type NameCatalogs } from './name-catalog';
import { loadVisitCatalogs } from './visit-catalog';

export const VISIT_PIPELINE_READY = true;

export interface VisitPipelineInput {
  doctor: string;
  chart: string;
  earlier?: readonly LioraMessage[];
  /** Names this visit already knows, so the mask can remove them. */
  patientNames?: readonly string[];
}

export interface VisitPipelineResult {
  text: string;
  operations: unknown[];
  /** In memory only. The eval must not print this. */
  prompt: string;
  tokensSent: number;
  tokensReceived: number;
  latencyMs: number;
}

let catalogs: NameCatalogs | null = null;

async function visitCatalogs(): Promise<NameCatalogs> {
  if (catalogs) return catalogs;
  try {
    catalogs = await loadVisitCatalogs('00000000-0000-0000-0000-000000000000', 'visit-eval');
  } catch {
    catalogs = defaultNameCatalogs();
  }
  return catalogs;
}

export async function runVisitPipeline(input: VisitPipelineInput): Promise<VisitPipelineResult> {
  const started = Date.now();
  const names = visitCatalogs();
  return runWithNameCatalogs(await names, () => runTurn(input, started));
}

async function runTurn(input: VisitPipelineInput, started: number): Promise<VisitPipelineResult> {
  const prepared = prepareLioraAsk({
    skills: [chartAgentSkill],
    pageKey: CHART_RECORD_PAGE,
    question: input.doctor,
    earlier: input.earlier ?? [],
    pageSummary: input.chart,
    providers: {},
    mask: {
      patientNames: input.patientNames ?? [],
      cueNames: [],
      doctorCity: '',
      now: new Date('2026-11-28T12:00:00.000Z'),
      namesAvailable: (input.patientNames?.length ?? 0) > 0,
    },
  });
  if (!prepared.ok || prepared.local) {
    return {
      text: prepared.ok ? prepared.local?.text ?? '' : '',
      operations: [],
      prompt: prepared.ok ? prepared.prompt : '',
      tokensSent: 0,
      tokensReceived: 0,
      latencyMs: Date.now() - started,
    };
  }
  const client = getOpenAIClient();
  const config = getOpenAIClinicalAiConfig();
  if (!client) throw new Error('not-connected');
  const completion = await client.chat.completions.create(
    lioraChatRequest({
      model: config.model,
      messages: [{ role: 'system', content: prepared.prompt }, ...prepared.turns],
      temperature: prepared.temperature,
      maxTokens: config.maxTokens,
      reasoningEffort: config.reasoningEffort,
      responseFormat: prepared.skill.responseFormat as Parameters<typeof lioraChatRequest>[0]['responseFormat'],
    })
  );
  const raw = parseModelReply(completion.choices[0]?.message?.content ?? '');
  const checked = prepared.skill.checkReply(raw, prepared.turn);
  const operations =
    checked && 'operations' in checked && Array.isArray(checked.operations) ? checked.operations : [];
  const prompt = [prepared.prompt, ...prepared.turns.map((turn) => turn.content)].join('\n');
  return {
    text: checked?.text ?? '',
    operations,
    prompt,
    tokensSent: completion.usage?.prompt_tokens ?? 0,
    tokensReceived: completion.usage?.completion_tokens ?? 0,
    latencyMs: Date.now() - started,
  };
}
