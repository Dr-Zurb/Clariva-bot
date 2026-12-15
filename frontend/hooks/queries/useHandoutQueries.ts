"use client";

import { useQuery, type QueryClient } from "@tanstack/react-query";
import { fetchHandoutLibrary, fetchPrescriptionHandouts } from "@/lib/api/handouts";
import { readGuidesToPrint } from "@/lib/cockpit/rx-print-guides";
import { queryKeys } from "@/lib/query/keys";
import { STALE } from "@/lib/query/stale";
import type { PrescriptionHandout } from "@/types/handout";

/** The doctor's whole library: folders, guides, and the trash. */
export function useHandoutLibrary(token: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.handouts.library(),
    queryFn: () => fetchHandoutLibrary(token),
    staleTime: STALE.CLINICAL,
    enabled: enabled && Boolean(token),
  });
}

/** Library guides given at one visit. */
export function usePrescriptionHandouts(
  token: string,
  prescriptionId: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.handouts.given(prescriptionId ?? ""),
    queryFn: () => fetchPrescriptionHandouts(token, prescriptionId!),
    staleTime: STALE.CLINICAL,
    enabled: enabled && Boolean(token && prescriptionId),
  });
}

/**
 * Changes when the guides on a prescription change, or which of them are printed.
 * A PDF made ready for printing before that is out of date.
 */
export function givenHandoutsPrintKey(
  queryClient: QueryClient,
  prescriptionId: string | null | undefined,
): string {
  const given = queryClient.getQueryData<PrescriptionHandout[]>(
    queryKeys.handouts.given(prescriptionId ?? ""),
  );
  const toPrint = readGuidesToPrint();
  return (given ?? [])
    .map(({ handoutId }) => (toPrint.has(handoutId) ? `${handoutId}+` : handoutId))
    .join(",");
}
