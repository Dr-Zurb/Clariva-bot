"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { ExamSystemStatusToolbar } from "@/components/cockpit/rx/inputs/ExamSystemStatusToolbar";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import {
  RX_EXAM_ADDITIONAL_NOTES_LABEL,
  RX_EXAM_FIELD_LABEL_BLOCK_CLASS,
  RX_EXAM_FIELD_LABEL_CLASS,
  RX_EXAM_SUBSECTION_HEADING_CLASS,
  RX_FIELD_INPUT_CLASS,
} from "@/components/cockpit/rx/sections/field-styles";
import {
  CHART_SELECT_CHIP_GROUP_CLASS,
  chartSelectChipClass,
} from "@/components/ehr/chart/chart-chip-styles";
import { Collapse } from "@/components/ui/Collapse";
import { EXAM_NOTES_MAX_LENGTH } from "@/lib/cockpit/apply-exam-text";
import {
  findingEntryHasAttributes,
  patchFindingEntryAttributes,
} from "@/lib/cockpit/exam-finding-utils";
import { isTeleconsult } from "@/lib/cockpit/exam-schema";
import {
  describeExtraExamFinding,
  isPairOfSides,
  nextPlaceRow,
  otherSideOf,
  withLinkedDetails,
  type ExtraExamCard,
  type ExtraExamFindingDef,
} from "@/lib/cockpit/extra-exam-cards";
import type { GeneralExamFieldDef } from "@/lib/cockpit/general-exam-finding-schema";
import { cn } from "@/lib/utils";
import type { ExamFindingEntry, ExamSystemFinding } from "@/types/prescription";

/** The longest value the server keeps for one detail of a finding. */
const DETAIL_MAX_LENGTH = 200;

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");

function ChipRow({
  field,
  value,
  disabled,
  testId,
  onChange,
}: {
  field: GeneralExamFieldDef;
  value: string;
  disabled: boolean;
  testId: string;
  onChange: (value: string | null) => void;
}) {
  const selected = value.split(",").map((part) => part.trim()).filter(Boolean);

  function toggle(chip: string) {
    const isOn = selected.includes(chip);
    if (!field.multi) {
      onChange(isOn ? null : chip);
      return;
    }
    // In the order of the buttons, so the note reads the same every time.
    const next = (field.chips ?? []).filter((item) =>
      item === chip ? !isOn : selected.includes(item),
    );
    onChange(next.join(", ") || null);
  }

  return (
    <div>
      <span className={RX_EXAM_FIELD_LABEL_CLASS}>{field.label}</span>
      <div
        className={cn(CHART_SELECT_CHIP_GROUP_CLASS, "mt-1")}
        role="group"
        aria-label={field.label}
      >
        {(field.chips ?? []).map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={disabled}
            aria-pressed={selected.includes(chip)}
            onClick={() => toggle(chip)}
            className={chartSelectChipClass(selected.includes(chip))}
            data-testid={`${testId}-${slug(chip)}`}
          >
            {chip}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One picked finding: its name and details, opened to change them. */
function FindingRow({
  testId,
  def,
  fields,
  entry,
  disabled,
  open,
  onOpenChange,
  onPatch,
  onRemove,
}: {
  testId: string;
  def: ExtraExamFindingDef;
  fields: readonly GeneralExamFieldDef[];
  entry: ExamFindingEntry;
  disabled: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPatch: (patch: Record<string, string | null>) => void;
  onRemove: () => void;
}) {
  const attributes = entry.attributes ?? {};
  const { name, details } = describeExtraExamFinding(def, attributes);

  return (
    <div className="rounded-md border border-border bg-card" data-testid={`${testId}-row`}>
      <div className="flex items-center gap-1 px-2 py-1">
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-sm text-left"
          data-testid={`${testId}-toggle`}
        >
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "-rotate-180",
            )}
            aria-hidden
          />
          <span className={cn("shrink-0", RX_EXAM_FIELD_LABEL_CLASS)}>{name}</span>
          <span className="truncate text-xs text-muted-foreground">
            {details.length > 0 ? details.join(" · ") : open ? null : "Add details"}
          </span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground disabled:opacity-50"
          data-testid={`${testId}-remove`}
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <Collapse open={open} className="space-y-2 border-t border-border/50 px-2 pb-2 pt-2">
        {fields.map((field) =>
          field.type === "chips" ? (
            <ChipRow
              key={field.key}
              field={field}
              value={attributes[field.key] ?? ""}
              disabled={disabled}
              testId={`${testId}-${field.key}`}
              onChange={(value) => onPatch({ [field.key]: value })}
            />
          ) : (
            <div key={field.key}>
              <label
                htmlFor={`${testId}-${field.key}`}
                className={RX_EXAM_FIELD_LABEL_BLOCK_CLASS}
              >
                {field.label}
              </label>
              <input
                id={`${testId}-${field.key}`}
                type="text"
                value={attributes[field.key] ?? ""}
                disabled={disabled}
                placeholder={field.placeholder}
                maxLength={DETAIL_MAX_LENGTH}
                onChange={(event) => onPatch({ [field.key]: event.target.value || null })}
                className={RX_FIELD_INPUT_CLASS}
                data-testid={`${testId}-${field.key}`}
              />
            </div>
          ),
        )}
      </Collapse>
    </div>
  );
}

/** With a row for each side, "Both sides" would say the same joint twice. */
const onlyOneSide = (field: GeneralExamFieldDef): GeneralExamFieldDef =>
  field.key === "side"
    ? { ...field, chips: field.chips?.filter((chip) => otherSideOf(chip)) }
    : field;

export interface ExamExtraSystemBodyProps {
  card: ExtraExamCard;
  finding?: ExamSystemFinding;
  disabled?: boolean;
  onDone: () => void;
}

/** The inside of an extra exam card: tap what is seen, then add its details. */
export function ExamExtraSystemBody({
  card,
  finding,
  disabled = false,
  onDone,
}: ExamExtraSystemBodyProps) {
  const { dispatch, state } = useRxForm();
  const { systemId } = card;
  const status = finding?.status ?? "not_examined";
  const entries = finding?.findings ?? [];
  const notes = finding?.notes ?? "";
  /** The open row, by its place in the list: one joint can have two rows. */
  const [openAt, setOpenAt] = useState<number | null>(null);

  const rowsOf = (findingId: string): number[] =>
    entries.flatMap((entry, at) => (entry.findingId === findingId ? [at] : []));
  const attributesOf = (rows: readonly number[]) => rows.map((at) => entries[at]!.attributes ?? {});

  function commit(nextEntries: ExamFindingEntry[], nextNotes: string) {
    if (nextEntries.length === 0 && !nextNotes.trim()) {
      dispatch({ type: "CLEAR_EXAM_SYSTEM", systemId });
      return;
    }
    dispatch({
      type: "SET_EXAM_SYSTEM",
      systemId,
      status: "abnormal",
      findings: nextEntries,
      notes: nextNotes,
    });
  }

  function clear() {
    dispatch({ type: "CLEAR_EXAM_SYSTEM", systemId });
    setOpenAt(null);
  }

  function markNormal() {
    if (status === "normal") {
      clear();
      return;
    }
    dispatch({ type: "SET_EXAM_SYSTEM", systemId, status: "normal", findings: [], notes: null });
    setOpenAt(null);
  }

  function add(findingId: string, attributes: Record<string, string> = {}) {
    commit([...entries, { findingId, attributes }], notes);
    setOpenAt(entries.length);
  }

  function remove(at: number) {
    if (openAt !== null && at <= openAt) setOpenAt(at === openAt ? null : openAt - 1);
    commit(entries.filter((_, i) => i !== at), notes);
  }

  /** A second tap takes the finding off again, unless that would lose details. */
  function tap(findingId: string) {
    const rows = rowsOf(findingId);
    const first = rows[0];
    if (first === undefined) add(findingId);
    else if (rows.length === 1 && !findingEntryHasAttributes(entries[first]!)) remove(first);
    else setOpenAt(openAt !== null && rows.includes(openAt) ? null : first);
  }

  function patch(def: ExtraExamFindingDef, at: number, change: Record<string, string | null>) {
    const rows = rowsOf(def.findingId);
    // Two rows, one for each side: to change one side is to change both.
    const isSwap = "side" in change && isPairOfSides(attributesOf(rows));
    if (isSwap && !change.side) return;
    commit(
      entries.map((entry, i) => {
        if (i === at) {
          return patchFindingEntryAttributes(
            entry,
            withLinkedDetails(def, entry.attributes ?? {}, change),
          );
        }
        return isSwap && rows.includes(i)
          ? patchFindingEntryAttributes(entry, { side: otherSideOf(change.side) })
          : entry;
      }),
      notes,
    );
  }

  return (
    <div className="space-y-2.5" data-testid={`exam-${systemId}-system-body`}>
      <ExamSystemStatusToolbar
        systemId={systemId}
        status={status}
        normalLine={
          notes.trim()
            ? null
            : isTeleconsult(state.consultationType)
              ? card.teleconsultNormalLine
              : card.normalLine
        }
        disabled={disabled}
        onMarkNormal={markNormal}
        onClear={clear}
      />

      {status !== "normal" ? (
        <div className="space-y-3">
          {card.subsections.map((subsection) => {
            const defs = card.findings.filter((def) => def.subsectionId === subsection.id);
            return (
              <section
                key={subsection.id}
                className="space-y-2 rounded-md border border-border/60 bg-muted/15 px-2.5 py-2"
                data-testid={`exam-subsection-${systemId}-${subsection.id}`}
              >
                <h4 className={RX_EXAM_SUBSECTION_HEADING_CLASS}>{subsection.label}</h4>
                <div
                  className={CHART_SELECT_CHIP_GROUP_CLASS}
                  role="group"
                  aria-label={`${card.label}: ${subsection.label}`}
                >
                  {defs.map((def) => {
                    const isPicked = rowsOf(def.findingId).length > 0;
                    return (
                      <button
                        key={def.findingId}
                        type="button"
                        disabled={disabled}
                        aria-pressed={isPicked}
                        onClick={() => tap(def.findingId)}
                        className={chartSelectChipClass(isPicked)}
                        data-testid={`exam-finding-${systemId}-${def.findingId}`}
                      >
                        {def.label}
                      </button>
                    );
                  })}
                </div>
                {defs.map((def) => {
                  const rows = rowsOf(def.findingId);
                  const isPair = isPairOfSides(attributesOf(rows));
                  const next = disabled ? null : nextPlaceRow(def, attributesOf(rows));
                  const testId = `exam-${systemId}-${def.findingId}`;
                  return (
                    <Fragment key={def.findingId}>
                      {rows.map((at, i) => (
                        <FindingRow
                          key={i}
                          testId={i === 0 ? testId : `${testId}-${i + 1}`}
                          def={def}
                          fields={isPair ? def.fields.map(onlyOneSide) : def.fields}
                          entry={entries[at]!}
                          disabled={disabled}
                          open={openAt === at}
                          onOpenChange={(open) => setOpenAt(open ? at : null)}
                          onPatch={(change) => patch(def, at, change)}
                          onRemove={() => remove(at)}
                        />
                      ))}
                      {next ? (
                        <button
                          type="button"
                          onClick={() => add(def.findingId, next.attributes)}
                          className="inline-flex items-center gap-1 rounded-md border border-dashed border-border px-2 py-1 text-xs font-medium text-muted-foreground hover:border-primary/60 hover:text-foreground"
                          data-testid={`${testId}-add-row`}
                        >
                          <Plus className="h-3 w-3" aria-hidden />
                          {next.label}
                        </button>
                      ) : null}
                    </Fragment>
                  );
                })}
              </section>
            );
          })}

          <div className="rounded-md border border-border/60 bg-muted/15 px-2.5 py-2">
            <label
              htmlFor={`exam-notes-${systemId}`}
              className={RX_EXAM_SUBSECTION_HEADING_CLASS}
            >
              {RX_EXAM_ADDITIONAL_NOTES_LABEL}
            </label>
            <input
              id={`exam-notes-${systemId}`}
              type="text"
              value={notes}
              onChange={(event) => commit(entries, event.target.value)}
              disabled={disabled}
              className={cn(RX_FIELD_INPUT_CLASS, "mt-2")}
              placeholder="Additional detail (optional)"
              maxLength={EXAM_NOTES_MAX_LENGTH}
              data-testid={`exam-notes-${systemId}`}
            />
          </div>
        </div>
      ) : null}

      <div className="flex justify-center pt-0.5">
        <button
          type="button"
          onClick={onDone}
          aria-label={`Collapse ${card.label}`}
          data-testid={`exam-done-${systemId}`}
          className="flex items-center gap-1 rounded-full border border-border/60 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronUp className="h-3 w-3" aria-hidden />
          Done
        </button>
      </div>
    </div>
  );
}
