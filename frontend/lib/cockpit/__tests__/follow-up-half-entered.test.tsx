/**
 * prescribe-pad pad-15: a follow-up number typed before its unit (or a unit
 * with no number) used to make every autosave of the visit fail, because the
 * server refuses an unpaired value or unit. The half-entered interval is now
 * left out of the save, and the picker says why.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  followUpIntervalForSave,
  isFollowUpIntervalIncomplete,
} from "@/lib/cockpit/follow-up-format";
import {
  RxFormProvider,
  buildRxPayload,
  createEmptyRxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { FollowUpPicker } from "@/components/cockpit/rx/inputs/FollowUpPicker";

describe("a half-entered follow-up", () => {
  it("is incomplete only when one part is missing", () => {
    expect(isFollowUpIntervalIncomplete(3, null)).toBe(true);
    expect(isFollowUpIntervalIncomplete(null, "weeks")).toBe(true);
    expect(isFollowUpIntervalIncomplete(3, "days")).toBe(false);
    expect(isFollowUpIntervalIncomplete(null, null)).toBe(false);
    expect(isFollowUpIntervalIncomplete(null, "as_needed")).toBe(false);
  });

  it("is left out of the save, so the server keeps what it has", () => {
    expect(followUpIntervalForSave(3, null)).toEqual({});
    expect(followUpIntervalForSave(null, "days")).toEqual({});
    expect(followUpIntervalForSave(3, "days")).toEqual({ followUpValue: 3, followUpUnit: "days" });
    expect(followUpIntervalForSave(null, null)).toEqual({ followUpValue: null, followUpUnit: null });
    expect(followUpIntervalForSave(null, "as_needed")).toEqual({
      followUpValue: null,
      followUpUnit: "as_needed",
    });
  });

  it("does not stop the rest of the visit from saving", () => {
    const fields = { ...createEmptyRxFormFields(), advice: "Dummy advice", followUpValue: 3 };
    const payload = buildRxPayload(fields);
    expect(payload.advice).toBe("Dummy advice");
    expect(payload).not.toHaveProperty("followUpValue");
    expect(payload).not.toHaveProperty("followUpUnit");
    const complete = buildRxPayload({ ...fields, followUpUnit: "days" });
    expect(complete.followUpValue).toBe(3);
    expect(complete.followUpUnit).toBe("days");
  });

  const renderPicker = (
    initial: Partial<ReturnType<typeof createEmptyRxFormFields>> = {},
    disabled = false,
  ) =>
    render(
      <RxFormProvider
        appointmentId="appt-dummy-1"
        patientId="pat-dummy-1"
        token="test-token"
        entryMode="structured"
        initialFields={{ ...createEmptyRxFormFields(), ...initial }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <FollowUpPicker disabled={disabled} />
      </RxFormProvider>,
    );
  const unitChip = (name: string) =>
    within(screen.getByRole("group", { name: "Follow-up unit" })).getByRole("button", { name });

  it("the picker asks for the missing unit", () => {
    renderPicker({ followUpValue: 3 });
    expect(screen.getByTestId("follow-up-incomplete")).toHaveTextContent(
      "Choose days, weeks or months.",
    );
  });

  it("one tap on a unit chip completes the interval", () => {
    renderPicker({ followUpValue: 3 });
    fireEvent.click(unitChip("weeks"));
    expect(unitChip("weeks")).toHaveAttribute("aria-pressed", "true");
    expect(unitChip("days")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByLabelText("Follow-up value")).toHaveValue(3);
    expect(screen.queryByTestId("follow-up-incomplete")).not.toBeInTheDocument();
  });

  it("the as needed chip drops the number, and a unit chip brings the box back", () => {
    renderPicker({ followUpValue: 3, followUpUnit: "days" });
    fireEvent.click(unitChip("as needed"));
    expect(unitChip("as needed")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Follow-up value")).toHaveValue(null);
    expect(screen.getByLabelText("Follow-up value")).toBeDisabled();
    fireEvent.click(unitChip("months"));
    expect(screen.getByLabelText("Follow-up value")).toBeEnabled();
    expect(screen.getByTestId("follow-up-incomplete")).toHaveTextContent("Add a number.");
  });

  it("cannot be changed on a read-only visit", () => {
    renderPicker({ followUpValue: 3, followUpUnit: "days" }, true);
    expect(unitChip("weeks")).toBeDisabled();
    expect(screen.getByLabelText("Follow-up value")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Clear follow-up interval" })).not.toBeInTheDocument();
  });
});
