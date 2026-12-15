/**
 * Pending chart edits (cai-54). Accept goes through the existing reducer.
 * One undo until Send. Pending rows are dropped when the prescription is sent.
 * The direct-apply switch is on this browser and starts off.
 */

"use client";

import { useSyncExternalStore } from "react";

import type { RxFormAction, RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import { planChartEdits } from "@/lib/cockpit/chart-edit-apply";
import type { ChartEditOperation } from "@/lib/cockpit/chart-edit-operations";

export type ChartChangeStateName = "pending" | "accepted" | "edited" | "rejected" | "stale";

export interface ChartChangeItem {
  id: string;
  op: ChartEditOperation;
  state: ChartChangeStateName;
}

export interface ChartChangeSnapshot {
  items: ChartChangeItem[];
  notice: string;
  canUndo: boolean;
  summary: string;
  /** The assistant turn this set belongs to. Empty when nothing is staged. */
  turnId: string;
}

export interface SettledChartSet {
  turnId: string;
  line: string;
}

export interface ChartSenseTarget {
  appointmentId: string;
  patientId: string;
  token: string;
  allowed: boolean;
  reason: string;
  writable: boolean;
  fields: () => RxFormFields;
  /** The exam cards on this doctor's page, for "rest normal". */
  keptExamCards?: () => readonly string[];
  dispatch: (action: RxFormAction) => void;
  onDecision?: (event: {
    action: "accept" | "edit" | "reject" | "undo" | "discard";
    section: string;
    count: number;
  }) => void;
}

const DIRECT_KEY = "clinical-ai-direct-apply";
const EMPTY: ChartChangeSnapshot = { items: [], notice: "", canUndo: false, summary: "", turnId: "" };

let snapshot: ChartChangeSnapshot = EMPTY;
let settled: SettledChartSet[] = [];
let target: ChartSenseTarget | null = null;
let undoFields: RxFormFields | null = null;
const listeners = new Set<() => void>();
let seq = 0;

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function chartChangeSnapshot(): ChartChangeSnapshot {
  return snapshot;
}

export function settledChartSets(): SettledChartSet[] {
  return settled;
}

export function useSettledChartSets(): SettledChartSet[] {
  return useSyncExternalStore(subscribe, settledChartSets, settledChartSets);
}

export function chartChangeOutcomeLine(items: ChartChangeItem[]): string {
  const open = items.some((item) => item.state === "pending" || item.state === "edited" || item.state === "stale");
  if (open) return "Replaced by your next message";
  const added = items.filter((item) => item.state === "accepted").length;
  const rejected = items.filter((item) => item.state === "rejected").length;
  if (added > 0 && rejected > 0) return `Added ${added} · Rejected ${rejected}`;
  if (added > 0) return `Added ${added}`;
  if (rejected > 0) return "Rejected";
  return "Replaced by your next message";
}

export function useChartChanges(): ChartChangeSnapshot {
  return useSyncExternalStore(subscribe, chartChangeSnapshot, chartChangeSnapshot);
}

export function chartSenseTarget(): ChartSenseTarget | null {
  return target;
}

export function useChartSenseTarget(): ChartSenseTarget | null {
  return useSyncExternalStore(subscribe, chartSenseTarget, chartSenseTarget);
}

export function registerChartSenseTarget(next: ChartSenseTarget): () => void {
  target = next;
  emit();
  return () => {
    if (target === next) {
      target = null;
      emit();
    }
  };
}

export function directChartApplyEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DIRECT_KEY) === "1";
  } catch {
    return false;
  }
}

export function setDirectChartApply(on: boolean): void {
  try {
    window.localStorage.setItem(DIRECT_KEY, on ? "1" : "0");
  } catch {
    // Private mode keeps the default, which is off.
  }
}

export function requestOpenChartSense(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("chart-sense-open"));
}

function itemKey(op: ChartEditOperation): string {
  return op.itemId ?? op.section;
}

export function stageChartChanges(operations: ChartEditOperation[], summary: string, turnId = ""): void {
  if (snapshot.turnId && snapshot.items.length > 0) {
    settled = [...settled, { turnId: snapshot.turnId, line: chartChangeOutcomeLine(snapshot.items) }];
  }
  snapshot = {
    items: operations.map((op) => {
      seq += 1;
      return { id: `chart-change-${seq}`, op, state: "pending" as const };
    }),
    notice: "",
    canUndo: false,
    summary,
    turnId,
  };
  undoFields = null;
  emit();
  if (directChartApplyEnabled() && operations.length === 1) acceptChartChanges();
}

function note(
  action: "accept" | "edit" | "reject" | "undo" | "discard",
  rows: { section: string }[],
): void {
  const report = target?.onDecision;
  if (!report || rows.length === 0) return;
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.section, (counts.get(row.section) ?? 0) + 1);
  counts.forEach((count, section) => report({ action, section, count }));
}

export function editChartChange(id: string, op: ChartEditOperation): void {
  snapshot = {
    ...snapshot,
    items: snapshot.items.map((item) => (item.id === id ? { ...item, op, state: "edited" } : item)),
  };
  emit();
  note("edit", [{ section: op.section }]);
}

function canDecide(state: ChartChangeStateName): boolean {
  return state === "pending" || state === "edited" || state === "stale";
}

export function rejectChartChanges(ids?: string[]): void {
  const rejected = snapshot.items.filter((item) => canDecide(item.state) && (!ids || ids.includes(item.id)));
  snapshot = {
    ...snapshot,
    items: snapshot.items.map((item) => {
      if (!rejected.some((row) => row.id === item.id)) return item;
      return { ...item, state: "rejected" };
    }),
  };
  emit();
  note(
    "reject",
    rejected.map((item) => ({ section: item.op.section })),
  );
}

export function acceptChartChanges(ids?: string[]): void {
  const current = target;
  if (!current) {
    snapshot = { ...snapshot, notice: "Open the visit to apply these." };
    emit();
    return;
  }
  if (!current.writable) {
    snapshot = { ...snapshot, notice: "This visit is locked." };
    emit();
    return;
  }
  const chosen = snapshot.items.filter((item) => canDecide(item.state) && (!ids || ids.includes(item.id)));
  if (chosen.length === 0) return;
  const before = current.fields();
  const plan = planChartEdits({
    fields: before,
    operations: chosen.map((item) => item.op),
    writable: true,
    keptExamCards: current.keptExamCards?.(),
  });
  if (!plan.ok) {
    snapshot = { ...snapshot, notice: "These changes no longer fit the chart." };
    emit();
    return;
  }
  for (const action of plan.actions) current.dispatch(action);
  const stale = new Set(plan.stale);
  const chosenIds = new Set(chosen.map((item) => item.id));
  snapshot = {
    ...snapshot,
    notice: "",
    canUndo: plan.actions.length > 0,
    items: snapshot.items.map((item) => {
      if (!chosenIds.has(item.id)) return item;
      return { ...item, state: stale.has(itemKey(item.op)) ? "stale" : "accepted" };
    }),
  };
  undoFields = plan.actions.length > 0 ? before : undoFields;
  emit();
  note(
    "accept",
    snapshot.items
      .filter((item) => chosenIds.has(item.id) && item.state === "accepted")
      .map((item) => ({ section: item.op.section })),
  );
}

export function undoChartChanges(): void {
  const current = target;
  if (!current || !undoFields || !snapshot.canUndo) return;
  const restored = undoFields;
  const accepted = snapshot.items.filter((item) => item.state === "accepted");
  current.dispatch({ type: "SEED_FIELDS", patch: restored });
  current.dispatch({ type: "SET_FIELD", key: "clinicalNotes", value: restored.clinicalNotes });
  undoFields = null;
  snapshot = {
    ...snapshot,
    canUndo: false,
    items: snapshot.items.map((item) => (item.state === "accepted" ? { ...item, state: "pending" } : item)),
  };
  emit();
  note(
    "undo",
    accepted.map((item) => ({ section: item.op.section })),
  );
}

export function discardPendingChartChanges(): boolean {
  const pending = snapshot.items.filter((item) => item.state === "pending" || item.state === "edited");
  if (pending.length === 0) return false;
  snapshot = {
    items: [],
    notice: "Pending edits were not sent.",
    canUndo: false,
    summary: "",
    turnId: "",
  };
  undoFields = null;
  emit();
  note(
    "discard",
    pending.map((item) => ({ section: item.op.section })),
  );
  return true;
}

export function resetChartChanges(): void {
  snapshot = EMPTY;
  settled = [];
  undoFields = null;
  target = null;
  emit();
}
