/**
 * A new visit has no prescription until something is saved. Autosave, a handout and
 * a file can all be the first, also at the same moment. They must share one draft.
 */

import { act, render } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrescriptionFormShellProvider } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import {
  createEmptyRxFormFields,
  RxFormProvider,
  useRxForm,
  type RxFormContextValue,
} from "@/components/cockpit/rx/RxFormContext";
import { useEnsurePrescription } from "@/components/cockpit/rx/useEnsurePrescription";
import type { RxFormProviderSetup } from "@/components/cockpit/rx/useRxFormProviderSetup";

const api = vi.hoisted(() => ({ createPrescription: vi.fn(), updatePrescription: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...api,
}));

const fields = createEmptyRxFormFields();
let form: RxFormContextValue;
let ensurePrescription: () => Promise<string>;
let idRef: { current: string | null };
let creating: Array<{ finish: (id: string) => void; fail: () => void }>;

function Inside() {
  form = useRxForm();
  ensurePrescription = useEnsurePrescription();
  return null;
}

/** The form and the shell share one id, as they do in a visit. */
function Visit() {
  const [prescription, setPrescription] = useState<{ id: string } | null>(null);
  const shell = {
    prescription,
    setPrescription,
    prescriptionIdRef: idRef,
    entryMode: "structured",
  } as unknown as RxFormProviderSetup;
  return (
    <RxFormProvider
      appointmentId="appt-1"
      patientId="pat-1"
      token="t"
      entryMode="structured"
      initialFields={fields}
      autosaveEnabled
      prescriptionIdRef={idRef}
      onPrescriptionCreated={setPrescription}
    >
      <PrescriptionFormShellProvider value={shell}>
        <Inside />
      </PrescriptionFormShellProvider>
    </RxFormProvider>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  idRef = { current: null };
  creating = [];
  api.createPrescription.mockImplementation(
    () =>
      new Promise((done, failed) => {
        creating.push({
          finish: (id) => done({ data: { prescription: { id } } }),
          fail: () => failed(new Error("No connection")),
        });
      }),
  );
  api.updatePrescription.mockImplementation(async (_token: string, id: string) => ({
    data: { prescription: { id } },
  }));
  render(<Visit />);
  act(() => form.setField("advice", "Rest for two days"));
});

const settle = () => act(async () => undefined);
const startSave = () => {
  let saved!: Promise<unknown>;
  act(() => {
    saved = form.autoSave.flush({ force: true }).then(
      () => "saved",
      () => "failed",
    );
  });
  return saved;
};
/** Answers every draft request, each with its own id, as the server would. */
const finishAll = () =>
  act(async () => creating.forEach(({ finish }, index) => finish(`rx-${index + 1}`)));

describe("one draft for one visit", () => {
  it("gives a handout to the draft that autosave is making", async () => {
    const saved = startSave();
    const id = ensurePrescription();
    await finishAll();
    expect(api.createPrescription).toHaveBeenCalledTimes(1);
    expect(await id).toBe("rx-1");
    expect(await saved).toBe("saved");
    expect(idRef.current).toBe("rx-1");
  });

  it("saves what was typed on the draft that a handout is making", async () => {
    const id = ensurePrescription();
    const saved = startSave();
    await finishAll();
    expect(await id).toBe("rx-1");
    expect(await saved).toBe("saved");
    expect(api.createPrescription).toHaveBeenCalledTimes(1);
    expect(api.updatePrescription).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(api.updatePrescription.mock.calls[0])).toContain("Rest for two days");
    expect(api.updatePrescription.mock.calls[0]![1]).toBe("rx-1");
    expect(idRef.current).toBe("rx-1");
  });

  it("still saves what was typed when the handout could not make the draft", async () => {
    const id = ensurePrescription().catch((error: Error) => error.message);
    const saved = startSave();
    await act(async () => creating[0]!.fail());
    expect(await id).toBe("No connection");
    await settle();
    expect(creating).toHaveLength(2);
    await act(async () => creating[1]!.finish("rx-2"));
    expect(await saved).toBe("saved");
    expect(JSON.stringify(api.createPrescription.mock.calls[1])).toContain("Rest for two days");
    expect(idRef.current).toBe("rx-2");
  });

  it("starts again after a failure, and uses the draft once it is there", async () => {
    const first = ensurePrescription().catch(() => "failed");
    await act(async () => creating[0]!.fail());
    expect(await first).toBe("failed");
    const second = ensurePrescription();
    await act(async () => creating[1]!.finish("rx-2"));
    expect(await second).toBe("rx-2");
    expect(await ensurePrescription()).toBe("rx-2");
    expect(api.createPrescription).toHaveBeenCalledTimes(2);
  });
});
