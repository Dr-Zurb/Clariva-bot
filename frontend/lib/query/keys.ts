/**
 * TanStack Query key conventions (np-04).
 *
 * Shape: [domain, ...segments] where segments are resource IDs or serialisable
 * filter objects — never PHI (no patient names, free-text search, or chart notes).
 *
 * Examples:
 *   queryKeys.patients.list({ page: 1, status: "active" })
 *   queryKeys.patient("uuid").vitals()
 *   queryKeys.dashboard.events({ unreadOnly: true, limit: 100 })
 *
 * Invalidation convention (np-05):
 *   - After a mutation, invalidate affected read keys:
 *       queryClient.invalidateQueries({ queryKey: queryKeys.patient(id).all })
 *   - When a list row changes, invalidate both detail and list:
 *       queryClient.invalidateQueries({ queryKey: queryKeys.patients.all })
 *   - Never cache mutation responses — use useMutation without seeding query
 *     cache from write payloads; always invalidate reads instead.
 */

export const queryKeys = {
  dashboard: {
    all: ["dashboard"] as const,
    events: (filters: {
      unreadOnly?: boolean;
      limit?: number;
      cursor?: string;
    }) => [...queryKeys.dashboard.all, "events", filters] as const,
    counts: () => [...queryKeys.dashboard.all, "counts"] as const,
    /**
     * Undated key is the invalidation prefix. A date scopes the cached day
     * so a poll does not share a bucket with another clinic day.
     */
    appointments: (date?: string) =>
      date
        ? ([...queryKeys.dashboard.all, "appointments", date] as const)
        : ([...queryKeys.dashboard.all, "appointments"] as const),
    pendingReviews: () =>
      [...queryKeys.dashboard.all, "pending-reviews"] as const,
    /** insights-v1 · practice-health overview keyed by ISO date range. */
    practiceHealth: (range: { from: string; to: string }) =>
      [...queryKeys.dashboard.all, "practice-health", range] as const,
    /** insights-v1 · booking funnel + review SLA keyed by ISO date range. */
    bookingFunnel: (range: { from: string; to: string }) =>
      [...queryKeys.dashboard.all, "booking-funnel", range] as const,
    /** insights-v1 · clinical mix keyed by ISO date range (+ limit). */
    clinicalMix: (range: { from: string; to: string; limit?: number }) =>
      [...queryKeys.dashboard.all, "clinical-mix", range] as const,
    /** insights-v1 · telehealth quality keyed by ISO date range. */
    telehealthQuality: (range: { from: string; to: string }) =>
      [...queryKeys.dashboard.all, "telehealth-quality", range] as const,
    /** doctor-onboarding-v1 · go-live checklist booleans. */
    onboardingStatus: () =>
      [...queryKeys.dashboard.all, "onboarding-status"] as const,
    /** doctor-verification-v1 · verification status (unverified/pending/...). */
    verificationStatus: () =>
      [...queryKeys.dashboard.all, "verification-status"] as const,
    recordingAttestation: () =>
      [...queryKeys.dashboard.all, "recording-attestation"] as const,
    /** The doctor's plan, and whether Social is open. */
    plan: () => [...queryKeys.dashboard.all, "plan"] as const,
    /** AxoAid questions left on the free start. A number, never what was asked. */
    axoAidQuestions: () => [...queryKeys.dashboard.all, "axoaid-questions"] as const,
  },
  /** admin-console-v1 · verification review (no PHI in keys — status filter only). */
  admin: {
    all: ["admin"] as const,
    verifications: (status: string) =>
      [...queryKeys.admin.all, "verifications", status] as const,
    verificationDetail: (doctorId: string) =>
      [...queryKeys.admin.all, "verification", doctorId] as const,
    doctors: (status: string) =>
      [...queryKeys.admin.all, "doctors", status] as const,
    clinicStaff: () => [...queryKeys.admin.all, "clinic-staff"] as const,
    support: (view?: "open" | "done") =>
      view
        ? ([...queryKeys.admin.all, "support", view] as const)
        : ([...queryKeys.admin.all, "support"] as const),
  },
  patients: {
    all: ["patients"] as const,
    list: (filters: Record<string, unknown>) =>
      [...queryKeys.patients.all, "list", filters] as const,
  },
  patient: (patientId: string) => ({
    all: ["patient", patientId] as const,
    overview: () => [...queryKeys.patient(patientId).all, "overview"] as const,
    vitals: () => [...queryKeys.patient(patientId).all, "vitals"] as const,
    conditions: () =>
      [...queryKeys.patient(patientId).all, "conditions"] as const,
    medicalBackground: () =>
      [...queryKeys.patient(patientId).all, "medical-background"] as const,
    allergies: () =>
      [...queryKeys.patient(patientId).all, "allergies"] as const,
    prescriptions: () =>
      [...queryKeys.patient(patientId).all, "prescriptions", "recent"] as const,
    vitalsTrends: () =>
      [...queryKeys.patient(patientId).all, "vitals-trends"] as const,
    growthDemographics: () =>
      [...queryKeys.patient(patientId).all, "growth-demographics"] as const,
  }),
  consult: (appointmentId: string) => ({
    all: ["consult", appointmentId] as const,
    lastVisitSummary: () =>
      [...queryKeys.consult(appointmentId).all, "last-visit-summary"] as const,
    deskVitals: () =>
      [...queryKeys.consult(appointmentId).all, "desk-vitals"] as const,
    deskDocuments: () =>
      [...queryKeys.consult(appointmentId).all, "desk-documents"] as const,
    labOrders: () =>
      [...queryKeys.consult(appointmentId).all, "lab-orders"] as const,
    historySubmission: () =>
      [...queryKeys.consult(appointmentId).all, "history-submission"] as const,
    messages: () =>
      [...queryKeys.consult(appointmentId).all, "messages"] as const,
  }),
  handouts: {
    library: () => ["handouts", "library"] as const,
    given: (prescriptionId: string) => ["handouts", "given", prescriptionId] as const,
    printable: (prescriptionId: string, handoutIds: readonly string[]) =>
      ["handouts", "printable", prescriptionId, ...handoutIds] as const,
  },
  clinicStaff: {
    all: ["clinic-staff"] as const,
    mine: () => [...queryKeys.clinicStaff.all, "mine"] as const,
  },
  opd: {
    all: ["opd"] as const,
    queueSession: (dateIso: string) =>
      [...queryKeys.opd.all, "queue-session", dateIso] as const,
    session: (dateIso: string) =>
      [...queryKeys.opd.all, "session", dateIso] as const,
    doctorSettings: () => [...queryKeys.opd.all, "doctor-settings"] as const,
  },
  /** Front-desk portal — keys are date / context only, never patient names. */
  desk: {
    all: ["desk"] as const,
    context: () => [...queryKeys.desk.all, "context"] as const,
    today: (dateIso: string) =>
      [...queryKeys.desk.all, "today", dateIso] as const,
    hisab: (dateIso: string) =>
      [...queryKeys.desk.all, "hisab", dateIso] as const,
    labPending: () => [...queryKeys.desk.all, "lab-pending"] as const,
  },
} as const;
