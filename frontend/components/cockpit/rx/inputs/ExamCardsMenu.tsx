"use client";

/**
 * Exam cards: which cards are on the Examination section, and in what order.
 * Looks and behaves like the Rx pad's Manage sections (`PrescribeSectionsMenu`).
 */

import { useEffect, useRef, useState, type RefObject } from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff, RotateCcw, Settings2 } from "lucide-react";
import { SOAP_TAB_CHROME_ICON_BTN_CLASS } from "@/components/cockpit/rx/SoapTabChromeActions";
import { Button } from "@/components/ui/button";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ALL_EXAM_CARDS } from "@/lib/cockpit/exam-cards-page";
import { resolveExamSystem } from "@/lib/cockpit/exam-schema";
import { cn } from "@/lib/utils";

const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary";
/** On a touch screen the row's buttons are a finger's size. */
const ICON_BUTTON = `flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30 ${FOCUS_RING} [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10`;
const TEXT_BUTTON = `min-h-7 shrink-0 rounded-md border border-border px-2 text-xs font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-muted/50 ${FOCUS_RING} [@media(pointer:coarse)]:min-h-10`;

export interface ExamCardsMenuProps {
  /** On the page for every visit, in the doctor's order. */
  kept: readonly string[];
  /** Added for this visit only. */
  added: ReadonlySet<string>;
  /** Has something written for this visit. */
  written: ReadonlySet<string>;
  specialty: string | null;
  onStep: (id: string, direction: "up" | "down") => void;
  onHide: (id: string) => void;
  onKeep: (id: string) => void;
  onAddForVisit: (id: string) => void;
  onRemoveFromVisit: (id: string) => void;
  onReset: () => void;
  /** After "This visit" closes the panel: go to the new card. */
  onGoToCard: (id: string) => void;
  saveFailed: boolean;
  onRetrySave: () => void;
  triggerRef: RefObject<HTMLButtonElement>;
}

export function ExamCardsMenu({
  kept,
  added,
  written,
  specialty,
  onStep,
  onHide,
  onKeep,
  onAddForVisit,
  onRemoveFromVisit,
  onReset,
  onGoToCard,
  saveFailed,
  onRetrySave,
  triggerRef,
}: ExamCardsMenuProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const goToRef = useRef<string | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  /** The button to go on from, when the one just pressed goes away. */
  const nextFocusRef = useRef<string | null>(null);
  const more = ALL_EXAM_CARDS.filter((card) => !kept.includes(card.systemId));

  // From the keyboard, the doctor stays at the card they just changed.
  useEffect(() => {
    const testId = nextFocusRef.current;
    nextFocusRef.current = null;
    if (!testId) return;
    contentRef.current
      ?.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)
      ?.focus({ preventScroll: true });
  }, [kept, isConfirmingReset]);

  function step(id: string, index: number, direction: "up" | "down") {
    const isLastStep = direction === "up" ? index === 1 : index === kept.length - 2;
    if (isLastStep) {
      nextFocusRef.current = `exam-cards-${direction === "up" ? "down" : "up"}-${id}`;
    }
    onStep(id, direction);
  }

  function confirmReset(isOn: boolean) {
    nextFocusRef.current = isOn ? "exam-cards-reset-cancel" : "exam-cards-reset";
    setIsConfirmingReset(isOn);
  }

  const triggerLabel = more.length > 0 ? `Exam cards · ${more.length} more to add` : "Exam cards";

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setIsConfirmingReset(false);
      }}
    >
      <IconTooltipGroup>
        <IconTooltip label={triggerLabel}>
          <PopoverTrigger asChild>
            <Button
              ref={triggerRef}
              type="button"
              variant="ghost"
              size="sm"
              className={cn(SOAP_TAB_CHROME_ICON_BTN_CLASS, "relative")}
              aria-label={triggerLabel}
              data-testid="exam-cards-trigger"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden />
              {more.length > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-muted-foreground px-0.5 text-[9px] font-semibold leading-none text-background">
                  {more.length}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
        </IconTooltip>
      </IconTooltipGroup>
      <PopoverContent
        ref={contentRef}
        align="end"
        // Fits the room the screen has, so Reset is always reachable; only the
        // list scrolls.
        className="flex max-h-[min(32rem,var(--radix-popover-content-available-height))] w-[26rem] max-w-[calc(100vw-2rem)] flex-col p-0"
        collisionPadding={8}
        aria-label="Exam cards"
        data-testid="exam-cards-menu"
        onCloseAutoFocus={(event) => {
          const id = goToRef.current;
          goToRef.current = null;
          if (!id) return;
          event.preventDefault();
          onGoToCard(id);
        }}
      >
        <div className="shrink-0 border-b border-border px-3 py-2.5">
          <p className="text-sm font-medium">Exam cards</p>
          <p className="text-xs text-muted-foreground">
            {kept.length} on your page · {more.length} more to add. Hiding a card deletes nothing.
          </p>
        </div>
        {saveFailed ? (
          <p
            className="flex shrink-0 flex-wrap items-center gap-x-2 border-b border-border px-3 py-2 text-xs text-destructive"
            role="alert"
          >
            Could not save. Your cards stay this way until you leave this visit.
            <button
              type="button"
              className={`rounded-sm font-medium underline underline-offset-2 ${FOCUS_RING}`}
              onClick={onRetrySave}
            >
              Try again
            </button>
          </p>
        ) : null}
        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5" aria-label="Exam cards">
          {kept.map((id, index) => {
            const { label } = resolveExamSystem(id);
            return (
              <li
                key={id}
                className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted/50"
                data-testid={`exam-cards-row-${id}`}
              >
                <button
                  type="button"
                  className={ICON_BUTTON}
                  aria-label={`Move ${label} up`}
                  disabled={index === 0}
                  onClick={() => step(id, index, "up")}
                  data-testid={`exam-cards-up-${id}`}
                >
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  className={cn(ICON_BUTTON, "-ml-2")}
                  aria-label={`Move ${label} down`}
                  disabled={index === kept.length - 1}
                  onClick={() => step(id, index, "down")}
                  data-testid={`exam-cards-down-${id}`}
                >
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                </button>
                <p className="min-w-0 flex-1 break-words text-sm leading-snug">{label}</p>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  aria-label={`Hide ${label}`}
                  // The page needs one card, and an empty list means "the starting cards".
                  disabled={kept.length === 1}
                  title={kept.length === 1 ? "Keep at least one card" : "Hide"}
                  onClick={() => {
                    nextFocusRef.current = `exam-cards-keep-${id}`;
                    onHide(id);
                  }}
                  data-testid={`exam-cards-hide-${id}`}
                >
                  <Eye className="h-4 w-4" aria-hidden />
                </button>
              </li>
            );
          })}
          {more.length > 0 ? (
            <li className="px-2 pb-1 pt-2.5 text-xs text-muted-foreground" aria-hidden>
              More cards
            </li>
          ) : null}
          {more.map(({ systemId: id, label }) => (
            <li
              key={id}
              className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted/50"
              data-testid={`exam-cards-row-${id}`}
            >
              <div className="min-w-0 flex-1 text-sm leading-snug text-muted-foreground">
                <p className="break-words">{label}</p>
                {written.has(id) ? (
                  <p className="text-xs">On this visit&apos;s page because something is written</p>
                ) : added.has(id) ? (
                  <p className="text-xs">On the page for this visit only</p>
                ) : null}
              </div>
              {written.has(id) ? null : added.has(id) ? (
                <button
                  type="button"
                  className={TEXT_BUTTON}
                  aria-label={`Remove ${label} from this visit`}
                  onClick={() => onRemoveFromVisit(id)}
                  data-testid={`exam-cards-remove-${id}`}
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  className={TEXT_BUTTON}
                  aria-label={`Add ${label} for this visit`}
                  onClick={() => {
                    goToRef.current = id;
                    onAddForVisit(id);
                    setOpen(false);
                  }}
                  data-testid={`exam-cards-visit-${id}`}
                >
                  This visit
                </button>
              )}
              <button
                type="button"
                className={ICON_BUTTON}
                aria-label={`Always show ${label}`}
                title="Always show"
                onClick={() => {
                  nextFocusRef.current = `exam-cards-hide-${id}`;
                  onKeep(id);
                }}
                data-testid={`exam-cards-keep-${id}`}
              >
                <EyeOff className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className="shrink-0 border-t border-border p-2">
          {isConfirmingReset ? (
            <div role="group" aria-label="Reset to default" className="space-y-2">
              <p className="text-xs text-foreground">
                Put back the starting cards{specialty ? ` for ${specialty}` : ""}? Nothing written
                in this visit changes.
              </p>
              <div className="flex justify-end gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-testid="exam-cards-reset-cancel"
                  onClick={() => confirmReset(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  data-testid="exam-cards-reset-confirm"
                  onClick={() => {
                    confirmReset(false);
                    onReset();
                  }}
                >
                  Reset
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className={`inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-muted/50 ${FOCUS_RING}`}
              data-testid="exam-cards-reset"
              onClick={() => confirmReset(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Reset to default
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
