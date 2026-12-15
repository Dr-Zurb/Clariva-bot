"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  examFindingsWithPlainText,
  normalizeExamFindings,
  useRxForm,
} from "@/components/cockpit/rx/RxFormContext";
import { RX_FIELD_INPUT_CLASS } from "@/components/cockpit/rx/sections/field-styles";
import { TemplateNoticeLine } from "@/components/cockpit/rx/templates/TemplateNoticeLine";
import { TemplateOptionRow } from "@/components/cockpit/rx/templates/TemplateOptionRow";
import { useTemplateSearch } from "@/hooks/useTemplateSearch";
import {
  applyExamText,
  EXAM_NOTES_MAX_LENGTH,
  type ExamTextResult,
} from "@/lib/cockpit/apply-exam-text";
import { addObjectiveTemplate } from "@/lib/cockpit/apply-objective-template";
import { resolveExamSystem } from "@/lib/cockpit/exam-schema";
import { cn } from "@/lib/utils";
import type { ExamSystemFinding } from "@/types/prescription";
import type { DoctorRxTemplate } from "@/types/rx-template";

export interface ExamCaptureBarProps {
  /** The cards the doctor keeps on the page, which "rest normal" speaks for. */
  keptCards?: readonly string[];
  /** Opens one system's card, to change what was added. */
  onOpenSystem: (systemId: string) => void;
}

/** The last line that was added, so it can be undone as one step. */
interface AddedLine {
  typed: string;
  before: ExamSystemFinding[];
  /** The cards right after adding. Undo goes away once they change again. */
  after: string;
  result: ExamTextResult;
}

const TEXT_BUTTON_CLASS =
  "rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * One box for the whole examination. Each finding goes to its own card. A saved
 * exam template is picked with an arrow key or a click; Enter adds the typed
 * words otherwise (TPL-D1).
 */
export function ExamCaptureBar({ keptCards, onOpenSystem }: ExamCaptureBarProps) {
  const { state, dispatch } = useRxForm();
  const { examFindings, examinationFindings } = state.fields;
  const [draft, setDraft] = useState("");
  const [added, setAdded] = useState<AddedLine | null>(null);
  const boxRef = useRef<HTMLTextAreaElement | null>(null);
  /** Text an Undo put back. Leaving the box must not add it again. */
  const undoneRef = useRef<string | null>(null);
  const pointerDownRef = useRef(false);
  const listId = useId();
  /** -1 until the doctor moves to a template. */
  const [activeTemplate, setActiveTemplate] = useState(-1);
  const [isListClosed, setIsListClosed] = useState(false);
  const { suggestions, pickTemplate } = useTemplateSearch(
    "exam_systemic",
    draft,
    (template, fields) => addObjectiveTemplate("exam_systemic", template, fields),
  );
  const templates = isListClosed ? [] : suggestions;

  const current = useMemo(
    () => examFindingsWithPlainText({ examFindings, examinationFindings }),
    [examFindings, examinationFindings],
  );
  const preview = useMemo(
    () => (draft.trim() ? applyExamText(current, draft, keptCards) : null),
    [current, draft, keptCards],
  );
  const isUnchanged = useMemo(
    () => added !== null && JSON.stringify(examFindings) === added.after,
    [added, examFindings],
  );

  useEffect(() => {
    const down = () => {
      pointerDownRef.current = true;
    };
    const up = () => {
      pointerDownRef.current = false;
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);

  // New words, new list: a highlight must never stay on a row that has changed.
  useEffect(() => {
    setActiveTemplate(-1);
    setIsListClosed(false);
  }, [draft]);

  // Grow with the text, so a long line is never hidden.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    if (box.scrollHeight > 0) box.style.height = `${box.scrollHeight + 2}px`;
  }, [draft]);

  function add(): (() => void) | null {
    if (!preview || preview.tooLong || preview.changes.length === 0) return null;
    const line: AddedLine = {
      typed: draft,
      before: current,
      after: JSON.stringify(normalizeExamFindings(preview.examFindings)),
      result: preview,
    };
    dispatch({ type: "SET_EXAM_FINDINGS", examFindings: preview.examFindings });
    return () => {
      setAdded(line);
      setDraft("");
      undoneRef.current = null;
    };
  }

  /** The typed words were only a search, so they do not go on the note. */
  function addTemplate(template: DoctorRxTemplate) {
    pickTemplate(template);
    setAdded(null);
    setDraft("");
    undoneRef.current = null;
    boxRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return;
    if (templates.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveTemplate(Math.min(activeTemplate + 1, templates.length - 1));
        return;
      }
      if (event.key === "ArrowUp" && activeTemplate >= 0) {
        event.preventDefault();
        // Above the first row: back to the typed words.
        setActiveTemplate(activeTemplate - 1);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setIsListClosed(true);
        setActiveTemplate(-1);
        return;
      }
    }
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    const picked = templates[activeTemplate];
    if (picked) addTemplate(picked.template);
    else add()?.();
  }

  /** Typed findings are never left behind when the doctor moves on without Enter. */
  function handleBlur() {
    const onlyWindowLeft = document.activeElement === boxRef.current;
    if (!onlyWindowLeft) setIsListClosed(true);
    if (onlyWindowLeft || undoneRef.current === draft) return;
    const show = add();
    if (!show) return;
    if (!pointerDownRef.current) {
      show();
      return;
    }
    // The lines under the box change height. Wait for the click to finish, so
    // the card being clicked does not move away from under the pointer.
    window.addEventListener("pointerup", () => setTimeout(show, 0), { once: true });
  }

  function undo() {
    if (!added) return;
    dispatch({ type: "SET_EXAM_FINDINGS", examFindings: added.before });
    undoneRef.current = added.typed;
    setDraft(added.typed);
    setAdded(null);
    boxRef.current?.focus();
  }

  const addedIds = added?.result.changes.flatMap((change) => change.systemIds) ?? [];
  const checks = (preview ?? (isUnchanged ? added?.result : null))?.checks ?? [];

  return (
    <div className="relative space-y-1" data-testid="exam-capture-bar">
      <textarea
        ref={boxRef}
        rows={1}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => setIsListClosed(false)}
        onBlur={handleBlur}
        placeholder="Type findings, e.g. pallor+, chest b/l wheeze, P/A soft, rest normal"
        aria-label="Type the examination"
        aria-describedby="exam-capture-hint"
        aria-controls={templates.length > 0 ? listId : undefined}
        aria-activedescendant={activeTemplate >= 0 ? `${listId}-${activeTemplate}` : undefined}
        enterKeyHint="done"
        autoComplete="off"
        maxLength={EXAM_NOTES_MAX_LENGTH}
        className={cn(
          RX_FIELD_INPUT_CLASS,
          // The example stays on one line on a phone.
          "block resize-none overflow-hidden placeholder-shown:whitespace-nowrap",
        )}
        data-testid="exam-capture-input"
      />
      <div
        id="exam-capture-hint"
        className="space-y-0.5 text-[11px] text-muted-foreground empty:hidden"
        aria-live="polite"
        data-testid="exam-capture-hint"
      >
        {preview?.tooLong ? (
          <p className="text-destructive">
            Too long for one card. Add it in smaller parts.
          </p>
        ) : preview && preview.changes.length === 0 ? (
          <p>Nothing to add. Every system already has something written.</p>
        ) : preview ? (
          <p>
            <kbd className="rounded border border-border bg-muted px-1">↵</kbd> adds{" "}
            {preview.changes.map((change, i) => (
              <span key={`${change.label}-${i}`}>
                {i > 0 ? "; " : null}
                <span className="font-medium text-foreground">{change.label}</span>: {change.text}
              </span>
            ))}
          </p>
        ) : added && isUnchanged ? (
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span>Added to</span>
            {addedIds.map((systemId) => (
              <button
                key={systemId}
                type="button"
                onClick={() => onOpenSystem(systemId)}
                className={TEXT_BUTTON_CLASS}
                data-testid={`exam-capture-open-${systemId}`}
              >
                {resolveExamSystem(systemId).label}
              </button>
            ))}
            <button
              type="button"
              onClick={undo}
              className={cn(TEXT_BUTTON_CLASS, "font-medium text-foreground")}
              data-testid="exam-capture-undo"
            >
              Undo
            </button>
          </p>
        ) : null}
        {checks.map((check) => (
          <p key={check} className="text-amber-800 dark:text-amber-200" data-testid="exam-capture-check">
            {check}. Please check.
          </p>
        ))}
      </div>
      <TemplateNoticeLine scope="exam_systemic" />
      {templates.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Saved exam templates"
          className="absolute left-0 right-0 top-full z-30 overflow-hidden rounded-md border border-border bg-card shadow-md"
          data-testid="exam-template-list"
        >
          {templates.map((suggestion, i) => (
            <TemplateOptionRow
              key={suggestion.id}
              id={`${listId}-${i}`}
              suggestion={suggestion}
              active={i === activeTemplate}
              onPick={() => addTemplate(suggestion.template)}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
