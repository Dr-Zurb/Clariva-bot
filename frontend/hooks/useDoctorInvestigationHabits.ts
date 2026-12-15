"use client";

/**
 * The doctor's own single-test habits for the Investigations search box.
 * Fetched once per sign-in and filtered as the doctor types.
 *
 * Failure mode: empty list. The search box still works from the catalog.
 */

import { useCallback, useEffect, useState } from "react";
import {
  clearDoctorInvestigationHabit,
  fetchDoctorInvestigationHabits,
  type DoctorInvestigationHabit,
} from "@/lib/api/doctor-investigation-habits";

/** Holds one sign-in at a time, so a second doctor on this browser never sees the first one's tests. */
let sessionCache: { token: string; habits: DoctorInvestigationHabit[] } | null = null;

export interface UseDoctorInvestigationHabitsResult {
  habits: DoctorInvestigationHabit[];
  clearHabit: (key: string) => Promise<void>;
}

export function useDoctorInvestigationHabits(
  token: string | undefined,
): UseDoctorInvestigationHabitsResult {
  const [habits, setHabits] = useState<DoctorInvestigationHabit[]>(() =>
    sessionCache && sessionCache.token === token ? sessionCache.habits : [],
  );

  useEffect(() => {
    if (!token) {
      setHabits([]);
      return;
    }
    if (sessionCache?.token === token) {
      setHabits(sessionCache.habits);
      return;
    }
    let cancelled = false;
    fetchDoctorInvestigationHabits(token)
      .then((fetched) => {
        sessionCache = { token, habits: fetched };
        if (!cancelled) setHabits(fetched);
      })
      .catch(() => {
        if (!cancelled) setHabits([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const clearHabit = useCallback(
    async (key: string) => {
      if (!token) return;
      await clearDoctorInvestigationHabit(token, key);
      setHabits((prev) => {
        const next = prev.filter((habit) => habit.key !== key);
        sessionCache = { token, habits: next };
        return next;
      });
    },
    [token],
  );

  return { habits, clearHabit };
}
