/**
 * A change set inside the Halo Sense reply that proposed it (cai-60).
 * Decisions use the same store as the rows inside the chart.
 */

"use client";

import { Check, X } from "lucide-react";

import { focusFirstChartChange } from "@/components/clinical-ai/ChartChangeList";
import {
  acceptChartChanges,
  chartChangeOutcomeLine,
  editChartChange,
  rejectChartChanges,
  undoChartChanges,
  useChartChanges,
  type ChartChangeItem,
} from "@/lib/cockpit/chart-change-store";
import { CHART_EDIT_SECTIONS, chartEditLabel, type ChartEditOperation } from "@/lib/cockpit/chart-edit-operations";

const SECTION_WORDS: Record<string, string> = {
  complaints: "Complaint",
  vitals: "Vitals",
  examination: "Examination",
  diagnoses: "Diagnosis",
  investigations: "Test",
  medicines: "Medicine",
  advice: "Advice",
  followUp: "Follow-up",
  referral: "Referral",
  clinicalNotes: "Notes",
};

function withLabel(op: ChartEditOperation, label: string): ChartEditOperation {
  const key = op.op === "remove" ? "expected" : "value";
  const value = op[key];
  if (typeof value === "string") return { ...op, [key]: label };
  if (value && typeof value === "object" && "name" in value) return { ...op, [key]: { ...value, name: label } };
  if (value && typeof value === "object" && "label" in value) return { ...op, [key]: { ...value, label } };
  return op;
}

function piece(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (!value || typeof value !== "object") return "";
  const row = value as Record<string, unknown>;
  if (typeof row.name === "string") {
    const duration = typeof row.duration === "string" ? row.duration : "";
    const dose = typeof row.strengthValue === "number" ? `${row.strengthValue} ${typeof row.strengthUnit === "string" ? row.strengthUnit : ""}`.trim() : "";
    const freq = typeof row.frequencyCode === "string" ? row.frequencyCode : "";
    return [row.name, duration, dose, freq].filter((part) => part.length > 0).join(" ");
  }
  if (typeof row.label === "string") return row.label;
  if ("value" in row || "unit" in row) return `${row.value ?? ""} ${row.unit ?? ""}`.trim();
  return "";
}

function changeWords(op: ChartEditOperation): string {
  if (op.op === "remove") return `Remove ${piece(op.expected) || chartEditLabel(op)}`;
  if (op.op === "change") {
    const before = piece(op.expected);
    const after = piece(op.value) || chartEditLabel(op);
    return before ? `${before} → ${after}` : after;
  }
  return piece(op.value) || chartEditLabel(op);
}

function ordered(items: ChartChangeItem[]): ChartChangeItem[] {
  return items.slice().sort((left, right) => {
    const a = CHART_EDIT_SECTIONS.indexOf(left.op.section as (typeof CHART_EDIT_SECTIONS)[number]);
    const b = CHART_EDIT_SECTIONS.indexOf(right.op.section as (typeof CHART_EDIT_SECTIONS)[number]);
    return a - b;
  });
}

function openState(state: ChartChangeItem["state"]): boolean {
  return state === "pending" || state === "edited" || state === "stale";
}

function notInCatalog(op: ChartEditOperation): boolean {
  const value = op.op === "remove" ? op.expected : op.value;
  return Boolean(value && typeof value === "object" && "notInCatalog" in value && value.notInCatalog === true);
}

export function ChartChangeCard({
  live,
  settledLine,
}: {
  live: boolean;
  settledLine?: string;
}): JSX.Element | null {
  const changes = useChartChanges();
  if (!live) {
    if (!settledLine) return null;
    return <p className="mt-2 text-sm text-foreground">{settledLine}</p>;
  }
  if (changes.items.length === 0) return null;

  const stillOpen = changes.items.some((item) => openState(item.state));
  if (!stillOpen) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-foreground" data-testid="chart-change-card">
        <p>{chartChangeOutcomeLine(changes.items)}</p>
        {changes.canUndo ? (
          <button type="button" className="rounded border px-2 py-1" onClick={() => undoChartChanges()}>
            Undo
          </button>
        ) : null}
      </div>
    );
  }

  const rows = ordered(changes.items);
  return (
    <div className="mt-2 rounded-xl border border-border bg-background p-3 text-sm" data-testid="chart-change-card">
      <p className="font-medium text-foreground">{rows.length === 1 ? "1 change" : `${rows.length} changes`}</p>
      {changes.notice ? (
        <p role="status" className="mt-1 text-foreground">
          {changes.notice}
        </p>
      ) : null}
      <ul className="mt-2 space-y-2">
        {rows.map((item) => {
          const section = SECTION_WORDS[item.op.section] ?? item.op.section;
          const words = changeWords(item.op);
          const editable = item.state === "pending" || item.state === "edited";
          const named = `${section} ${words}`;
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">{section}</span>
              <span>
                {words}
                {item.state === "stale" ? " the chart changed" : ""}
              </span>
              {notInCatalog(item.op) ? (
                <span className="text-xs text-muted-foreground">
                  <span className="sr-only">Not in the catalog. </span>
                  not in catalog
                </span>
              ) : null}
              {editable ? (
                <input
                  aria-label={named}
                  className="min-w-0 flex-1 rounded border bg-background px-2 py-1"
                  value={chartEditLabel(item.op)}
                  onChange={(event) => editChartChange(item.id, withLabel(item.op, event.target.value))}
                />
              ) : null}
              {openState(item.state) ? (
                <>
                  <button
                    type="button"
                    aria-label={`Accept ${named}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border"
                    onClick={() => acceptChartChanges([item.id])}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Reject ${named}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border"
                    onClick={() => rejectChartChanges([item.id])}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded bg-primary px-2 py-1 text-primary-foreground"
          onClick={() => acceptChartChanges()}
        >
          Accept all
        </button>
        <button type="button" className="rounded border px-2 py-1" onClick={() => rejectChartChanges()}>
          Reject all
        </button>
        <button type="button" className="text-primary underline" onClick={() => focusFirstChartChange()}>
          Show in chart
        </button>
      </div>
    </div>
  );
}
