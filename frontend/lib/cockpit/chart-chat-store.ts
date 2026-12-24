/**
 * Chart chat for the open visit (cai-52).
 * One conversation per patient, shared by the sheet and the pane.
 * It is not saved. Leaving the visit clears it.
 */

"use client";

import { useSyncExternalStore } from "react";

import type { ChartEditOperation } from "@/lib/cockpit/chart-edit-operations";

export interface ChartChatTurn {
  id: string;
  role: "doctor" | "assistant";
  text: string;
  operations?: ChartEditOperation[];
  failed?: boolean;
  /** Why it was not answered, in words for the doctor. */
  why?: string;
  /** A short line under the reply, such as "Nothing to undo." */
  note?: string;
}

interface ChartChatSnapshot {
  patientId: string;
  turns: ChartChatTurn[];
}

const EMPTY: ChartChatSnapshot = { patientId: "", turns: [] };
let snapshot: ChartChatSnapshot = EMPTY;
let turnSeq = 0;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function chartChatSnapshot(): ChartChatSnapshot {
  return snapshot;
}

export function useChartChat(): ChartChatSnapshot {
  return useSyncExternalStore(subscribe, chartChatSnapshot, chartChatSnapshot);
}

export function setChartPatient(patientId: string): void {
  if (snapshot.patientId === patientId) return;
  snapshot = { patientId, turns: [] };
  emit();
}

export function pushChartTurn(turn: Omit<ChartChatTurn, "id">): string {
  turnSeq += 1;
  const id = `chart-turn-${turnSeq}`;
  snapshot = { ...snapshot, turns: [...snapshot.turns, { ...turn, id }] };
  emit();
  return id;
}

export function patchChartTurn(
  id: string,
  patch: Partial<Pick<ChartChatTurn, "failed" | "text" | "operations" | "note" | "why">>,
): void {
  snapshot = {
    ...snapshot,
    turns: snapshot.turns.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)),
  };
  emit();
}

export function removeChartTurn(id: string): void {
  if (!snapshot.turns.some((turn) => turn.id === id)) return;
  snapshot = { ...snapshot, turns: snapshot.turns.filter((turn) => turn.id !== id) };
  emit();
}

export function clearChartChat(): void {
  if (snapshot.turns.length === 0 && snapshot.patientId === "") return;
  snapshot = EMPTY;
  emit();
}
