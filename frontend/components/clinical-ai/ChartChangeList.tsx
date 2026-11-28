/**
 * Pending edits inside a chart section (cai-54).
 * Accept and reject stay on the buttons. The value can be edited before accept.
 */

"use client";

import { useId } from "react";

import {
  acceptChartChanges,
  editChartChange,
  rejectChartChanges,
  undoChartChanges,
  useChartChanges,
  type ChartChangeItem,
} from "@/lib/cockpit/chart-change-store";
import { chartEditLabel, type ChartEditOperation } from "@/lib/cockpit/chart-edit-operations";

const SECTIONS = [
  "complaints",
  "vitals",
  "examination",
  "diagnoses",
  "investigations",
  "medicines",
  "advice",
  "followUp",
  "referral",
  "clinicalNotes",
] as const;

type ChartSection = (typeof SECTIONS)[number];

function withLabel(op: ChartEditOperation, label: string): ChartEditOperation {
  const key = op.op === "remove" ? "expected" : "value";
  const value = op[key];
  if (typeof value === "string") return { ...op, [key]: label };
  if (value && typeof value === "object" && "name" in value) return { ...op, [key]: { ...value, name: label } };
  if (value && typeof value === "object" && "label" in value) return { ...op, [key]: { ...value, label } };
  return op;
}

function openItems(items: ChartChangeItem[]): ChartChangeItem[] {
  return items.filter((item) => item.state === "pending" || item.state === "edited");
}

export function ChartChangeList({ sections }: { sections: ChartSection[] }): JSX.Element | null {
  const changes = useChartChanges();
  const headingId = useId();
  const mine = changes.items.filter((item) => sections.includes(item.op.section as ChartSection));
  const pending = openItems(changes.items);
  if (mine.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className="mb-3 rounded-md border border-amber-200 bg-amber-50 p-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h4 id={headingId} className="font-medium text-amber-950">
          Halo Sense
        </h4>
        {pending.length > 0 ? (
          <>
            <button type="button" className="rounded border bg-white px-2 py-1" onClick={() => acceptChartChanges()}>
              Accept all
            </button>
            <button type="button" className="rounded border bg-white px-2 py-1" onClick={() => rejectChartChanges()}>
              Reject all
            </button>
          </>
        ) : null}
        {changes.canUndo ? (
          <button type="button" className="rounded border bg-white px-2 py-1" onClick={() => undoChartChanges()}>
            Undo
          </button>
        ) : null}
      </div>
      {changes.notice ? (
        <p role="status" className="mt-1 text-amber-950">
          {changes.notice}
        </p>
      ) : null}
      {changes.summary && mine.length > 0 ? <p className="mt-1 text-amber-950">{changes.summary}</p> : null}
      <ul className="mt-2 space-y-2">
        {mine.map((item) => {
          const editable = item.state === "pending" || item.state === "edited";
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase text-amber-800">{item.op.op}</span>
              {editable ? (
                <input
                  aria-label={`${item.op.section} ${item.op.op}`}
                  className="min-w-0 flex-1 rounded border bg-white px-2 py-1"
                  value={chartEditLabel(item.op)}
                  onChange={(event) => editChartChange(item.id, withLabel(item.op, event.target.value))}
                />
              ) : (
                <span>
                  {chartEditLabel(item.op)}
                  {item.state === "stale" ? " — the chart changed" : ""}
                  {item.state === "rejected" ? " — rejected" : ""}
                  {item.state === "accepted" ? " — accepted" : ""}
                </span>
              )}
              {editable ? (
                <>
                  <button
                    type="button"
                    data-chart-change-accept
                    className="rounded border bg-white px-2 py-1"
                    onClick={() => acceptChartChanges([item.id])}
                  >
                    Accept
                  </button>
                  <button type="button" className="rounded border bg-white px-2 py-1" onClick={() => rejectChartChanges([item.id])}>
                    Reject
                  </button>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function focusFirstChartChange(): void {
  const button = document.querySelector<HTMLButtonElement>("[data-chart-change-accept]");
  button?.focus();
}
