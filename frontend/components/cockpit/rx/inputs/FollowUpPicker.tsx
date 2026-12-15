"use client";

import { useRxForm, type FollowUpUnit } from "@/components/cockpit/rx/RxFormContext";
import { isFollowUpIntervalIncomplete } from "@/lib/cockpit/follow-up-format";
import {
  RX_FIELD_INPUT_CLASS,
  RX_FIELD_LABEL_CLASS,
} from "@/components/cockpit/rx/sections/field-styles";
import {
  CHART_SELECT_CHIP_GROUP_CLASS,
  chartSelectChipClass,
} from "@/components/ehr/chart/chart-chip-styles";
import { cn } from "@/lib/utils";

const UNITS: { value: FollowUpUnit; label: string }[] = [
  { value: "days", label: "days" },
  { value: "weeks", label: "weeks" },
  { value: "months", label: "months" },
  { value: "as_needed", label: "as needed" },
];

export interface FollowUpPickerProps {
  /** When true, omits the field label (Plan zone shell supplies the heading). */
  hideLabel?: boolean;
  /** When true, omits the helper hint (Plan zone owns copy). */
  hideHint?: boolean;
  disabled?: boolean;
}

export function FollowUpPicker({
  hideLabel = false,
  hideHint = false,
  disabled = false,
}: FollowUpPickerProps = {}) {
  const { state, setField } = useRxForm();
  const unit = state.fields.followUpUnit;
  const value = state.fields.followUpValue;
  const isAsNeeded = unit === "as_needed";
  const hasInterval = unit != null || value != null;
  const incomplete = isFollowUpIntervalIncomplete(value, unit);

  const clearStructured = () => {
    setField("followUpValue", null);
    setField("followUpUnit", null);
  };

  const pickUnit = (next: FollowUpUnit) => {
    setField("followUpUnit", next);
    if (next === "as_needed") setField("followUpValue", null);
  };

  return (
    <div className="space-y-1.5">
      {!hideLabel ? (
        <span className={RX_FIELD_LABEL_CLASS}>Follow-up (structured)</span>
      ) : null}
      <div className={`${hideLabel ? "" : "mt-1 "}flex flex-wrap items-center gap-2`}>
        {/* Stays in place for "as needed", so the chips do not move under the pointer. */}
        <span className={cn("text-sm text-muted-foreground", isAsNeeded && "opacity-50")}>
          in
        </span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={3650}
          step={1}
          value={isAsNeeded ? "" : (value ?? "")}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") {
              setField("followUpValue", null);
              return;
            }
            const n = Number(raw);
            if (!Number.isFinite(n) || n <= 0) {
              setField("followUpValue", null);
              return;
            }
            setField("followUpValue", Math.round(n));
          }}
          disabled={disabled || isAsNeeded}
          placeholder={isAsNeeded ? "—" : "e.g. 1"}
          // cn, not a template string: the shared class is full width and would win.
          className={cn(RX_FIELD_INPUT_CLASS, "mt-0 h-8 w-20 px-2 py-1 text-xs")}
          aria-label="Follow-up value"
        />
        <div
          className={CHART_SELECT_CHIP_GROUP_CLASS}
          role="group"
          aria-label="Follow-up unit"
        >
          {UNITS.map((u) => (
            <button
              key={u.value}
              type="button"
              disabled={disabled}
              aria-pressed={unit === u.value}
              onClick={() => pickUnit(u.value)}
              className={cn(chartSelectChipClass(unit === u.value), "min-h-8")}
            >
              {u.label}
            </button>
          ))}
        </div>
        {hasInterval && !disabled ? (
          <button
            type="button"
            className="text-xs text-muted-foreground underline-offset-2 hover:underline"
            onClick={clearStructured}
            aria-label="Clear follow-up interval"
          >
            Clear
          </button>
        ) : null}
      </div>
      {incomplete ? (
        <p
          className="text-xs text-amber-700 dark:text-amber-400"
          role="status"
          data-testid="follow-up-incomplete"
        >
          {value != null
            ? "Choose days, weeks or months. The follow-up is saved once both are set."
            : "Add a number. The follow-up is saved once both are set."}
        </p>
      ) : null}
      {!hideHint ? (
        <p className="text-xs text-muted-foreground">
          Leave blank if no follow-up needed. Use Notes below for extra instructions on the Rx.
        </p>
      ) : null}
    </div>
  );
}
