/**
 * Opening an in-clinic visit checks the patient in. Rescheduling or cancelling
 * must not: the patient is not at the clinic.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import PatientProfilePage from "@/components/patient-profile/PatientProfilePage";
import type { Appointment } from "@/types/appointment";

const mocks = vi.hoisted(() => ({
  checkIn: vi.fn(),
  params: "",
  reschedule: null as null | {
    open: boolean;
    onMoved: (visit: {
      id: string;
      appointment_date: string;
      opd_token_number: number | null;
    }) => void;
  },
  cancelOpen: false,
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mocks.params),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/appointments/appt-1",
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  postAppointmentCheckIn: mocks.checkIn,
}));
vi.mock("@/hooks/useSessionAccessToken", () => ({
  useSessionAccessToken: (token: string) => ({ token }),
}));
vi.mock("@/components/cockpit/rx/useRxFormProviderSetup", () => ({
  useRxFormProviderSetup: () => ({ loading: false, providerProps: { key: "k" } }),
}));
vi.mock("@/lib/cockpit/useVisitWritingMode", () => ({
  useVisitWritingMode: () => ({ mode: "soap", setMode: vi.fn() }),
}));

const passThrough = vi.hoisted(
  () =>
    ({ children }: { children?: React.ReactNode }) =>
      children ?? null,
);
vi.mock("@/components/cockpit/rx/RxFormContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/cockpit/rx/RxFormContext")>()),
  RxFormProvider: passThrough,
  useRxForm: () => ({
    autoSave: { flush: () => Promise.resolve(), isPending: false, state: "idle" },
    isDirty: false,
    state: { fields: {}, isDirty: false },
  }),
}));
vi.mock("@/hooks/useLastVisitSummary", () => ({
  LastVisitSummaryProvider: passThrough,
}));
vi.mock("@/components/cockpit/rx/RxSafetyContext", () => ({
  RxSafetyProvider: passThrough,
}));
vi.mock("@/components/patient-profile/SideSheetHost", () => ({
  default: passThrough,
}));
vi.mock("@/components/patient-profile/PatientProfileHeader", () => ({
  default: () => null,
}));
vi.mock("@/components/patient-profile/CockpitContextRow", () => ({
  CockpitContextRow: () => null,
  CockpitContextSurface: passThrough,
}));
vi.mock("@/components/patient-profile/v3/CockpitV3Shell", () => ({
  default: () => <div>visit page</div>,
}));
vi.mock("@/components/patient-profile/CommandBar", () => ({ default: () => null }));
vi.mock("@/components/patient-profile/KeyboardHelpHost", () => ({
  default: () => null,
}));
vi.mock("@/components/cockpit/rx/command-bar/RxCommandBar", () => ({
  RxCommandBar: () => null,
}));
vi.mock("@/components/cockpit/rx/inputs/useLastVisitVitals", () => ({
  DeskVitalsSectionNoteSeed: () => null,
}));
vi.mock("@/components/patient-profile/CockpitLeaveGuard", () => ({
  CockpitLeaveGuard: () => null,
}));
vi.mock("@/components/patient-profile/CancelVisitDialog", () => ({
  CancelVisitDialog: ({ open }: { open: boolean }) => {
    mocks.cancelOpen = open;
    return null;
  },
}));
vi.mock("@/components/patient-profile/RescheduleVisitDialog", () => ({
  RescheduleVisitDialog: (props: NonNullable<typeof mocks.reschedule>) => {
    mocks.reschedule = props;
    return null;
  },
}));

const DAY_MS = 86_400_000;

function visit(overrides: Partial<Appointment> = {}): Appointment {
  const now = new Date().toISOString();
  return {
    id: "appt-1",
    doctor_id: "doc-1",
    patient_id: null,
    patient_name: "Test Patient",
    patient_phone: null,
    patient_age: null,
    patient_sex: null,
    appointment_date: now,
    status: "confirmed",
    consultation_type: "in_clinic",
    patient_checked_in_at: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

async function open(appointment: Appointment, params = "from=opd-today") {
  mocks.params = params;
  window.history.replaceState(null, "", `/dashboard/appointments/appt-1?${params}`);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PatientProfilePage appointment={appointment} token="token" />
    </QueryClientProvider>,
  );
  await screen.findByText("visit page");
}

describe("PatientProfilePage — reschedule and cancel", () => {
  beforeEach(() => {
    mocks.checkIn.mockReset();
    mocks.checkIn.mockReturnValue(new Promise(() => undefined));
    mocks.reschedule = null;
    mocks.cancelOpen = false;
  });

  it("checks the patient in when today's in-clinic visit is simply opened", async () => {
    await open(visit());
    expect(mocks.checkIn).toHaveBeenCalledTimes(1);
    expect(mocks.reschedule?.open).toBe(false);
  });

  it("opens Reschedule from the OPD list without checking the patient in", async () => {
    await open(visit(), "from=opd-today&do=reschedule");
    await waitFor(() => expect(mocks.reschedule?.open).toBe(true));
    expect(mocks.checkIn).not.toHaveBeenCalled();
    expect(window.location.search).toBe("?from=opd-today");
  });

  it("opens Cancel from the OPD list without checking the patient in", async () => {
    await open(visit(), "from=opd-today&do=cancel");
    await waitFor(() => expect(mocks.cancelOpen).toBe(true));
    expect(mocks.checkIn).not.toHaveBeenCalled();
  });

  it("does not check the patient in after a future visit is moved to today", async () => {
    await open(
      visit({ appointment_date: new Date(Date.now() + 2 * DAY_MS).toISOString() }),
    );
    expect(mocks.checkIn).not.toHaveBeenCalled();
    act(() =>
      mocks.reschedule?.onMoved({
        id: "appt-1",
        appointment_date: new Date().toISOString(),
        opd_token_number: null,
      }),
    );
    await screen.findByText("visit page");
    expect(mocks.checkIn).not.toHaveBeenCalled();
  });

  it("does not open Cancel once the patient has arrived", async () => {
    await open(
      visit({ patient_checked_in_at: new Date().toISOString() }),
      "from=opd-today&do=cancel",
    );
    expect(mocks.cancelOpen).toBe(false);
  });
});
