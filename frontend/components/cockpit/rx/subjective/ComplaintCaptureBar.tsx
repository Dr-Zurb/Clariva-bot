"use client";

import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { isComplaintCategory } from "@/lib/cockpit/complaint-schema";
import {
  ComplaintAutocomplete,
  type ComplaintCommitPayload,
} from "@/components/cockpit/rx/subjective/ComplaintAutocomplete";
import { RX_FIELD_INPUT_CLASS } from "@/components/cockpit/rx/sections/field-styles";
import { cn } from "@/lib/utils";
import type {
  ComplaintCapturePayload,
  ComplaintComboCapture,
} from "@/lib/cockpit/complaint-capture";
import { buildComplaintDetailSummary } from "@/lib/cockpit/complaint-card-state";
import { wordsIn } from "@/lib/cockpit/complaint-display";
import { splitComplaintLine } from "@/lib/cockpit/complaint-line-split";
import { formatTitleWithDuration } from "@/lib/cockpit/complaint-time-text";
import { readTitleDetails } from "@/lib/cockpit/parse-complaint-text";
import { useDoctorComplaintCombos } from "@/hooks/useDoctorComplaintCombos";
import { useTemplateSuggestions } from "@/hooks/useTemplateSearch";
import type { DoctorComplaintCombo } from "@/lib/api/doctor-complaint-combos";
import type { DoctorRxTemplate } from "@/types/rx-template";
import {
  formatComplaintComboHint,
  matchComplaintCombos,
} from "@/lib/cockpit/complaint-combos";

export interface ComplaintCaptureBarProps {
  disabled?: boolean;
  token?: string;
  onCapture: (payload: ComplaintCapturePayload) => void;
  /** What came of the last line ("Already added: Fever."). Gone once the doctor types again. */
  note?: string | null;
  inputId?: string;
  /** Accessible name when no external <label htmlFor> is present. */
  inputAriaLabel?: string;
  /** The box for associated symptoms, where every comma starts a new one. */
  isAssociated?: boolean;
  /** Offers the doctor's chief complaint templates while typing. */
  onPickTemplate?: (template: DoctorRxTemplate) => void;
}

/** "fever 2 days, cou" → what is finished, and what is still being typed. */
function splitAtLastComma(line: string): { typedBefore: string; current: string } {
  const end = Math.max(line.lastIndexOf(","), line.lastIndexOf(";")) + 1;
  return { typedBefore: line.slice(0, end).trim(), current: line.slice(end).trim() };
}

/** What Enter will do with the line, or null when there is nothing to tell. */
function readPreview(
  line: string,
  isAssociated: boolean,
): { cards: string[] } | { details: string } | null {
  if (wordsIn(line).length === 0) return null;
  const complaints = splitComplaintLine(line, { isAssociated });
  if (complaints.length > 1) {
    return {
      cards: complaints.map(({ title, duration }) => formatTitleWithDuration(title, duration)),
    };
  }
  const { title, duration } = complaints[0]!;
  const { patch, associated } = readTitleDetails(title);
  const details = [
    duration,
    buildComplaintDetailSummary({ id: "preview", name: title, ...patch }, { full: true }).fullText,
    associated.length > 0 ? `+ ${associated.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return details ? { details } : null;
}

function EnterKey() {
  return <kbd className="rounded border border-border bg-muted px-1">↵</kbd>;
}

export function ComplaintCaptureBar({
  disabled = false,
  token,
  onCapture,
  note,
  inputId = "complaint-capture",
  inputAriaLabel = "Add chief complaint",
  isAssociated = false,
  onPickTemplate,
}: ComplaintCaptureBarProps) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { combos, clearCombo } = useDoctorComplaintCombos(token ?? "");

  const { typedBefore, current } = splitAtLastComma(draft);
  const matchingCombos = useMemo(
    () => (token ? matchComplaintCombos(combos, current) : []),
    [combos, current, token]
  );

  const templates = useTemplateSuggestions(
    onPickTemplate && token ? token : "",
    "chief_complaints",
    current,
  );

  const extraOptions = useMemo(
    () => [
      ...matchingCombos.map((combo, idx) => ({
        id: `${combo.nameKey}:${combo.lastUsedAt}:${idx}`,
        label: formatComplaintComboHint(combo),
        badge: idx === 0 ? "Most frequent" : undefined,
      })),
      ...templates,
    ],
    [matchingCombos, templates]
  );

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const emitCapture = useCallback(
    (payload: ComplaintCapturePayload) => {
      const trimmed = payload.name.trim();
      if (!trimmed) return;
      onCapture({ ...payload, name: trimmed });
      setDraft("");
      focusInput();
    },
    [onCapture, focusInput],
  );

  const comboCapture = useCallback((combo: DoctorComplaintCombo): ComplaintComboCapture => ({
    complaintName: combo.complaintName,
    category: combo.category,
    severityBand: combo.severityBand,
    laterality: combo.laterality,
    character: combo.character,
    associatedNames: combo.associatedNames,
  }), []);

  const commitComboById = useCallback(
    (id: string) => {
      const idx = extraOptions.findIndex((option) => option.id === id);
      const combo = matchingCombos[idx];
      if (!combo) return;
      const category = combo.category && isComplaintCategory(combo.category)
        ? combo.category
        : undefined;
      emitCapture({
        name: combo.complaintName,
        category,
        combo: comboCapture(combo),
        typedBefore,
      });
    },
    [comboCapture, emitCapture, extraOptions, matchingCombos, typedBefore]
  );

  const pickExtraById = useCallback(
    (id: string) => {
      const picked = templates.find((template) => template.id === id);
      if (!picked) {
        commitComboById(id);
        return;
      }
      onPickTemplate?.(picked.template);
      // What was typed before the last comma is not the template's, so it stays.
      setDraft(typedBefore ? `${typedBefore} ` : "");
      focusInput();
    },
    [commitComboById, focusInput, onPickTemplate, templates, typedBefore],
  );

  const clearComboById = useCallback(
    (id: string) => {
      const idx = extraOptions.findIndex((option) => option.id === id);
      const combo = matchingCombos[idx];
      if (!combo) return;
      void clearCombo(combo);
    },
    [clearCombo, extraOptions, matchingCombos]
  );

  const handleCommit = useCallback(
    (payload: ComplaintCommitPayload) => {
      if (payload.source === "master") {
        const category = isComplaintCategory(payload.complaint.category)
          ? payload.complaint.category
          : undefined;
        emitCapture({
          name: payload.complaint.name,
          category,
          rawText: payload.rawText,
          typedBefore,
        });
      } else {
        emitCapture({ name: payload.name, oneCard: payload.oneCard });
      }
    },
    [emitCapture, typedBefore],
  );

  const handlePlainKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing || disabled) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    e.preventDefault();
    emitCapture({ name: trimmed, oneCard: e.shiftKey });
  };

  const preview = useMemo(() => readPreview(draft, isAssociated), [draft, isAssociated]);

  const hint = (
    <p className="text-[11px] text-muted-foreground empty:hidden" aria-live="polite">
      {preview && "cards" in preview ? (
        <>
          <EnterKey /> adds {preview.cards.length} cards: {preview.cards.join(" · ")}. Shift+
          <EnterKey /> keeps one card
        </>
      ) : preview ? (
        <>
          <EnterKey /> fills {preview.details}
        </>
      ) : !draft.trim() && note ? (
        note
      ) : null}
    </p>
  );

  if (token) {
    return (
      <div className="space-y-1">
        <div className="flex items-stretch gap-1.5">
          <div className="min-w-0 flex-1">
            <ComplaintAutocomplete
              inputId={inputId}
              value={draft}
              onChange={setDraft}
              searchText={current}
              onCommit={handleCommit}
              extraOptions={extraOptions}
              onSelectExtra={pickExtraById}
              onClearExtra={clearComboById}
              token={token}
              disabled={disabled}
              ariaLabel={inputAriaLabel}
              placeholder="Type a complaint, press Enter"
              inputRef={(el) => {
                inputRef.current = el;
              }}
            />
          </div>
        </div>
        {hint}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex items-stretch gap-1.5">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handlePlainKeyDown}
          placeholder="Type a complaint, press Enter"
          disabled={disabled}
          className={cn(RX_FIELD_INPUT_CLASS, "flex-1")}
          maxLength={200}
          autoComplete="off"
          aria-label={inputAriaLabel}
        />
      </div>
      {hint}
    </div>
  );
}
