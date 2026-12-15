"use client";

import { useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { usePatientConditionsQuery } from "@/hooks/queries/usePatientConditionsQuery";
import { showTemplateNotice } from "@/hooks/useAddFromTemplate";
import { archivePatientCondition, createPatientCondition } from "@/lib/api";
import { isDuplicateCondition } from "@/lib/chart/pmh-icd-shortcuts";
import { chartEditsSaved, splitChartRows, tellLeftOnChart } from "@/lib/chart/template-chart-undo";
import {
  knownConditionToCreatePayload,
  planKnownConditionsApply,
} from "@/lib/chart/use-known-conditions-template-apply";
import { NOTHING_TO_ADD, type TemplateAdd } from "@/lib/cockpit/template-add";
import { invalidatePatientConditions } from "@/lib/query/invalidate";
import { queryKeys } from "@/lib/query/keys";
import { patientConditionsQueryOptions } from "@/lib/query/options";
import type { MedicalBackgroundGrouped, PatientChronicCondition } from "@/types/patient-chart";
import type { DoctorRxTemplate } from "@/types/rx-template";

/**
 * Adds a template's known conditions to the patient's chart and skips those
 * already listed (TPL-D1). They are saved straight away, so Undo archives the
 * rows this template made, unless the doctor has changed them since.
 */
export function useAddKnownConditionsTemplate() {
  const { appointmentId, patientId, token } = useRxForm();
  const queryClient = useQueryClient();
  const { data } = usePatientConditionsQuery(token ?? "", patientId ?? "");
  const listed = useMemo(
    () => (data ?? []).filter((c) => !c.archived_at && c.status === "active"),
    [data],
  );

  return useCallback(
    async (
      template: DoctorRxTemplate,
      { quiet = false }: { quiet?: boolean } = {},
    ): Promise<TemplateAdd> => {
      if (!patientId || !token) return NOTHING_TO_ADD;

      const plan = planKnownConditionsApply(template, listed);
      const missing = plan.conditions.filter(
        (c) => !isDuplicateCondition(listed, c.condition, c.code ?? null),
      );
      const created: PatientChronicCondition[] = [];
      let failed = 0;
      for (const condition of missing) {
        try {
          const res = await createPatientCondition(
            token,
            patientId,
            knownConditionToCreatePayload(condition),
          );
          created.push(res.data.condition);
        } catch {
          failed += 1;
        }
      }
      if (missing.length > 0) await invalidatePatientConditions(queryClient, patientId);

      const undo = async () => {
        const failedText = "Some conditions could not be taken off. Remove them from the list.";
        await chartEditsSaved();
        const now = await queryClient
          .fetchQuery({ ...patientConditionsQueryOptions(token, patientId), staleTime: 0 })
          .catch(() => null);
        if (!now) {
          window.alert(failedText);
          return;
        }
        const history = queryClient.getQueryData<MedicalBackgroundGrouped | null>(
          queryKeys.patient(patientId).medicalBackground(),
        );
        const { untouched, changed } = splitChartRows(created, now, history?.conditions);
        const done = await Promise.allSettled(
          untouched.map(({ id }) => archivePatientCondition(token, patientId, id)),
        );
        await invalidatePatientConditions(queryClient, patientId);
        if (done.some(({ status }) => status === "rejected")) {
          window.alert(failedText);
        }
        tellLeftOnChart(changed.map((row) => row.condition));
      };
      const result: TemplateAdd = {
        actions: [],
        added: created.length,
        skipped: plan.skipped + plan.conditions.length - missing.length,
        failed,
        ...(created.length > 0 ? { undo: { onUndo: () => void undo() } } : {}),
      };
      if (!quiet) {
        showTemplateNotice({
          visitId: appointmentId,
          scope: "known_conditions",
          templateName: template.name,
          result,
        });
      }
      return result;
    },
    [appointmentId, listed, patientId, queryClient, token],
  );
}
