"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { changeMyPlan, fetchMyPlan } from "@/lib/api/plan";
import type { PlanChoice } from "@/lib/plan/choice";
import { queryKeys } from "@/lib/query/keys";

/** The signed-in doctor's plan. The menu, Social and Billing share one copy. */
export function useMyPlanQuery(token: string) {
  return useQuery({
    queryKey: queryKeys.dashboard.plan(),
    queryFn: () => fetchMyPlan(token),
    enabled: Boolean(token),
  });
}

/** Moves the plan, then refreshes everything it opens. */
export function usePlanMove(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (plan: PlanChoice) => changeMyPlan(token, plan),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.plan() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.onboardingStatus() }),
      ]),
  });
}
