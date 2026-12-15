/** The doctor's exam cards and speciality reach the visit page with the other settings. */
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useRxFormProviderSetup } from "@/components/cockpit/rx/useRxFormProviderSetup";

const { settings } = vi.hoisted(() => ({
  settings: {
    timezone: "Asia/Kolkata",
    specialty: "Dermatology",
    exam_cards: ["skin", "ent"] as string[] | undefined,
  },
}));

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  listPrescriptionsByAppointment: vi.fn().mockResolvedValue({ data: { prescriptions: [] } }),
  getAppointmentById: vi.fn().mockResolvedValue({
    data: { appointment: { consultation_type: "in_clinic", status: "confirmed" } },
  }),
  getAppointmentDeskVitals: vi.fn().mockResolvedValue({ data: { ghost: null, note: null } }),
}));
vi.mock("@/lib/api/doctor-settings-shared", () => ({
  getDoctorSettingsShared: vi.fn(async () => ({ data: { settings: { ...settings } } })),
  peekDoctorSettingsShared: vi.fn().mockReturnValue(null),
}));

function load() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(
    () => useRxFormProviderSetup({ appointmentId: "appt-1", patientId: "pat-1", token: "token" }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
}

describe("exam cards in the visit page setup", () => {
  it("has the saved list and the speciality", async () => {
    const { result } = load();
    expect(result.current.examCardSettings).toBeNull();
    await waitFor(() =>
      expect(result.current.examCardSettings).toEqual({
        saved: ["skin", "ent"],
        specialty: "Dermatology",
      }),
    );
  });

  it("has an empty list when the server does not send one yet", async () => {
    settings.exam_cards = undefined;
    const { result } = load();
    await waitFor(() =>
      expect(result.current.examCardSettings).toEqual({ saved: [], specialty: "Dermatology" }),
    );
  });
});
