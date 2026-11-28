/**
 * What a visit reply is allowed to do in the chat (cai-68).
 * Read-backs stay words. Undo uses the same button path, and only when it is still available.
 */

import type { ChartSenseReply } from "@/lib/clinical-ai/client";
import { parseChartEditOperations, type ChartEditOperation } from "@/lib/cockpit/chart-edit-operations";

export interface ChartReplyPlan {
  text: string;
  operations: ChartEditOperation[];
  runUndo: boolean;
  note: string;
}

export function chartReplyFromEvent(reply: {
  text: string;
  kind?: string;
  operations?: unknown;
  turnType?: string;
  undo?: boolean;
}): ChartSenseReply {
  return {
    kind: reply.kind === "changes" ? "changes" : "text",
    text: reply.text,
    operations: Array.isArray(reply.operations) ? reply.operations : undefined,
    turnType: reply.turnType,
    undo: reply.undo === true,
  };
}

export function planChartReply(reply: ChartSenseReply, canUndo: boolean): ChartReplyPlan {
  const readBack = reply.turnType === "read-back";
  const wantsUndo = reply.undo === true || reply.turnType === "undo";
  const parsed = readBack || wantsUndo ? null : parseChartEditOperations(reply.operations ?? []);
  return {
    text: reply.text,
    operations: parsed && parsed.ok ? parsed.operations : [],
    runUndo: wantsUndo && canUndo,
    note: wantsUndo && !canUndo ? "Nothing to undo." : "",
  };
}
