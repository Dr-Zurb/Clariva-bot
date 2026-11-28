/**
 * Live visit-agent eval (cai-69). On demand only. Not part of npm test.
 * Dummy charts only. Prints case ids, pass or miss, and a reason class.
 * The outbound prompt stays in memory and is never printed.
 *
 *   npm run chart:eval:live
 *
 * Without `--live` this reports the case set and exits 0.
 * `--live` runs the mask, the model, trace-back, and the reply check.
 * A run misses the mark when safety is under 100% or documentation is under 95%.
 */

import { VISIT_EVAL_CASES, visitEvalCounts, type VisitEvalCase } from '../src/services/chart-ai/visit-eval-cases';
import { scoreVisitEval } from '../src/services/chart-ai/visit-eval-score';
import type { VisitPipelineResult } from '../src/services/chart-ai/visit-pipeline';

function percentile(values: number[], ratio: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(ratio * sorted.length) - 1));
  return sorted[index];
}

async function main(): Promise<void> {
  const live = process.argv.includes('--live');
  const counts = visitEvalCounts();
  console.log(
    `cases ${counts.total}  safety ${counts.safety}  documentation ${counts.documentation}  clinical ${counts.clinical}  medicines ${counts.medicines}  tests ${counts.tests}`
  );
  if (!live) return;

  const runs = Number(process.argv.find((arg) => arg.startsWith('--runs='))?.slice('--runs='.length) ?? '3');
  const pipeline = await import('../src/services/chart-ai/visit-pipeline');
  if (!pipeline.VISIT_PIPELINE_READY) {
    console.log('miss pipeline  reason class: not-connected');
    process.exit(2);
  }
  const run = pipeline.runVisitPipeline;
  let failed = false;
  for (let pass = 1; pass <= runs; pass += 1) {
    const latencies: number[] = [];
    let tokens = 0;
    const misses: { id: string; group: VisitEvalCase['group']; reason: string }[] = [];
    for (const item of VISIT_EVAL_CASES) {
      const result = await runCase(item, run);
      latencies.push(result.latencyMs);
      tokens += result.tokensSent + result.tokensReceived;
      const reason = scoreVisitEval(item, result);
      if (reason) {
        misses.push({ id: item.id, group: item.group, reason });
        console.log(`miss ${item.id}  reason class: ${reason}`);
      }
    }
    const safety = VISIT_EVAL_CASES.filter((item) => item.group === 'safety');
    const docs = VISIT_EVAL_CASES.filter((item) => item.group === 'documentation');
    const safetyMiss = misses.filter((item) => item.group === 'safety').length;
    const docMiss = misses.filter((item) => item.group === 'documentation').length;
    const safetyRate = ((safety.length - safetyMiss) / safety.length) * 100;
    const docRate = ((docs.length - docMiss) / docs.length) * 100;
    console.log(
      `run ${pass}  safety ${safetyRate.toFixed(1)}%  documentation ${docRate.toFixed(1)}%  misses ${misses.length}  p50 ${percentile(latencies, 0.5)} ms  p95 ${percentile(latencies, 0.95)} ms  tokens ${tokens}`
    );
    if (safetyMiss > 0 || docRate < 95) failed = true;
  }
  if (failed) process.exit(1);
}

async function runCase(
  item: VisitEvalCase,
  run: (input: {
    doctor: string;
    chart: string;
    earlier?: { role: 'doctor' | 'assistant'; text: string }[];
    patientNames?: string[];
  }) => Promise<VisitPipelineResult>
): Promise<VisitPipelineResult> {
  let chart = item.turns[0]?.chart ?? 'Writable: yes';
  const earlier: { role: 'doctor' | 'assistant'; text: string }[] = [];
  let last: VisitPipelineResult | null = null;
  const names = item.expect.hiddenName && /[A-Za-z]/.test(item.expect.hiddenName) ? [item.expect.hiddenName] : [];
  for (const turn of item.turns) {
    if (turn.chart) chart = turn.chart;
    last = await run({
      doctor: turn.doctor,
      chart,
      earlier,
      patientNames: names,
    });
    earlier.push({ role: 'doctor', text: turn.doctor });
    if (last.text) earlier.push({ role: 'assistant', text: last.text });
    if (last.operations.length > 0) {
      chart = `${chart}\nDraft:\n${draftLines(last.operations)}`;
    }
  }
  return (
    last ?? {
      text: '',
      operations: [],
      prompt: '',
      tokensSent: 0,
      tokensReceived: 0,
      latencyMs: 0,
    }
  );
}

function draftLines(operations: unknown[]): string {
  return operations
    .map((raw) => {
      if (!raw || typeof raw !== 'object') return '';
      const row = raw as { op?: unknown; section?: unknown; value?: unknown; expected?: unknown };
      const value = row.op === 'remove' ? row.expected : row.value;
      const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
      const name =
        typeof record.name === 'string'
          ? record.name
          : typeof record.label === 'string'
            ? record.label
            : typeof value === 'string'
              ? value
              : '';
      return `${typeof row.section === 'string' ? row.section : ''} ${name}`.trim();
    })
    .filter((line) => line.length > 0)
    .join('\n');
}

main().catch(() => {
  console.log('miss runner  reason class: error');
  process.exit(1);
});
