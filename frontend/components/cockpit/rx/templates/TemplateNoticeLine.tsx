"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useRxForm, type RxFormFields } from "@/components/cockpit/rx/RxFormContext";
import { useRxSectionLock } from "@/components/cockpit/rx/useRxLock";
import {
  postTemplateNotice,
  readTemplateNotice,
  subscribeTemplateNotice,
  templateNoticeKey,
  type TemplateNotice,
} from "@/lib/cockpit/template-notice-store";
import { cn } from "@/lib/utils";
import type { RxTemplateScope } from "@/types/rx-template";

/** Long enough to read. A line with Undo on the note stays until the note changes. */
const PLAIN_LINE_MS = 6000;
const CHART_UNDO_MS = 15000;

function sameValue(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** Clears a line that nothing on the note can clear. `clear` must be stable. */
export function useNoticeTimeout(
  notice: Pick<TemplateNotice, "onUndo"> | null,
  clear: () => void,
): void {
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(clear, notice.onUndo ? CHART_UNDO_MS : PLAIN_LINE_MS);
    return () => window.clearTimeout(timer);
  }, [clear, notice]);
}

export function TemplateNoticeText({
  scope,
  text,
  onUndo,
  inline = false,
}: {
  scope: RxTemplateScope;
  text?: string;
  onUndo?: () => void;
  /** Beside a tab's buttons: one row, where a long name is cut and Undo is not. */
  inline?: boolean;
}) {
  return (
    <p
      role="status"
      className={cn(
        "text-[11px] text-muted-foreground empty:hidden",
        inline ? "flex min-w-0 items-baseline whitespace-pre" : "mt-1",
      )}
      data-testid={`template-notice-${scope}`}
    >
      {inline && text ? (
        <span className="truncate" title={text}>
          {text}
        </span>
      ) : (
        text
      )}
      {text && onUndo ? (
        <>
          {" · "}
          <button
            type="button"
            className="-my-1.5 rounded-sm py-1.5 font-medium text-foreground underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            data-testid={`template-undo-${scope}`}
            onClick={onUndo}
          >
            Undo
          </button>
        </>
      ) : null}
    </p>
  );
}

/**
 * What a template added, with Undo: under a section's box, or `inline` beside
 * the buttons of a whole tab or the Rx pad. Undo goes away once the doctor
 * changes what was added, so it never takes newer writing with it.
 */
export function TemplateNoticeLine({
  scope,
  sectionId,
  inline,
}: {
  scope: RxTemplateScope;
  /** For one of the doctor's own sections, which share one scope. */
  sectionId?: string;
  inline?: boolean;
}) {
  const { contentLocked } = useRxSectionLock();
  const { appointmentId, state, dispatch } = useRxForm();
  const key = templateNoticeKey(appointmentId, scope, sectionId);
  const subscribe = useCallback(
    (listener: () => void) => subscribeTemplateNotice(key, listener),
    [key],
  );
  const notice = useSyncExternalStore(
    subscribe,
    () => readTemplateNotice(key),
    () => null,
  );

  /**
   * A large template reaches the note in steps, so a field may still hold its
   * old value when the line is posted. Only a value that is neither is an edit.
   */
  const noteIs = useMemo((): "after" | "before" | "edited" => {
    const { before, after } = notice ?? {};
    if (!before || !after) return "after";
    const fields = Object.keys(after) as (keyof RxFormFields)[];
    const added = fields.filter((field) => sameValue(after[field], state.fields[field]));
    const old = fields.filter((field) => sameValue(before[field], state.fields[field]));
    if (fields.some((field) => !added.includes(field) && !old.includes(field))) return "edited";
    return added.length > 0 ? "after" : "before";
  }, [notice, state.fields]);
  const visible = noteIs === "after" ? notice : null;

  useEffect(() => {
    if (notice && noteIs === "edited") postTemplateNotice(key, null);
  }, [key, noteIs, notice]);

  const clear = useCallback(() => {
    postTemplateNotice(key, null);
  }, [key]);
  useNoticeTimeout(notice?.after ? null : notice, clear);

  const undo = () => {
    if (visible?.before) dispatch({ type: "PATCH_FIELDS", patch: visible.before });
    visible?.onUndo?.();
    clear();
  };

  return (
    <TemplateNoticeText
      scope={scope}
      inline={inline}
      text={visible?.text}
      onUndo={!contentLocked && (visible?.before || visible?.onUndo) ? undo : undefined}
    />
  );
}
