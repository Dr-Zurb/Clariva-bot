"use client";

/** The library guides of this visit that the doctor prints, beside the QR code. */

import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePrescriptionHandouts } from "@/hooks/queries/useHandoutQueries";
import { fetchPrescriptionHandouts, fetchPrintableHandouts } from "@/lib/api/handouts";
import { readGuidesToPrint, writeGuideToPrint } from "@/lib/cockpit/rx-print-guides";
import { isPrintableHandout } from "@/lib/handouts";
import { queryKeys } from "@/lib/query/keys";
import { STALE } from "@/lib/query/stale";

export interface GuideOnPaper {
  id: string;
  title: string;
  /** Undefined while it is counted. Null when the file cannot be printed. */
  pages: number | null | undefined;
  picked: boolean;
}

export function useGuidesOnPaper(
  token: string,
  prescriptionId: string | null | undefined,
  enabled: boolean,
) {
  const queryClient = useQueryClient();
  const { data: given } = usePrescriptionHandouts(token, prescriptionId, enabled);
  const printable = (given ?? []).filter(isPrintableHandout);
  const ids = printable.map((handout) => handout.handoutId);

  const { data: counted } = useQuery({
    queryKey: queryKeys.handouts.printable(prescriptionId ?? "", ids),
    queryFn: () => fetchPrintableHandouts(token, prescriptionId!),
    staleTime: STALE.CLINICAL,
    enabled: enabled && Boolean(token && prescriptionId) && ids.length > 0,
  });

  const [remembered, setRemembered] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    if (enabled) setRemembered(readGuidesToPrint());
  }, [enabled]);

  const setPicked = useCallback((handoutId: string, picked: boolean) => {
    writeGuideToPrint(handoutId, picked);
    setRemembered(readGuidesToPrint());
  }, []);

  // One that was picked before can be replaced by a file with a password.
  useEffect(() => {
    for (const { handoutId, pages } of counted ?? []) {
      if (pages === null && readGuidesToPrint().has(handoutId)) setPicked(handoutId, false);
    }
  }, [counted, setPicked]);

  /** The picked guides of a prescription, also right after a new version was made. */
  const loadPicked = useCallback(
    async (rxId: string): Promise<string[]> => {
      const remembers = readGuidesToPrint();
      if (remembers.size === 0) return [];
      const onVisit = await queryClient.ensureQueryData({
        queryKey: queryKeys.handouts.given(rxId),
        queryFn: () => fetchPrescriptionHandouts(token, rxId),
      });
      return onVisit
        .filter((handout) => isPrintableHandout(handout) && remembers.has(handout.handoutId))
        .map((handout) => handout.handoutId);
    },
    [queryClient, token],
  );

  const guides: GuideOnPaper[] = printable.map(({ handoutId, title }) => ({
    id: handoutId,
    title,
    pages: counted?.find((item) => item.handoutId === handoutId)?.pages,
    picked: remembered.has(handoutId),
  }));
  return { given, guides, setPicked, loadPicked };
}
