"use client";

/**
 * prescribe-pad (pad-05): the `Rx pad | SOAP` switch on the visit screen's
 * top row, just after the pane buttons (PP-6). Named "Rx pad" from 6 Dec 2026 (owner); the stored
 * value stays `prescribe`. It carries no "Layout" caption, so it is not
 * confused with the Layouts menu on the same row.
 *
 * A two-option radio group: Tab reaches the chosen option, the arrow keys move
 * between them. The highlight moves on the click itself (its own state, a
 * sliding pill). The screen behind it swaps tabs once the pill has slid: that
 * swap is a heavy render, and run at once it stalled the slide (6 Dec 2026).
 * With reduced motion there is no slide and the swap starts at once.
 */

import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VisitWritingMode } from "@/types/doctor-settings";

const OPTIONS: readonly { mode: VisitWritingMode; label: string; hint: string }[] = [
  {
    mode: "prescribe",
    label: "Rx pad",
    hint: "Write the whole visit on one page, top to bottom, like a prescription pad",
  },
  {
    mode: "soap",
    label: "SOAP",
    hint: "Write the visit in four tabs: Subjective, Objective, Assessment, Plan",
  },
];

/** How long the pill slides; the tab swap waits for it. */
export const VISIT_WRITING_MODE_SLIDE_MS = 150;

function slideAllowed(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface VisitWritingModeSwitchProps {
  mode: VisitWritingMode;
  onChange: (mode: VisitWritingMode) => void;
  /** The last switch could not be saved to the account. */
  saveFailed?: boolean;
  saving?: boolean;
  onRetrySave?: () => void;
  className?: string;
}

export function VisitWritingModeSwitch({
  mode,
  onChange,
  saveFailed = false,
  saving = false,
  onRetrySave,
  className,
}: VisitWritingModeSwitchProps): JSX.Element {
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  // The option just chosen, shown until `mode` catches up with it.
  const [pending, setPending] = useState<VisitWritingMode | null>(null);
  if (pending !== null && pending === mode) setPending(null);
  const shown = pending ?? mode;
  const shownIndex = Math.max(
    0,
    OPTIONS.findIndex((option) => option.mode === shown),
  );

  const swapTimerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (swapTimerRef.current !== null) window.clearTimeout(swapTimerRef.current);
    },
    [],
  );

  const choose = (next: VisitWritingMode) => {
    if (next === shown) return;
    setPending(next);
    if (swapTimerRef.current !== null) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
    // A quick switch back still goes to `onChange`: a swap may already be on
    // its way, and the owner (`useVisitWritingMode`) ignores a repeat.
    if (!slideAllowed()) {
      startTransition(() => onChange(next));
      return;
    }
    swapTimerRef.current = window.setTimeout(() => {
      swapTimerRef.current = null;
      startTransition(() => onChange(next));
    }, VISIT_WRITING_MODE_SLIDE_MS);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (delta === 0) return;
    event.preventDefault();
    const nextIndex = (index + delta + OPTIONS.length) % OPTIONS.length;
    const next = OPTIONS[nextIndex];
    if (!next) return;
    choose(next.mode);
    buttonsRef.current[nextIndex]?.focus();
  };

  return (
    <div className={cn("flex shrink-0 items-center gap-1", className)}>
      <div
        role="radiogroup"
        aria-label="Write the visit as"
        data-testid="visit-writing-mode-switch"
        className="relative grid h-7 grid-cols-2 items-center rounded-md border border-border/70 bg-background p-0.5"
      >
        {/* One pill under both options; it slides rather than jumping. */}
        <span
          aria-hidden
          data-testid="visit-writing-mode-indicator"
          className={cn(
            "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded bg-primary shadow-sm",
            "transition-transform duration-150 ease-out motion-reduce:transition-none",
            shownIndex === 1 ? "translate-x-full" : "translate-x-0",
          )}
        />
        {OPTIONS.map((option, index) => {
          const checked = option.mode === shown;
          return (
            <button
              key={option.mode}
              ref={(el) => {
                buttonsRef.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              // The visible word is the name; without this a browser may
              // name the radio by its tooltip instead (seen in pad-06).
              aria-label={option.label}
              tabIndex={checked ? 0 : -1}
              title={option.hint}
              data-testid={`visit-writing-mode-${option.mode}`}
              onClick={() => choose(option.mode)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "relative z-10 inline-flex h-6 items-center justify-center whitespace-nowrap rounded px-2 text-xs font-medium",
                "transition-colors duration-150 motion-reduce:transition-none",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                checked
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {saveFailed ? (
        <span
          role="alert"
          data-testid="visit-writing-mode-save-failed"
          className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] text-amber-700 dark:text-amber-400"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Not saved to your account
          {onRetrySave ? (
            <button
              type="button"
              onClick={onRetrySave}
              disabled={saving}
              className="rounded px-1 font-medium underline underline-offset-2 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              Retry
            </button>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
