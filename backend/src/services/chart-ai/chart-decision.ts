/**
 * One audit row per chart decision (cai-54).
 * Section, action, and count only. Never a value.
 */

import { logAuditEvent } from '../../utils/audit-logger';
import { CHART_EDIT_SECTIONS } from './edit-operations';

export const CHART_DECISION_ACTIONS = ['accept', 'edit', 'reject', 'undo', 'discard'] as const;

export type ChartDecisionAction = (typeof CHART_DECISION_ACTIONS)[number];
export type ChartDecisionSection = (typeof CHART_EDIT_SECTIONS)[number];

export async function recordChartDecision(input: {
  correlationId: string;
  userId: string;
  action: ChartDecisionAction;
  section: ChartDecisionSection;
  count: number;
  model?: string;
}): Promise<void> {
  await logAuditEvent({
    correlationId: input.correlationId,
    userId: input.userId,
    action: 'clinical_ai_decision',
    resourceType: 'clinical_ai',
    status: 'success',
    metadata: {
      decision: input.action,
      section: input.section,
      count: input.count,
      ...(input.model ? { model: input.model } : {}),
      day: new Date().toISOString().slice(0, 10),
    },
  });
}
