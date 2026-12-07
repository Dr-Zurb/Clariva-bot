import {
  getAppointmentMessages,
  getAppointments,
  getDashboardCounts,
  getDoctorOpdQueueSession,
  getDoctorSettings,
  getBookingFunnelOverview,
  getClinicalMixOverview,
  getPracticeHealthOverview,
  getTelehealthQualityOverview,
  getPrescriptionsForPatient,
  getPatientMedicalBackground,
  listPatientAllergies,
  listPatientConditions,
} from "@/lib/api";
import type {
  AllergiesListData,
  ConditionWithMedications,
  MedicalBackgroundGrouped,
} from "@/types/patient-chart";
import { getPatientOverview } from "@/lib/api/patients";
import { listVitalsHistory } from "@/lib/api/patient-chart";
import { queryKeys } from "@/lib/query/keys";
import { POLL_INTERVAL, pollingOptions } from "@/lib/query/polling";
import { STALE } from "@/lib/query/stale";

const VITALS_FETCH_LIMIT = 500;

/** Patient-message statuses for one visit (wam-15). Status only, no text. */
export function appointmentMessagesQueryOptions(token: string, appointmentId: string) {
  return {
    queryKey: queryKeys.consult(appointmentId).messages(),
    queryFn: () => getAppointmentMessages(appointmentId, token),
    staleTime: STALE.COUNTS,
  } as const;
}

export function patientOverviewQueryOptions(token: string, patientId: string) {
  return {
    queryKey: queryKeys.patient(patientId).overview(),
    queryFn: () => getPatientOverview(token, patientId),
    staleTime: STALE.CLINICAL,
  } as const;
}

export function patientVitalsQueryOptions(token: string, patientId: string) {
  return {
    queryKey: queryKeys.patient(patientId).vitals(),
    queryFn: () => listVitalsHistory(token, patientId, VITALS_FETCH_LIMIT),
    staleTime: STALE.CLINICAL,
  } as const;
}

export function patientConditionsQueryOptions(token: string, patientId: string) {
  return {
    queryKey: queryKeys.patient(patientId).conditions(),
    queryFn: async () => {
      const res = await listPatientConditions(token, patientId);
      return res.data.conditions ?? [];
    },
    staleTime: STALE.CLINICAL,
  } as const;
}

/** Normalized allergies list payload for the shared patient allergies query. */
export type PatientAllergiesQueryData = {
  allergies: NonNullable<AllergiesListData["allergies"]>;
  sectionNotes: string | null;
  /** Doctor asserted nil-known. False means never asserted (migration 222). */
  noKnownAllergies: boolean;
};

function normalizeMedicalBackgroundCondition(
  row: ConditionWithMedications,
): ConditionWithMedications {
  return {
    ...row,
    status: row.status ?? "active",
    diagnosed_ago_value: row.diagnosed_ago_value ?? null,
    diagnosed_ago_unit: row.diagnosed_ago_unit ?? null,
    resolved_ago_value: row.resolved_ago_value ?? null,
    resolved_ago_unit: row.resolved_ago_unit ?? null,
    on_treatment: row.on_treatment ?? null,
    acuity: row.acuity ?? null,
    code: row.code ?? null,
    code_title: row.code_title ?? null,
  };
}

/** Grouped PMH (conditions + chart meds). Same key as Subjective PMH. */
export function patientMedicalBackgroundQueryOptions(
  token: string,
  patientId: string,
) {
  return {
    queryKey: queryKeys.patient(patientId).medicalBackground(),
    queryFn: async (): Promise<MedicalBackgroundGrouped> => {
      const res = await getPatientMedicalBackground(token, patientId);
      const data = res.data.medicalBackground;
      return {
        ...data,
        conditions: data.conditions.map((c) =>
          normalizeMedicalBackgroundCondition(c),
        ),
        notes: data.notes ?? null,
      };
    },
    staleTime: STALE.CLINICAL,
  } as const;
}

export function patientAllergiesQueryOptions(token: string, patientId: string) {
  return {
    queryKey: queryKeys.patient(patientId).allergies(),
    queryFn: async (): Promise<PatientAllergiesQueryData> => {
      const res = await listPatientAllergies(token, patientId);
      return {
        allergies: res.data.allergies ?? [],
        sectionNotes: res.data.sectionNotes ?? null,
        noKnownAllergies: res.data.noKnownAllergies === true,
      };
    },
    staleTime: STALE.CLINICAL,
  } as const;
}

export function patientPrescriptionsQueryOptions(token: string, patientId: string) {
  return {
    queryKey: queryKeys.patient(patientId).prescriptions(),
    queryFn: async () => {
      const res = await getPrescriptionsForPatient(token, patientId);
      return (res.data.prescriptions ?? []).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    },
    staleTime: STALE.CLINICAL,
  } as const;
}

/** One clinic day. Callers that only render today must not pull the full history. */
export function appointmentsQueryOptions(token: string, date: string) {
  return {
    queryKey: queryKeys.dashboard.appointments(date),
    queryFn: () => getAppointments(token, date),
    staleTime: STALE.COUNTS,
    ...pollingOptions(POLL_INTERVAL.COCKPIT),
  } as const;
}

export function dashboardCountsQueryOptions(token: string) {
  return {
    queryKey: queryKeys.dashboard.counts(),
    queryFn: async () => {
      const res = await getDashboardCounts(token);
      return res.data;
    },
    staleTime: STALE.COUNTS,
    ...pollingOptions(POLL_INTERVAL.COUNTS),
  } as const;
}

export function opdQueueSessionQueryOptions(token: string, dateIso: string) {
  return {
    queryKey: queryKeys.opd.queueSession(dateIso),
    queryFn: () => getDoctorOpdQueueSession(token, dateIso),
    staleTime: STALE.LIVE,
    ...pollingOptions(POLL_INTERVAL.COUNTS),
  } as const;
}

export function doctorSettingsQueryOptions(token: string) {
  return {
    queryKey: queryKeys.opd.doctorSettings(),
    queryFn: () => getDoctorSettings(token),
    staleTime: STALE.STATIC,
  } as const;
}

/**
 * insights-v1 · Tier-1 practice-health overview for a selected date range.
 * Range is part of the query key so flipping 7 / 30 / 90 refetches cleanly.
 */
export function practiceHealthQueryOptions(
  token: string,
  range: { from: string; to: string },
) {
  return {
    queryKey: queryKeys.dashboard.practiceHealth(range),
    queryFn: async () => {
      const res = await getPracticeHealthOverview(token, range);
      return res.data;
    },
    staleTime: STALE.COUNTS,
  } as const;
}

/**
 * insights-v1 · Tier-2 booking funnel + review SLA for a selected date range.
 */
export function bookingFunnelQueryOptions(
  token: string,
  range: { from: string; to: string },
) {
  return {
    queryKey: queryKeys.dashboard.bookingFunnel(range),
    queryFn: async () => {
      const res = await getBookingFunnelOverview(token, range);
      return res.data;
    },
    staleTime: STALE.COUNTS,
  } as const;
}

/**
 * insights-v1 · Tier-3 de-identified clinical mix (top Dx / meds / investigations).
 */
export function clinicalMixQueryOptions(
  token: string,
  range: { from: string; to: string },
  limit = 10,
) {
  const keyRange = { ...range, limit };
  return {
    queryKey: queryKeys.dashboard.clinicalMix(keyRange),
    queryFn: async () => {
      const res = await getClinicalMixOverview(token, { ...range, limit });
      return res.data;
    },
    staleTime: STALE.COUNTS,
  } as const;
}

/**
 * insights-v1 · Tier-4 telehealth quality (modality mix, join success, RTT).
 */
export function telehealthQualityQueryOptions(
  token: string,
  range: { from: string; to: string },
) {
  return {
    queryKey: queryKeys.dashboard.telehealthQuality(range),
    queryFn: async () => {
      const res = await getTelehealthQualityOverview(token, range);
      return res.data;
    },
    staleTime: STALE.COUNTS,
  } as const;
}
