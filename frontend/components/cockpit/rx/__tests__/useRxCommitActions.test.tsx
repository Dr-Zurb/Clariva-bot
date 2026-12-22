import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, act, waitFor } from "@testing-library/react";
import {
  printSignedPdf,
  useRxCommitActions,
} from "@/components/cockpit/rx/useRxCommitActions";
import { addRxNotSent, clearRxNotSent, readRxNotSent } from "@/lib/cockpit/rx-not-sent";
import {
  isPrintAdvanceHeld,
  resetPrintAdvanceHoldForTests,
} from "@/lib/cockpit/rx-print-advance";
import {
  RxFormProvider,
  buildRxPayload,
  createEmptyComplaint,
  createEmptyRxFormFields,
  deriveHopiFromComplaints,
  rxFormFieldsFromPrescription,
  useRxForm,
  type RxFormFields,
} from "@/components/cockpit/rx/RxFormContext";
import { RxFormActionsBridgeProvider } from "@/components/cockpit/rx/RxFormActionsContext";
import { RxSafetyProvider } from "@/components/cockpit/rx/RxSafetyContext";
import { PrescriptionFormShellProvider } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import type { RxFormProviderSetup } from "@/components/cockpit/rx/useRxFormProviderSetup";
import type { PrescriptionWithRelations } from "@/types/prescription";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    sendPrescriptionToPatient: vi.fn(),
    reissuePrescription: vi.fn(),
    createPrescription: vi.fn(),
    updatePrescription: vi.fn(),
    fetchPrescriptionPdf: vi.fn().mockResolvedValue({
      blob: new Blob(["pdf"], { type: "application/pdf" }),
      filename: "prescription-9sep2026-v1.pdf",
    }),
    getDoctorSettings: vi.fn().mockResolvedValue({ data: { settings: {} } }),
    getPrescriptionPdfUrl: vi.fn(),
    listPatientAllergies: vi.fn().mockResolvedValue({
      data: {
        allergies: [
          {
            allergen: "Penicillin",
            severity: "unknown",
            reaction: null,
          },
        ],
        sectionNotes: null,
      },
    }),
  };
});

vi.mock("@/lib/api/handouts", () => ({
  fetchPrescriptionHandouts: vi.fn().mockResolvedValue([]),
  fetchPrintableHandouts: vi.fn().mockResolvedValue([]),
  fetchHandoutsPdf: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: {
          user: {
            email: "doc@test.com",
            user_metadata: { full_name: "Dr Test" },
          },
        },
      }),
    },
  }),
}));

function makeShell(
  initialFields = createEmptyRxFormFields()
): RxFormProviderSetup {
  const prescriptionIdRef = { current: "rx-1" as string | null };
  return {
    loading: false,
    initialFields,
    entryMode: "structured",
    setEntryMode: vi.fn(),
    prescription: null,
    setPrescription: vi.fn(),
    prescriptionIdRef,
    attachments: [],
    setAttachments: vi.fn(),
    setInitialFields: vi.fn(),
    generateInstanceIds: (n: number) =>
      Array.from({ length: n }, (_, i) => `m-${i}`),
    instanceIdSeqRef: { current: 0 },
    medicineInstanceIds: ["m-0"],
    setMedicineInstanceIds: vi.fn(),
    subjectiveSectionOrder: null,
    setSubjectiveSectionOrder: vi.fn(),
    subjectiveSectionCollapsed: null,
    setSubjectiveSectionCollapsed: vi.fn(),
    subjectiveSectionHidden: null,
    setSubjectiveSectionHidden: vi.fn(),
    objectiveDefaults: null,
    setObjectiveDefaults: vi.fn(),
    planDefaults: null,
    setPlanDefaults: vi.fn(),
    assessmentDefaults: null,
    setAssessmentDefaults: vi.fn(),
    providerProps: {
      key: "test",
      appointmentId: "appt-1",
      patientId: "pat-1",
      token: "token",
      entryMode: "structured",
      initialFields,
      autosaveEnabled: false,
      prescriptionIdRef,
      onPrescriptionCreated: vi.fn(),
    },
  };
}

function wrapper(shell: RxFormProviderSetup) {
  const { key, ...providerProps } = shell.providerProps;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <RxFormProvider key={key} {...providerProps}>
          <RxSafetyProvider token="token" patientId="pat-1">
            <RxFormActionsBridgeProvider>
              <PrescriptionFormShellProvider value={shell}>
                {children}
              </PrescriptionFormShellProvider>
            </RxFormActionsBridgeProvider>
          </RxSafetyProvider>
        </RxFormProvider>
      </QueryClientProvider>
    );
  };
}

/**
 * Stub the print pipeline: signed-PDF fetch, blob URL, and the iframe's
 * contentWindow. A real browser fires `load` once the PDF viewer is up and the
 * hook prints on that event; jsdom never loads a blob src, so an observer
 * fires it here rather than patching `appendChild` (nested spies recurse).
 */
function installPrintIframe(
  print: ReturnType<typeof vi.fn>,
  objectUrl = "blob:rx"
) {
  const afterPrintHandlers: Array<() => void> = [];
  const mediaListeners: Array<(event: { matches: boolean }) => void> = [];
  const media = {
    matches: false,
    addEventListener: (_event: string, cb: (event: { matches: boolean }) => void) => {
      mediaListeners.push(cb);
    },
    addListener: (cb: (event: { matches: boolean }) => void) => {
      mediaListeners.push(cb);
    },
    removeEventListener: vi.fn(),
    removeListener: vi.fn(),
  };
  const loadObserver = new MutationObserver(() => {
    printIframes().forEach((el) => {
      if (el.dataset.loadFired === "1") return;
      el.dataset.loadFired = "1";
      el.dispatchEvent(new Event("load"));
    });
  });
  loadObserver.observe(document.body, { childList: true });
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    blob: async () => new Blob(["pdf"], { type: "application/pdf" }),
  } as Response);
  const createObjectURL = vi
    .spyOn(URL, "createObjectURL")
    .mockReturnValue(objectUrl);
  const revokeObjectURL = vi
    .spyOn(URL, "revokeObjectURL")
    .mockImplementation(() => {});
  const contentWindow = vi
    .spyOn(HTMLIFrameElement.prototype, "contentWindow", "get")
    .mockReturnValue({
      focus: vi.fn(),
      print,
      matchMedia: () => media,
      addEventListener: (event: string, cb: () => void) => {
        if (event === "afterprint") afterPrintHandlers.push(cb);
      },
      removeEventListener: vi.fn(),
    } as unknown as Window);

  return {
    fetchSpy,
    createObjectURL,
    revokeObjectURL,
    fireAfterPrint: () => afterPrintHandlers.forEach((cb) => cb()),
    firePrintMedia: (matches: boolean) => {
      media.matches = matches;
      mediaListeners.forEach((cb) => cb({ matches }));
    },
    restore: () => {
      loadObserver.disconnect();
      fetchSpy.mockRestore();
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
      contentWindow.mockRestore();
    },
  };
}

function printIframes(): NodeListOf<HTMLIFrameElement> {
  return document.querySelectorAll<HTMLIFrameElement>("iframe[data-rx-print]");
}

describe("useRxCommitActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    resetPrintAdvanceHoldForTests();
  });

  afterEach(() => {
    printIframes().forEach((el) => el.remove());
    resetPrintAdvanceHoldForTests();
  });

  it("opens preview without Plan pane mounted", async () => {
    const shell = makeShell();
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "ended",
          registerActions: true,
        }),
      { wrapper: wrapper(shell) }
    );

    await act(async () => {
      result.current.openPreview();
    });

    expect(result.current.previewOpen).toBe(true);
    expect(result.current.previewVM).not.toBeNull();
    await waitFor(() => {
      expect(result.current.previewVM?.allergies).toBe("Penicillin");
    });
  });

  it("fills patient identity from the appointment, not sample values", async () => {
    const shell = makeShell();
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          patientName: "Bhavna Joshi",
          patientIdentity: {
            phone: "9876543210",
            ageYears: 34,
            sex: "female",
            guardianName: "Rajesh Joshi",
            guardianRelation: "husband",
            mrn: "P-1042",
            visitDate: "2026-08-25T10:00:00.000Z",
          },
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) }
    );

    await act(async () => {
      result.current.openPreview();
    });

    expect(result.current.previewVM).toMatchObject({
      patientName: "Bhavna Joshi",
      patientPhone: "9876543210",
      patientAge: "34 y",
      patientGender: "female",
      guardianName: "Rajesh Joshi",
      guardianRelation: "husband",
      medicalRecordNumber: "P-1042",
    });
    expect(result.current.previewVM?.visitDateLabel).toMatch(/25 Aug 2026/);
  });

  it("uses the saved derived hopi in preview, not the raw fallback field", async () => {
    const complaint = createEmptyComplaint(
      "11111111-1111-4111-8111-111111111111"
    );
    complaint.name = "Migraine";
    complaint.onset = "2 days";
    complaint.severity = "severe";
    const fields = createEmptyRxFormFields();
    fields.hopi = "raw fallback that must not print";
    fields.complaints = [complaint];

    const shell = makeShell(fields);
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) }
    );

    await act(async () => {
      result.current.openPreview();
    });

    expect(result.current.previewVM?.hopi).toBe(
      deriveHopiFromComplaints([complaint])
    );
    expect(result.current.previewVM?.hopi).not.toContain(
      "raw fallback that must not print"
    );
  });

  it("previews the same examination text that a remote visit saves and prints", async () => {
    const fields = createEmptyRxFormFields();
    fields.examFindings = [
      { systemId: "cvs", status: "normal", findings: [], notes: null },
      {
        systemId: "general",
        status: "abnormal",
        findings: [{ findingId: "pallor", attributes: {} }],
        notes: null,
      },
    ];

    const shell = makeShell(fields);
    shell.providerProps = { ...shell.providerProps, consultationType: "video" };
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) }
    );

    await act(async () => {
      result.current.openPreview();
    });

    const saved = buildRxPayload(fields, {
      consultationType: "video",
    }).examinationFindings;
    expect(saved).toContain("teleconsultation");
    expect(result.current.previewVM?.examinationFindings).toBe(saved);
  });

  it("prints the vitals section note on the preview vitals line", async () => {
    const fields = createEmptyRxFormFields();
    fields.vitalsBpReadings = [{ systolic: 120, diastolic: 80 }];
    fields.vitalsSectionNote = "234234";

    const shell = makeShell(fields);
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) }
    );

    await act(async () => {
      result.current.openPreview();
    });

    expect(result.current.previewVM?.vitals).toBe("BP 120/80 — 234234");
  });

  it("opens the system print dialog without a new tab", async () => {
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    vi.mocked(fetchPrescriptionPdf).mockResolvedValue({
      blob: new Blob(["pdf"], { type: "application/pdf" }),
      filename: "prescription-9sep2026-v1.pdf",
    });
    const print = vi.fn();
    const openSpy = vi.spyOn(window, "open");
    const printStub = installPrintIframe(print);

    const shell = makeShell();
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) }
    );

    expect(result.current.canPrint).toBe(true);
    expect(result.current.canFinish).toBe(false);

    await act(async () => {
      await result.current.printPrescription();
    });

    expect(fetchPrescriptionPdf).toHaveBeenCalledWith("token", "rx-1", {
      medicineKey: "",
    });
    expect(printStub.createObjectURL).toHaveBeenCalled();
    expect(print).toHaveBeenCalledTimes(1);
    expect(openSpy).not.toHaveBeenCalled();
    printStub.restore();
    openSpy.mockRestore();
  });

  it("does not print until the saved medicine list matches the screen", async () => {
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    const mismatch = Object.assign(
      new Error(
        "Prescription medicines were not ready to print. Nothing was printed.",
      ),
      { status: 409, code: "PrescriptionMedicinesMismatchError" },
    );
    vi.mocked(fetchPrescriptionPdf)
      .mockRejectedValueOnce(mismatch)
      .mockResolvedValueOnce({
        blob: new Blob(["pdf-with-levocetirizine"], { type: "application/pdf" }),
        filename: "prescription.pdf",
      });
    const print = vi.fn();
    const printStub = installPrintIframe(print);

    const shell = makeShell();
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) },
    );

    await act(async () => {
      await result.current.printPrescription();
    });

    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(2);
    expect(print).toHaveBeenCalledTimes(1);
    expect(result.current.commitError).toBeNull();
    printStub.restore();
  });

  it("does not open the print dialog when every attempt mismatches", async () => {
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    const mismatch = Object.assign(
      new Error(
        "Prescription medicines were not ready to print. Nothing was printed.",
      ),
      { status: 409, code: "PrescriptionMedicinesMismatchError" },
    );
    vi.mocked(fetchPrescriptionPdf).mockRejectedValue(mismatch);
    const print = vi.fn();
    const printStub = installPrintIframe(print);

    const shell = makeShell();
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) },
    );

    await act(async () => {
      await result.current.printPrescription();
    });

    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(4);
    expect(print).not.toHaveBeenCalled();
    expect(result.current.commitError).toMatch(/nothing was printed/i);
    printStub.restore();
  });

  it("downloads the signed PDF without opening a print tab", async () => {
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    vi.mocked(fetchPrescriptionPdf).mockResolvedValue({
      blob: new Blob(["pdf"], { type: "application/pdf" }),
      filename: "prescription-9sep2026-v2.pdf",
    });
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:rx");
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    const click = vi.fn();
    const append = vi.spyOn(document.body, "appendChild");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(click);

    const shell = makeShell();
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) }
    );

    await act(async () => {
      await result.current.downloadPrescription();
    });

    expect(fetchPrescriptionPdf).toHaveBeenCalledWith("token", "rx-1", {
      medicineKey: "",
    });
    expect(createObjectURL).toHaveBeenCalled();
    const downloadLink = append.mock.calls
      .map(([node]) => node)
      .find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement);
    expect(downloadLink?.download).toBe("prescription-9sep2026-v2.pdf");
    expect(click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:rx");
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
    append.mockRestore();
  });

  it("offers finish only before the visit has ended", () => {
    const shell = makeShell();
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "ended",
          onFinish: vi.fn(),
          registerActions: false,
        }),
      { wrapper: wrapper(shell) }
    );

    expect(result.current.canFinish).toBe(false);
    expect(result.current.canPrint).toBe(true);
  });

  it("offers finish on an ended visit when a same-day issued note can be revised", () => {
    const shell = makeShell();
    shell.prescription = {
      id: "rx-1",
      attested_at: "2026-09-09T04:45:00.000Z",
    } as never;
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "ended",
          onFinish: vi.fn(),
          registerActions: false,
        }),
      { wrapper: wrapper(shell) },
    );

    expect(result.current.canFinish).toBe(true);
  });

  it("advances to the next patient after send, finish, and print", async () => {
    const { getPrescriptionPdfUrl, sendPrescriptionToPatient } =
      await import("@/lib/api");
    vi.mocked(getPrescriptionPdfUrl).mockResolvedValue({
      success: true,
      data: { signedUrl: "https://storage.example/rx.pdf?sig=1" },
      meta: { timestamp: "", requestId: "" },
    });
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    const print = vi.fn();
    const openSpy = vi.spyOn(window, "open");
    const printStub = installPrintIframe(print);
    const onFinish = vi.fn(() => {
      window.history.pushState({}, "", "/dashboard/appointments/next-a");
    });
    const onArmAdvance = vi.fn();
    const fields = createEmptyRxFormFields();
    fields.provisionalDiagnosis = "Hypertension";
    fields.advice = "Rest";
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish,
          onArmAdvance,
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendFinishAndPrint();
    });
    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(onArmAdvance).toHaveBeenCalledTimes(1);
    expect(openSpy).not.toHaveBeenCalled();
    expect(isPrintAdvanceHeld()).toBe(true);
    expect(sessionStorage.getItem("pf11_cancelled_appt-1")).toBe("1");
    await act(async () => {
      printStub.firePrintMedia(true);
      printStub.firePrintMedia(false);
    });
    expect(isPrintAdvanceHeld()).toBe(false);
    expect(sessionStorage.getItem("pf11_cancelled_appt-1")).toBeNull();
    printStub.restore();
    openSpy.mockRestore();
  });

  it("keeps a reopened completed visit on the preview instead of wrapping up", async () => {
    const { sendPrescriptionToPatient } = await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });

    const onFinish = vi.fn();
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "ended",
          onFinish,
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.openPreview();
    });
    await waitFor(() => {
      expect(result.current.previewOpen).toBe(true);
    });

    await act(async () => {
      result.current.sendAndFinish();
    });
    await waitFor(() => {
      expect(sendPrescriptionToPatient).toHaveBeenCalled();
    });
    expect(onFinish).not.toHaveBeenCalled();
    expect(result.current.previewOpen).toBe(true);
    expect(isPrintAdvanceHeld()).toBe(false);
  });

  it("does not automove when revising an already-ended visit", async () => {
    const { getPrescriptionPdfUrl, sendPrescriptionToPatient } =
      await import("@/lib/api");
    vi.mocked(getPrescriptionPdfUrl).mockResolvedValue({
      success: true,
      data: { signedUrl: "https://storage.example/rx.pdf?sig=1" },
      meta: { timestamp: "", requestId: "" },
    });
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    const print = vi.fn();
    const printStub = installPrintIframe(print);
    const onFinish = vi.fn();
    const onArmAdvance = vi.fn();
    const onParkAdvanceForEdit = vi.fn();
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "ended",
          onFinish,
          onArmAdvance,
          onParkAdvanceForEdit,
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendFinishAndPrint();
    });
    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    expect(onFinish).not.toHaveBeenCalled();
    expect(onArmAdvance).not.toHaveBeenCalled();
    expect(onParkAdvanceForEdit).toHaveBeenCalledTimes(1);
    printStub.restore();
  });

  it("does not automove after send and finish without print", async () => {
    const { sendPrescriptionToPatient } = await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    sessionStorage.setItem("pf11_cancelled_appt-1", "1");

    const onFinish = vi.fn();
    const onArmAdvance = vi.fn();
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish,
          onArmAdvance,
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendAndFinish();
    });
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(onArmAdvance).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("pf11_cancelled_appt-1")).toBe("1");
    expect(isPrintAdvanceHeld()).toBe(false);
  });

  it("opens print as soon as the PDF is ready, without waiting for wrap-up", async () => {
    const { getPrescriptionPdfUrl, sendPrescriptionToPatient } =
      await import("@/lib/api");
    vi.mocked(getPrescriptionPdfUrl).mockResolvedValue({
      success: true,
      data: { signedUrl: "https://storage.example/rx.pdf?sig=1" },
      meta: { timestamp: "", requestId: "" },
    });
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    const order: string[] = [];
    const print = vi.fn(() => {
      order.push("print");
    });
    const printStub = installPrintIframe(print);
    let resolveFinish!: () => void;
    const onFinish = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          order.push("finish");
          resolveFinish = resolve;
        })
    );
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish,
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendFinishAndPrint();
    });
    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(order).toEqual(["print", "finish"]);
    resolveFinish();
    printStub.restore();
  });

  it("opens the print dialog before wrap-up hands over to the next patient", async () => {
    const { sendPrescriptionToPatient } = await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    const print = vi.fn();
    const printStub = installPrintIframe(print);
    let holdAtFinish = false;
    const onFinish = vi.fn(() => {
      holdAtFinish = isPrintAdvanceHeld();
    });
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish,
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendFinishAndPrint();
    });
    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    // Wrap-up remounts the cockpit; stay parked until the dialog closes.
    expect(holdAtFinish).toBe(true);
    expect(isPrintAdvanceHeld()).toBe(true);
    printStub.restore();
  });

  it("keeps the print PDF alive when the next patient unmounts the cockpit", async () => {
    const { fetchPrescriptionPdf, sendPrescriptionToPatient } =
      await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    let resolvePdf!: (value: { blob: Blob; filename: string }) => void;
    vi.mocked(fetchPrescriptionPdf).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePdf = resolve;
        })
    );
    let stub!: ReturnType<typeof installPrintIframe>;
    let revokesBeforePrint = -1;
    const print = vi.fn(() => {
      revokesBeforePrint = stub.revokeObjectURL.mock.calls.length;
    });
    stub = installPrintIframe(print);
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result, unmount } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish: vi.fn(),
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendFinishAndPrint();
    });
    // The doctor's next patient loads while the PDF is still rendering.
    unmount();
    await act(async () => {
      resolvePdf({
        blob: new Blob(["pdf"], { type: "application/pdf" }),
        filename: "prescription-9sep2026-v1.pdf",
      });
    });

    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    expect(revokesBeforePrint).toBe(0);
    stub.restore();
  });

  it("parks on this visit when the print PDF cannot be loaded", async () => {
    const { fetchPrescriptionPdf, sendPrescriptionToPatient } =
      await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    vi.mocked(fetchPrescriptionPdf).mockRejectedValueOnce(
      new Error("Could not load prescription PDF")
    );
    const onFinish = vi.fn();
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish,
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendFinishAndPrint();
    });

    await waitFor(() => {
      expect(result.current.commitError).toBe("Could not load prescription PDF");
    });
    // Visit still finishes, but the doctor stays here to retry the printout.
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("pf11_cancelled_appt-1")).toBe("1");
  });

  it("finishes the visit without waiting for send", async () => {
    const { sendPrescriptionToPatient } = await import("@/lib/api");
    let resolveSend!: (value: {
      success: true;
      data: { sent: boolean; channels: { email: boolean } };
      meta: { timestamp: string; requestId: string };
    }) => void;
    vi.mocked(sendPrescriptionToPatient).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSend = resolve;
        })
    );
    const onFinish = vi.fn();
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish,
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendAndFinish();
    });

    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(sendPrescriptionToPatient).toHaveBeenCalled();
    resolveSend({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
  });

  it("prints the preview PDF immediately when the draft has not changed", async () => {
    const { fetchPrescriptionPdf, sendPrescriptionToPatient } =
      await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    const print = vi.fn();
    const printStub = installPrintIframe(print);
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish: vi.fn(),
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.openPreview();
    });
    await waitFor(() => {
      expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      result.current.sendFinishAndPrint();
    });
    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1);
    printStub.restore();
  });

  it("fetches a new PDF when the draft changed after preview", async () => {
    const { fetchPrescriptionPdf, sendPrescriptionToPatient, updatePrescription } =
      await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    vi.mocked(updatePrescription).mockResolvedValue({
      success: true,
      data: { prescription: { id: "rx-1" } } as never,
      meta: { timestamp: "", requestId: "" },
    });
    const print = vi.fn();
    const printStub = installPrintIframe(print);
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () => {
        const form = useRxForm();
        const commit = useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish: vi.fn(),
          registerActions: false,
        });
        return { form, commit };
      },
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.commit.openPreview();
    });
    await waitFor(() => {
      expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      result.current.form.setField("advice", "Rest and fluids");
    });

    await act(async () => {
      result.current.commit.sendFinishAndPrint();
    });
    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(2);
    printStub.restore();
  });

  it("fetches a new PDF when a medicine is added after preview", async () => {
    const { fetchPrescriptionPdf, sendPrescriptionToPatient, updatePrescription } =
      await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    vi.mocked(updatePrescription).mockResolvedValue({
      success: true,
      data: { prescription: { id: "rx-1" } } as never,
      meta: { timestamp: "", requestId: "" },
    });
    const print = vi.fn();
    const printStub = installPrintIframe(print);
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "paracetamol syrup" };

    const { result } = renderHook(
      () => {
        const form = useRxForm();
        const commit = useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish: vi.fn(),
          registerActions: false,
        });
        return { form, commit };
      },
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.commit.openPreview();
    });
    await waitFor(() => {
      expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      const blank = createEmptyRxFormFields().medicines[0]!;
      result.current.form.setField("medicines", [
        { ...blank, medicineName: "cough syrup" },
        ...result.current.form.state.fields.medicines,
      ]);
    });

    await act(async () => {
      result.current.commit.sendFinishAndPrint();
    });
    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(2);
    printStub.restore();
  });

  it("prewarms the PDF on intent without opening the preview", async () => {
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    const printStub = installPrintIframe(vi.fn());

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell()) }
    );

    await act(async () => {
      result.current.prewarmOnIntent();
    });
    await waitFor(() => {
      expect(fetchPrescriptionPdf).toHaveBeenCalledWith("token", "rx-1", {
        medicineKey: "",
      });
    });
    expect(result.current.previewOpen).toBe(false);
    printStub.restore();
  });

  it("opens print as soon as the PDF is ready, without waiting for send", async () => {
    const { getPrescriptionPdfUrl, sendPrescriptionToPatient } =
      await import("@/lib/api");
    vi.mocked(getPrescriptionPdfUrl).mockResolvedValue({
      success: true,
      data: { signedUrl: "https://storage.example/rx.pdf?sig=1" },
      meta: { timestamp: "", requestId: "" },
    });
    let resolveSend!: (value: {
      success: true;
      data: { sent: boolean; channels: { email: boolean } };
      meta: { timestamp: string; requestId: string };
    }) => void;
    vi.mocked(sendPrescriptionToPatient).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSend = resolve;
        })
    );
    const print = vi.fn();
    const printStub = installPrintIframe(print);
    const fields = createEmptyRxFormFields();
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          onFinish: vi.fn(),
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell(fields)) }
    );

    await act(async () => {
      result.current.sendFinishAndPrint();
    });
    await waitFor(() => {
      expect(print).toHaveBeenCalledTimes(1);
    });
    expect(sendPrescriptionToPatient).toHaveBeenCalled();
    resolveSend({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });
    printStub.restore();
  });

  it("creates a draft on send when autosave never ran", async () => {
    const { createPrescription, sendPrescriptionToPatient } =
      await import("@/lib/api");
    vi.mocked(createPrescription).mockResolvedValue({
      success: true,
      data: {
        prescription: { id: "rx-created" },
      } as never,
      meta: { timestamp: "", requestId: "" },
    });
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    });

    const prescriptionIdRef = { current: null as string | null };
    const fields = createEmptyRxFormFields();
    fields.hopi = "Headache";
    const shell = makeShell(fields);
    shell.prescriptionIdRef = prescriptionIdRef;
    shell.providerProps.prescriptionIdRef = prescriptionIdRef;

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) }
    );

    await act(async () => {
      result.current.sendRx();
    });

    await waitFor(() => {
      expect(createPrescription).toHaveBeenCalled();
    });
    expect(sendPrescriptionToPatient).toHaveBeenCalledWith(
      "token",
      "rx-created"
    );
    expect(result.current.commitError).toBeNull();
  });

  it("cancels next-patient advance for print-only", async () => {
    const { getPrescriptionPdfUrl } = await import("@/lib/api");
    vi.mocked(getPrescriptionPdfUrl).mockResolvedValue({
      success: true,
      data: { signedUrl: "https://storage.example/rx.pdf?sig=1" },
      meta: { timestamp: "", requestId: "" },
    });
    const print = vi.fn();
    const printStub = installPrintIframe(print);

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(makeShell()) }
    );

    await act(async () => {
      await result.current.printPrescription();
    });
    expect(sessionStorage.getItem("pf11_cancelled_appt-1")).toBe("1");
    printStub.restore();
  });
});

describe("the print copy made ahead of time", () => {
  let printStub: ReturnType<typeof installPrintIframe>;
  let print: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    resetPrintAdvanceHoldForTests();
    const api = await import("@/lib/api");
    vi.mocked(api.fetchPrescriptionPdf).mockResolvedValue({
      blob: new Blob(["pdf"], { type: "application/pdf" }),
      filename: "prescription.pdf",
    });
    vi.mocked(api.updatePrescription).mockResolvedValue(undefined as never);
    vi.mocked(api.sendPrescriptionToPatient).mockResolvedValue({
      data: { sent: true, channels: { email: true } },
    } as never);
    print = vi.fn();
    printStub = installPrintIframe(print);
  });

  afterEach(() => {
    vi.useRealTimers();
    printStub.restore();
    printIframes().forEach((el) => el.remove());
    localStorage.clear();
    clearRxNotSent("appt-1");
  });

  function open(options: { autosave?: boolean; cockpitState?: "live" | "ended" } = {}) {
    const fields = createEmptyRxFormFields();
    fields.provisionalDiagnosis = "Hypertension";
    fields.advice = "Rest";
    fields.medicines[0] = {
      ...fields.medicines[0]!,
      medicineName: "Aspirin",
      dosage: "75 mg",
    };
    const shell = makeShell(fields);
    shell.providerProps.autosaveEnabled = options.autosave ?? false;
    return renderHook(
      () => ({
        form: useRxForm(),
        commit: useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          patientName: "Test Patient",
          token: "token",
          cockpitState: options.cockpitState ?? "live",
          onFinish: vi.fn(),
          registerActions: false,
        }),
      }),
      { wrapper: wrapper(shell) },
    );
  }

  const lastOrder = (fn: unknown) =>
    Math.max(...(fn as ReturnType<typeof vi.fn>).mock.invocationCallOrder);

  it("saves once and makes one PDF when Done is hovered, focused and clicked", async () => {
    const { fetchPrescriptionPdf, updatePrescription } = await import("@/lib/api");
    const { result } = open();
    act(() => result.current.form.setField("advice", "Rest and fluids"));
    await act(async () => {
      result.current.commit.prewarmOnIntent();
      result.current.commit.prewarmOnIntent();
      result.current.commit.openPreview();
    });
    await waitFor(() => expect(fetchPrescriptionPdf).toHaveBeenCalled());
    expect(updatePrescription).toHaveBeenCalledTimes(1);
    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1);
  });

  it("prints from the preview without another save or PDF, also the second time", async () => {
    const { fetchPrescriptionPdf, updatePrescription } = await import("@/lib/api");
    const { result } = open();
    await act(async () => {
      result.current.commit.openPreview();
    });
    await waitFor(() => expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1));
    vi.mocked(updatePrescription).mockClear();

    await act(async () => {
      await result.current.commit.printPrescription();
    });
    await act(async () => {
      await result.current.commit.printPrescription();
    });
    expect(print).toHaveBeenCalledTimes(2);
    expect(updatePrescription).not.toHaveBeenCalled();
    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1);
  });

  it("never prints the older dose when it is changed while the first save is running", async () => {
    const { fetchPrescriptionPdf, updatePrescription } = await import("@/lib/api");
    let finishFirstSave!: () => void;
    vi.mocked(updatePrescription).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishFirstSave = () => resolve(undefined as never);
        }),
    );
    const { result } = open();
    // The pointer passes over Done, and the doctor goes on typing.
    act(() => result.current.form.setField("advice", "Rest and fluids"));
    await act(async () => {
      result.current.commit.prewarmOnIntent();
    });
    act(() =>
      result.current.form.setField(
        "medicines",
        result.current.form.state.fields.medicines.map((medicine) => ({
          ...medicine,
          dosage: "150 mg",
        })),
      ),
    );
    await act(async () => finishFirstSave());
    // The new dose is stored by autosave, so nothing is unsaved any more.
    await act(async () => {
      await result.current.form.autoSave.flush({ force: true });
    });
    expect(result.current.form.isDirty).toBe(false);

    await act(async () => {
      result.current.commit.openPreview();
    });
    await act(async () => {
      result.current.commit.sendFinishAndPrint();
    });
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    const stored = vi.mocked(updatePrescription).mock.lastCall![2];
    expect(stored.medicines?.[0]?.dosage).toBe("150 mg");
    expect(lastOrder(fetchPrescriptionPdf)).toBeGreaterThan(lastOrder(updatePrescription));
  });

  it("stores what the desk filled in before it is printed or sent", async () => {
    const { updatePrescription } = await import("@/lib/api");
    const { result } = open();
    act(() => result.current.form.seedFields({ cc: "Headache" }));
    expect(result.current.form.isDirty).toBe(false);
    await act(async () => {
      result.current.commit.sendAndFinish();
    });
    expect(vi.mocked(updatePrescription).mock.lastCall![2].cc).toBe("Headache");
  });

  it("does not write an ended visit just because it is looked at", async () => {
    const { updatePrescription } = await import("@/lib/api");
    const { result } = open({ cockpitState: "ended" });
    await act(async () => {
      result.current.commit.prewarmOnIntent();
      result.current.commit.openPreview();
    });
    expect(updatePrescription).not.toHaveBeenCalled();
  });

  describe("on an ended visit", () => {
    const stored = {
      id: "rx-1",
      appointment_id: "appt-1",
      patient_id: "pat-1",
      doctor_id: "doc-1",
      type: "structured",
      provisional_diagnosis: "Hypertension",
      patient_education: "Rest",
      prescription_medicines: [],
      prescription_attachments: [],
    } as unknown as PrescriptionWithRelations;

    function openEnded(extra: Partial<RxFormFields> = {}) {
      const shell = makeShell({ ...rxFormFieldsFromPrescription(stored), ...extra });
      shell.prescription = stored;
      shell.providerProps.autosaveEnabled = false;
      return renderHook(
        () =>
          useRxCommitActions({
            appointmentId: "appt-1",
            patientId: "pat-1",
            token: "token",
            cockpitState: "ended",
            registerActions: false,
          }),
        { wrapper: wrapper(shell) },
      );
    }

    it("reprints from the ready copy and writes nothing", async () => {
      const { fetchPrescriptionPdf, updatePrescription } = await import("@/lib/api");
      const { result } = openEnded();
      await act(async () => {
        result.current.openPreview();
      });
      await waitFor(() => expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1));
      await act(async () => {
        await result.current.printPrescription();
      });
      expect(print).toHaveBeenCalledTimes(1);
      expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1);
      expect(updatePrescription).not.toHaveBeenCalled();
    });

    it("saves first when the screen shows more than the stored slip", async () => {
      const { fetchPrescriptionPdf, updatePrescription } = await import("@/lib/api");
      const { result } = openEnded({ cc: "Headache" });
      await act(async () => {
        result.current.openPreview();
      });
      expect(fetchPrescriptionPdf).not.toHaveBeenCalled();
      await act(async () => {
        await result.current.printPrescription();
      });
      expect(vi.mocked(updatePrescription).mock.lastCall![2].cc).toBe("Headache");
      expect(print).toHaveBeenCalledTimes(1);
      expect(lastOrder(fetchPrescriptionPdf)).toBeGreaterThan(lastOrder(updatePrescription));
    });
  });

  it("makes the file again when an allergy is added", async () => {
    const { fetchPrescriptionPdf, listPatientAllergies } = await import("@/lib/api");
    const { patientAllergiesQueryOptions } = await import("@/lib/query/options");
    const fields = createEmptyRxFormFields();
    const Outer = wrapper(makeShell(fields));
    const { useQueryClient } = await import("@tanstack/react-query");
    const { result } = renderHook(
      () => ({
        client: useQueryClient(),
        commit: useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      }),
      { wrapper: Outer },
    );
    await act(async () => {
      result.current.commit.openPreview();
    });
    await waitFor(() => expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(1));
    expect(listPatientAllergies).toHaveBeenCalled();
    act(() => {
      result.current.client.setQueryData(
        patientAllergiesQueryOptions("token", "pat-1").queryKey,
        { allergies: [], sectionNotes: null, noKnownAllergies: true },
      );
    });
    await act(async () => {
      await result.current.commit.printPrescription();
    });
    expect(print).toHaveBeenCalledTimes(1);
    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["1", 1],
    ["0", 0],
  ])("after a pause in typing, with Also print %s, makes %i", async (alsoPrint, made) => {
    localStorage.setItem("rx/also-print", alsoPrint);
    const { fetchPrescriptionPdf, updatePrescription } = await import("@/lib/api");
    vi.useFakeTimers();
    const { result } = open({ autosave: true });
    act(() => result.current.form.setField("advice", "Rest and fluids"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_600);
    });
    expect(updatePrescription).toHaveBeenCalledTimes(1);
    expect(fetchPrescriptionPdf).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(updatePrescription).toHaveBeenCalledTimes(1);
    expect(fetchPrescriptionPdf).toHaveBeenCalledTimes(made);
    // Nothing is loaded that could take the focus while the doctor types.
    expect(printIframes()).toHaveLength(0);
  });

  it("raises the Not sent alert when the visit was left and sending fails", async () => {
    const { sendPrescriptionToPatient } = await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockRejectedValue(new Error("offline"));
    const { result } = open();
    await act(async () => {
      result.current.commit.sendAndFinish();
    });
    await waitFor(() =>
      expect(readRxNotSent()).toEqual([
        { appointmentId: "appt-1", prescriptionId: "rx-1", patientName: "Test Patient" },
      ]),
    );
  });

  it("raises no alert for a patient without an email, or while the visit is open", async () => {
    const { sendPrescriptionToPatient } = await import("@/lib/api");
    vi.mocked(sendPrescriptionToPatient).mockResolvedValueOnce({
      data: { sent: false, reason: "no_patient_link" },
    } as never);
    const { result } = open();
    await act(async () => {
      result.current.commit.sendAndFinish();
    });
    expect(readRxNotSent()).toEqual([]);

    vi.mocked(sendPrescriptionToPatient).mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      result.current.commit.sendRx();
    });
    await waitFor(() => expect(result.current.commit.commitError).toBe("offline"));
    expect(readRxNotSent()).toEqual([]);
  });

  it("clears the alert when the visit is sent again from its own page", async () => {
    addRxNotSent({ appointmentId: "appt-1", prescriptionId: "rx-1", patientName: null });
    const { result } = open();
    await act(async () => {
      result.current.commit.sendRx();
    });
    expect(readRxNotSent()).toEqual([]);
  });
});

describe("useRxCommitActions rxl-25", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    resetPrintAdvanceHoldForTests();
  });

  it("opens the reason dialog instead of sending an issued note", async () => {
    const { sendPrescriptionToPatient, reissuePrescription } = await import(
      "@/lib/api"
    );
    const shell = makeShell();
    shell.prescription = {
      id: "rx-1",
      attested_at: "2026-09-09T04:45:00.000Z",
    } as never;

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "ended",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) },
    );

    await act(async () => {
      result.current.sendRx();
    });

    expect(result.current.revisionReasonOpen).toBe(true);
    expect(sendPrescriptionToPatient).not.toHaveBeenCalled();
    expect(reissuePrescription).not.toHaveBeenCalled();
  });

  it("reissues then sends after a reason is chosen", async () => {
    const { sendPrescriptionToPatient, reissuePrescription } = await import(
      "@/lib/api"
    );
    vi.mocked(reissuePrescription).mockResolvedValue({
      success: true,
      data: {
        prescription: {
          id: "rx-2",
          attested_at: "2026-09-10T06:40:00.000Z",
          supersedes_id: "rx-1",
          version: 2,
          prescription_attachments: [],
        },
      },
      meta: { timestamp: "", requestId: "" },
    } as never);
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    } as never);

    const fields = createEmptyRxFormFields();
    fields.provisionalDiagnosis = "Hypertension";
    fields.advice = "Rest";
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };
    const shell = makeShell(fields);
    shell.prescription = {
      id: "rx-1",
      attested_at: "2026-09-09T04:45:00.000Z",
      sent_to_patient_at: null,
    } as never;

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "ended",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) },
    );

    await act(async () => {
      result.current.sendRx();
    });
    await act(async () => {
      result.current.onRevisionReasonConfirm("treatment_change");
    });

    await waitFor(() => {
      expect(reissuePrescription).toHaveBeenCalledWith(
        "token",
        "rx-1",
        "treatment_change",
      );
    });
    await waitFor(() => {
      expect(sendPrescriptionToPatient).toHaveBeenCalledWith("token", "rx-2");
    });
    expect(shell.prescriptionIdRef.current).toBe("rx-2");
  });

  it("does not reissue a draft send", async () => {
    const { sendPrescriptionToPatient, reissuePrescription } = await import(
      "@/lib/api"
    );
    vi.mocked(sendPrescriptionToPatient).mockResolvedValue({
      success: true,
      data: { sent: true, channels: { email: true } },
      meta: { timestamp: "", requestId: "" },
    } as never);
    const fields = createEmptyRxFormFields();
    fields.provisionalDiagnosis = "Hypertension";
    fields.advice = "Rest";
    fields.medicines[0] = { ...fields.medicines[0]!, medicineName: "Aspirin" };
    const shell = makeShell(fields);
    shell.prescription = { id: "rx-1", attested_at: null } as never;

    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token: "token",
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) },
    );

    await act(async () => {
      result.current.sendRx();
    });

    expect(reissuePrescription).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(sendPrescriptionToPatient).toHaveBeenCalledWith("token", "rx-1");
    });
  });
});

describe("library guides on paper", () => {
  const guide = (handoutId: string, kind: "pdf" | "video" = "pdf", hidden = false) => ({
    handoutId,
    title: handoutId,
    kind,
    linkHost: null,
    youtubeId: null,
    replacedSince: false,
    hiddenFromPatients: hidden,
  });
  const pdfFile = {
    blob: new Blob(["pdf"], { type: "application/pdf" }),
    filename: "prescription.pdf",
  };
  let printStub: ReturnType<typeof installPrintIframe>;

  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    const handouts = await import("@/lib/api/handouts");
    vi.mocked(fetchPrescriptionPdf).mockResolvedValue(pdfFile);
    vi.mocked(handouts.fetchHandoutsPdf).mockResolvedValue(pdfFile.blob);
    vi.mocked(handouts.fetchPrescriptionHandouts).mockResolvedValue([
      guide("diet"),
      guide("film", "video"),
      guide("old", "pdf", true),
      guide("locked"),
    ]);
    vi.mocked(handouts.fetchPrintableHandouts).mockResolvedValue([
      { handoutId: "diet", title: "diet", pages: 2 },
      { handoutId: "locked", title: "locked", pages: null },
    ]);
    printStub = installPrintIframe(vi.fn());
  });

  afterEach(() => {
    printStub.restore();
    printIframes().forEach((el) => el.remove());
    localStorage.clear();
  });

  async function openWindow(token = "token") {
    const shell = makeShell();
    shell.prescription = { id: "rx-1", attested_at: null } as never;
    const { result } = renderHook(
      () =>
        useRxCommitActions({
          appointmentId: "appt-1",
          patientId: "pat-1",
          token,
          cockpitState: "live",
          registerActions: false,
        }),
      { wrapper: wrapper(shell) },
    );
    await act(async () => {
      result.current.openPreview();
    });
    await waitFor(() =>
      expect(result.current.guidesOnPaper.guides.map(({ id, pages }) => [id, pages])).toEqual([
        ["diet", 2],
        ["locked", null],
      ]),
    );
    return result;
  }

  it("prints none until asked, then the ticked ones after the prescription", async () => {
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    const result = await openWindow();
    expect(result.current.guidesOnPaper.guides.some((item) => item.picked)).toBe(false);
    expect(result.current.guidesOnPaper.onPrintApart).toBeUndefined();
    await act(async () => {
      await result.current.printPrescription();
    });
    expect(fetchPrescriptionPdf).toHaveBeenLastCalledWith("token", "rx-1", { medicineKey: "" });

    act(() => result.current.guidesOnPaper.onPick("diet", true));
    await act(async () => {
      await result.current.printPrescription();
    });
    expect(fetchPrescriptionPdf).toHaveBeenLastCalledWith("token", "rx-1", {
      medicineKey: "",
      handoutIds: ["diet"],
    });
  });

  it("remembers the tick for the next patient, but not for a file that is now locked", async () => {
    localStorage.setItem("rx/print-guides", JSON.stringify(["diet", "locked", "film", "old"]));
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    const result = await openWindow();
    await waitFor(() =>
      expect(result.current.guidesOnPaper.guides.map((item) => item.picked)).toEqual([true, false]),
    );
    await act(async () => {
      await result.current.printPrescription();
    });
    expect(fetchPrescriptionPdf).toHaveBeenLastCalledWith("token", "rx-1", {
      medicineKey: "",
      handoutIds: ["diet"],
    });
  });

  it("makes the waiting file again when a tick changes", async () => {
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    const result = await openWindow();
    await waitFor(() => expect(fetchPrescriptionPdf).toHaveBeenCalled());
    vi.mocked(fetchPrescriptionPdf).mockClear();
    act(() => result.current.guidesOnPaper.onPick("diet", true));
    await waitFor(() =>
      expect(fetchPrescriptionPdf).toHaveBeenCalledWith("token", "rx-1", {
        medicineKey: "",
        handoutIds: ["diet"],
      }),
    );
  });

  it("leaves the guides out of a download", async () => {
    localStorage.setItem("rx/print-guides", JSON.stringify(["diet"]));
    const { fetchPrescriptionPdf } = await import("@/lib/api");
    const result = await openWindow();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    await act(async () => {
      await result.current.downloadPrescription();
    });
    expect(fetchPrescriptionPdf).toHaveBeenLastCalledWith("token", "rx-1", { medicineKey: "" });
  });

  it("keeps guides off the clinic's own pad, and prints them apart", async () => {
    localStorage.setItem("rx/print-guides", JSON.stringify(["diet"]));
    const { fetchPrescriptionPdf, getDoctorSettings } = await import("@/lib/api");
    const { fetchHandoutsPdf } = await import("@/lib/api/handouts");
    vi.mocked(getDoctorSettings).mockResolvedValueOnce({
      data: { settings: { letterhead_preset: "preprinted" } },
    } as never);
    const result = await openWindow("pad-token");
    await act(async () => {
      await result.current.printPrescription();
    });
    expect(fetchPrescriptionPdf).toHaveBeenLastCalledWith("pad-token", "rx-1", {
      medicineKey: "",
    });
    await act(async () => {
      result.current.guidesOnPaper.onPrintApart!();
    });
    await waitFor(() =>
      expect(fetchHandoutsPdf).toHaveBeenCalledWith("pad-token", "rx-1", ["diet"]),
    );
    // Printing goes on for a moment, and must not reach into the next test.
    await waitFor(() => expect(result.current.printBusy).toBe(false));
  });
});

describe("printSignedPdf", () => {
  it("keeps the print iframe after afterprint (Chrome fires that when the dialog opens)", async () => {
    const print = vi.fn();
    const printStub = installPrintIframe(print, "blob:rx-keep");

    await printSignedPdf("https://storage.example/rx.pdf");

    expect(print).toHaveBeenCalledTimes(1);
    printStub.fireAfterPrint();
    expect(printStub.revokeObjectURL).not.toHaveBeenCalled();
    expect(
      document.querySelector('iframe[title="Print prescription"]')
    ).toBeTruthy();

    printStub.restore();
    document.querySelector('iframe[title="Print prescription"]')?.remove();
  });

  it("rejects when the signed URL cannot be fetched", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      blob: async () => new Blob([]),
    } as Response);

    await expect(
      printSignedPdf("https://storage.example/missing.pdf")
    ).rejects.toThrow("Could not load prescription PDF");
    fetchSpy.mockRestore();
  });
});
