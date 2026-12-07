"use client";

/**
 * Shared allergy-clash + DDI state for the Rx draft (cmr-02).
 *
 * Inventory:
 *   - {@link AllergyClashBanner} — `frontend/components/ehr/AllergyClashBanner.tsx`
 *   - {@link InteractionChips} — `frontend/components/ehr/InteractionChips.tsx`
 *   - Data: `useRxForm().state.fields.medicines`, shell `medicineInstanceIds`,
 *     patient allergies fetch, debounced DDI check, `useAcknowledgements()`.
 *
 * Mounted once per appointment via `<RxSafetyProvider>` so
 * `<SafetyStickyStrip>` (bottom-row overlay) and `<PlanSection>` (form body)
 * share the same acknowledgement store and fetch results.
 */

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { QueryClientContext, hashKey } from "@tanstack/react-query";
import { listPatientAllergies } from "@/lib/api";
import type { PatientAllergiesQueryData } from "@/lib/query/options";
import { queryKeys } from "@/lib/query/keys";
import { checkDrugInteractions, type InteractionRow } from "@/lib/api/drug-interactions";
import { loadDrugMasterCatalog } from "@/lib/drug-master-catalog";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { usePrescriptionFormShell } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { ackKeyForAllergyMatch } from "@/components/ehr/AllergyClashBanner";
import { ackKeyForDdi } from "@/components/ehr/InteractionChips";
import type { DeskReportedAllergy } from "@/lib/ehr/desk-reported-allergies";
import {
  matchAllergens,
  type AllergyMatch,
  type MatchableAllergy,
  type MatchableMedicine,
} from "@/lib/ehr/match-allergens";
import { useAcknowledgements } from "@/lib/ehr/use-acknowledgements";
import type { PatientAllergy } from "@/types/patient-chart";
import type { DrugMasterRow } from "@/types/drug-master";

export interface UseRxSafetySurfaceArgs {
  token: string;
  patientId: string | null;
}

export interface RxSafetySurfaceValue {
  matchableMedicines: MatchableMedicine[];
  medicineInstanceIds: string[];
  allergies: ReadonlyArray<MatchableAllergy>;
  drugMasterIndex: ReadonlyMap<string, DrugMasterRow>;
  setDrugMasterIndex: React.Dispatch<
    React.SetStateAction<ReadonlyMap<string, DrugMasterRow>>
  >;
  ddiInteractions: InteractionRow[];
  formAllergyMatches: AllergyMatch[];
  unacceptedDeskAllergies: ReadonlyArray<DeskReportedAllergy>;
  isAcked: (key: string) => boolean;
  onAcknowledge: (keys: string[]) => void;
  onAckDdi: (key: string) => void;
  onAckDeskAllergy: (id: string) => void;
  /** True when at least one unacked allergy match or DDI chip would render. */
  visible: boolean;
  clashesCount: number;
  ddiCount: number;
  deskAllergyCount: number;
}

export function computeRxSafetyStripVisible(inputs: {
  formAllergyMatches: AllergyMatch[];
  medicineInstanceIds: ReadonlyArray<string>;
  ddiInteractions: ReadonlyArray<InteractionRow>;
  unacceptedDeskAllergies?: ReadonlyArray<{ id: string }>;
  isAcked: (key: string) => boolean;
}): {
  visible: boolean;
  clashesCount: number;
  ddiCount: number;
  deskAllergyCount: number;
} {
  const unackedClashes = inputs.formAllergyMatches.filter((m) => {
    const instanceId = inputs.medicineInstanceIds[m.medicineIndex];
    const key = instanceId
      ? ackKeyForAllergyMatch(instanceId, m.allergyId)
      : `allergy:fallback-${m.medicineIndex}:${m.allergyId}`;
    return !inputs.isAcked(key);
  });
  const unackedDdi = inputs.ddiInteractions.filter(
    (row) => !inputs.isAcked(ackKeyForDdi(row.id)),
  );
  return {
    visible: unackedClashes.length > 0 || unackedDdi.length > 0,
    clashesCount: unackedClashes.length,
    ddiCount: unackedDdi.length,
    deskAllergyCount: 0,
  };
}

export function useRxSafetySurface({
  token,
  patientId,
}: UseRxSafetySurfaceArgs): RxSafetySurfaceValue {
  const { state } = useRxForm();
  const medicines = state.fields.medicines;
  const shell = usePrescriptionFormShell();
  const medicineInstanceIds = shell?.medicineInstanceIds ?? [];

  const [drugMasterIndex, setDrugMasterIndex] = useState<
    ReadonlyMap<string, DrugMasterRow>
  >(() => new Map());
  const [allergies, setAllergies] = useState<ReadonlyArray<PatientAllergy>>([]);
  const [ddiInteractions, setDdiInteractions] = useState<InteractionRow[]>([]);
  const ddiCacheRef = useRef(new Map<string, InteractionRow[]>());
  const ddiDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const acknowledgements = useAcknowledgements();

  // The shared allergy cache (the Allergies section, the patient strip and the
  // send step read it). Optional: some surfaces mount without a query client.
  const queryClient = useContext(QueryClientContext);

  useEffect(() => {
    if (!patientId) {
      setAllergies([]);
      return;
    }
    let cancelled = false;
    const key = queryKeys.patient(patientId).allergies();
    listPatientAllergies(token, patientId)
      .then((res) => {
        if (cancelled) return;
        // The shared cache, when it has the list, is at least as fresh.
        if (queryClient?.getQueryData<PatientAllergiesQueryData | null>(key)) return;
        setAllergies(res.data.allergies ?? []);
      })
      .catch(() => {
        if (!cancelled) setAllergies([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token, patientId, queryClient]);

  // An allergy recorded during the visit must be checked against the medicines
  // at once, not after a reload (prescribe-pad pad-15, gate 5.2; both modes).
  // Follow the shared cache, which the Allergies section updates on every add,
  // edit and removal.
  useEffect(() => {
    if (!queryClient || !patientId) return;
    const key = queryKeys.patient(patientId).allergies();
    const keyHash = hashKey(key);
    const read = () => {
      const data = queryClient.getQueryData<PatientAllergiesQueryData | null>(key);
      if (data) setAllergies(data.allergies ?? []);
    };
    read();
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.query.queryHash === keyHash) read();
    });
  }, [queryClient, patientId]);

  const sortedDrugIds = useMemo(() => {
    const ids = medicines
      .map((m) => m.drugMasterId)
      .filter((id): id is string => id !== null && id !== "");
    return Array.from(new Set(ids)).sort();
  }, [medicines]);

  // Medicines can be linked to the catalog without the doctor picking the drug
  // in its own row (capture bar, a reopened draft, templates). Fill those
  // catalog rows in, so interaction chips name the drugs and brand-name
  // allergies still match.
  useEffect(() => {
    if (!token) return;
    if (sortedDrugIds.every((id) => drugMasterIndex.has(id))) return;
    let cancelled = false;
    loadDrugMasterCatalog(token)
      .then((rows) => {
        if (cancelled) return;
        setDrugMasterIndex((prev) => withCatalogRows(prev, rows, sortedDrugIds));
      })
      .catch(() => {
        /* soft-fail — chips fall back to ids, as before */
      });
    return () => {
      cancelled = true;
    };
  }, [token, sortedDrugIds, drugMasterIndex]);

  useEffect(() => {
    if (ddiDebounceRef.current !== null) {
      clearTimeout(ddiDebounceRef.current);
      ddiDebounceRef.current = null;
    }

    if (sortedDrugIds.length < 2) {
      setDdiInteractions([]);
      return;
    }

    const key = sortedDrugIds.join(",");
    const cached = ddiCacheRef.current.get(key);
    if (cached !== undefined) {
      setDdiInteractions(cached);
      return;
    }

    ddiDebounceRef.current = setTimeout(() => {
      ddiDebounceRef.current = null;
      let cancelled = false;
      checkDrugInteractions(token, sortedDrugIds)
        .then((res) => {
          if (cancelled) return;
          const rows = res.data.results;
          ddiCacheRef.current.set(key, rows);
          setDdiInteractions(rows);
        })
        .catch(() => {
          /* soft-fail — chips stay hidden on network error */
        });
      return () => {
        cancelled = true;
      };
    }, 300);

    return () => {
      if (ddiDebounceRef.current !== null) {
        clearTimeout(ddiDebounceRef.current);
        ddiDebounceRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortedDrugIds, token]);

  const matchableMedicines = useMemo<MatchableMedicine[]>(
    () =>
      medicines.map((m) => ({
        medicine_name: m.medicineName,
        drug_master_id: m.drugMasterId,
      })),
    [medicines],
  );

  const matcherAllergies = useMemo<MatchableAllergy[]>(() => [...allergies], [allergies]);

  const formAllergyMatches = useMemo<AllergyMatch[]>(
    () => matchAllergens(matchableMedicines, matcherAllergies, drugMasterIndex),
    [matchableMedicines, matcherAllergies, drugMasterIndex],
  );

  const { visible, clashesCount, ddiCount, deskAllergyCount } = useMemo(
    () =>
      computeRxSafetyStripVisible({
        formAllergyMatches,
        medicineInstanceIds,
        ddiInteractions,
        isAcked: acknowledgements.isAcked,
      }),
    [
      formAllergyMatches,
      medicineInstanceIds,
      ddiInteractions,
      acknowledgements.isAcked,
    ],
  );

  return {
    matchableMedicines,
    medicineInstanceIds,
    allergies: matcherAllergies,
    drugMasterIndex,
    setDrugMasterIndex,
    ddiInteractions,
    formAllergyMatches,
    unacceptedDeskAllergies: [] as ReadonlyArray<DeskReportedAllergy>,
    isAcked: acknowledgements.isAcked,
    onAcknowledge: acknowledgements.ackMany,
    onAckDdi: acknowledgements.ack,
    onAckDeskAllergy: () => undefined,
    visible,
    clashesCount,
    ddiCount,
    deskAllergyCount,
  };
}

/**
 * Add the catalog rows for `ids` that `index` lacks. Returns the same map when
 * nothing is added, so state does not change needlessly.
 */
export function withCatalogRows(
  index: ReadonlyMap<string, DrugMasterRow>,
  catalog: readonly DrugMasterRow[],
  ids: readonly string[],
): ReadonlyMap<string, DrugMasterRow> {
  const missing = new Set(ids.filter((id) => !index.has(id)));
  if (missing.size === 0) return index;
  let next: Map<string, DrugMasterRow> | null = null;
  for (const row of catalog) {
    if (!missing.has(row.id)) continue;
    next ??= new Map(index);
    next.set(row.id, row);
  }
  return next ?? index;
}
