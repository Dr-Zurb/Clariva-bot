"use client";

import { Checkbox } from "@/components/ui/checkbox";

export const TICK_NEEDED =
  "Please tick the box to agree to the Terms of Service and the Privacy Policy.";

const linkClass =
  "font-medium text-primary underline underline-offset-4 hover:no-underline";

/**
 * The "I agree" tick for a doctor. Never ticked in advance. The links open in
 * a new tab, so nothing typed on the form is lost.
 */
export function AgreementTick({
  id,
  checked,
  onChange,
  disabled,
  "aria-describedby": describedBy,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-describedby"?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        disabled={disabled}
        aria-required
        aria-describedby={describedBy}
        className="mt-0.5"
      />
      <label htmlFor={id} className="text-sm leading-5 text-foreground">
        I agree to the{" "}
        <a href="/terms" target="_blank" rel="noopener" className={linkClass}>
          Terms of Service
        </a>{" "}
        and the{" "}
        <a href="/privacy" target="_blank" rel="noopener" className={linkClass}>
          Privacy Policy
        </a>
        , and I may accept them for this clinic.
      </label>
    </div>
  );
}
