/**
 * prescribe-pad pad-15: a follow-up number typed before its unit (or a unit
 * with no number) used to make every autosave of the visit fail, because the
 * server refuses an unpaired value or unit. The half-entered interval is now
 * left out of the save, and the picker says why.
 */
import { render, screen } from "@testing-library/react";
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

  it("the picker asks for the missing unit", () => {
    render(
      <RxFormProvider
        appointmentId="appt-dummy-1"
        patientId="pat-dummy-1"
        token="test-token"
        entryMode="structured"
        initialFields={{ ...createEmptyRxFormFields(), followUpValue: 3 }}
        autosaveEnabled={false}
        prescriptionIdRef={{ current: "rx-1" }}
        onPrescriptionCreated={() => {}}
      >
        <FollowUpPicker />
      </RxFormProvider>,
    );
    expect(screen.getByTestId("follow-up-incomplete")).toHaveTextContent(
      "Choose days, weeks or months.",
    );
  });
});
