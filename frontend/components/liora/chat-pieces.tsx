/**
 * Shared Halo Sense chat pieces (cai-58).
 * They render what the caller passes. They know nothing about a patient or a chart.
 */

"use client";

import { forwardRef, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUp, Sparkles, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { HALO_SENSE_NAME } from "@/lib/liora/name";
import { cn } from "@/lib/utils";

const BOX_MAX_PX = 112;

export function HaloSenseThinking(): JSX.Element {
  return (
    <div className="flex items-center gap-1 py-2" aria-label={`${HALO_SENSE_NAME} is thinking`} role="status">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          className="size-1.5 rounded-full bg-muted-foreground/70 motion-safe:animate-bounce"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </div>
  );
}

/** The doctor's message. `leading` is a control beside the bubble, such as edit. */
export function HaloSenseDoctorBubble({
  leading,
  children,
}: {
  leading?: ReactNode;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="group flex w-full items-start justify-end gap-1">
      {leading}
      <div className="max-w-[85%] rounded-2xl bg-muted px-3 py-2 text-sm">
        <span className="sr-only">You</span>
        {children}
      </div>
    </div>
  );
}

/** Halo Sense's reply. `mark` draws the sparkles icon. Today's chat leaves it off. */
export function HaloSenseReplyColumn({
  mark = false,
  children,
}: {
  mark?: boolean;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="flex justify-start">
      {mark ? <Sparkles aria-hidden="true" className="mr-1.5 mt-1 size-3.5 shrink-0 text-muted-foreground" /> : null}
      <div className="w-full max-w-[85%] pr-2 text-sm">
        <span className="sr-only">{HALO_SENSE_NAME}</span>
        {children}
      </div>
    </div>
  );
}

export function HaloSenseChipRow({
  chips,
  onSelect,
  label = "Suggestions",
  variant = "pills",
  className,
}: {
  chips: readonly { id: string; label: string }[];
  onSelect: (id: string) => void;
  label?: string;
  variant?: "pills" | "stack";
  className?: string;
}): JSX.Element {
  return (
    <div
      className={cn(variant === "stack" ? "flex w-full flex-col gap-2" : "flex flex-wrap gap-1.5", className)}
      aria-label={label}
    >
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          className={
            variant === "stack"
              ? "rounded-xl border border-border bg-background px-3 py-2.5 text-left text-sm text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              : "rounded-full border border-border bg-background px-2.5 py-1 text-left text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          }
          onClick={() => onSelect(chip.id)}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}

export interface HaloSenseMessageBoxProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  disabled?: boolean;
  disabledReason?: string;
  busy?: boolean;
  sendDisabled?: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}

export const HaloSenseMessageBox = forwardRef<HTMLTextAreaElement, HaloSenseMessageBoxProps>(
  function HaloSenseMessageBox(
    {
      id,
      label,
      value,
      placeholder,
      disabled = false,
      disabledReason,
      busy = false,
      sendDisabled = false,
      onChange,
      onSend,
      onStop,
      onKeyDown,
    },
    forwarded,
  ) {
    const localRef = useRef<HTMLTextAreaElement | null>(null);
    const reason = disabled && disabledReason ? disabledReason : "";

    function setNode(node: HTMLTextAreaElement | null): void {
      localRef.current = node;
      if (typeof forwarded === "function") forwarded(node);
      else if (forwarded) forwarded.current = node;
    }

    useLayoutEffect(() => {
      const box = localRef.current;
      if (!box) return;
      box.style.height = "auto";
      const next = Math.min(box.scrollHeight, BOX_MAX_PX);
      box.style.height = next > 0 ? `${next}px` : "";
    }, [value, reason]);

    return (
      <div className="flex items-end gap-1 rounded-2xl border border-input bg-background py-1.5 pl-3 pr-1.5 shadow-sm focus-within:ring-1 focus-within:ring-ring">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        {reason ? (
          <span id={`${id}-reason`} className="sr-only">
            {reason}
          </span>
        ) : null}
        <textarea
          id={id}
          ref={setNode}
          value={value}
          disabled={disabled}
          aria-describedby={reason ? `${id}-reason` : undefined}
          title={reason || undefined}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (event.defaultPrevented) return;
            if (event.key !== "Enter" || event.shiftKey) return;
            event.preventDefault();
            if (busy || disabled) return;
            onSend();
          }}
          rows={1}
          placeholder={reason || placeholder}
          className={cn(
            "max-h-28 min-h-9 w-full resize-none bg-transparent py-1.5 text-sm",
            "text-foreground placeholder:text-muted-foreground",
            "focus-visible:outline-none",
            "disabled:cursor-not-allowed",
            disabled && !reason && "disabled:opacity-50",
          )}
        />
        <Button
          type="button"
          size="icon"
          className="h-8 w-8 shrink-0 rounded-full"
          aria-label={busy ? "Stop" : "Send"}
          disabled={busy ? false : sendDisabled || disabled}
          onClick={() => (busy ? onStop?.() : onSend())}
        >
          {busy ? <Square aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
        </Button>
      </div>
    );
  },
);
