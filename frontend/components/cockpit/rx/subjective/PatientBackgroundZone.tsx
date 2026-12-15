"use client";

import { useCallback, useRef, useState } from "react";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { PastSurgicalHistoryField } from "@/components/cockpit/rx/subjective/PastSurgicalHistoryField";
import {
  SubjectiveSectionTemplateButton,
  SubjectiveSectionTemplateHeaderActions,
  type SectionTemplateControlsBinding,
  type ScopedSavePayload,
} from "@/components/cockpit/rx/subjective/SubjectiveSectionTemplateButton";
import ProblemOrientedMedicalSection from "@/components/ehr/sections/ProblemOrientedMedicalSection";
import { CollapsibleContainer } from "@/components/ui/CollapsibleContainer";
import {
  resolveSubjectiveSectionIcon,
  sectionHeaderIcon,
} from "@/components/cockpit/rx/sections/section-chrome";
import { SectionReorderLeadingAction } from "@/components/cockpit/rx/subjective/SortableSectionShell";
import { formatActivePastSummary } from "@/components/ehr/chart/ChartPillToggle";
import {
  addScopedTemplate,
  buildScopedTemplateSavePayload,
  scopeHasContent,
  templateSubjective,
} from "@/lib/cockpit/apply-subjective-template";
import { resolvePastSurgicalHistoryForCarryForward } from "@/lib/cockpit/carry-forward-subjective";
import { useAddFromTemplate } from "@/hooks/useAddFromTemplate";
import { pmhTemplateHasContent } from "@/lib/chart/use-pmh-template-apply";
import {
  formatPastSurgicalHistoryPreview,
  hasPastSurgicalHistoryStructuredContent,
} from "@/lib/cockpit/past-surgical-history";
import { useAccordionOpenState } from "@/lib/cockpit/accordion-open-state";
import type { DoctorRxTemplate } from "@/types/rx-template";
import type { PatientChartMode } from "@/types/patient-chart";

const BACKGROUND_SUBSECTIONS = [
  { id: "pmh" },
  { id: "past_surgical" },
] as const;

const BACKGROUND_LAYOUT = "in-call" as const;

export interface PatientBackgroundZoneProps {
  patientId: string;
  token: string;
  mode: PatientChartMode;
  disabled?: boolean;
  sectionOpen?: boolean;
  onSectionOpenChange?: (open: boolean) => void;
}

function joinPreviewParts(parts: string[]): string | undefined {
  const filtered = parts.filter(Boolean);
  return filtered.length > 0 ? filtered.join(" · ") : undefined;
}

export function PatientBackgroundZone({
  patientId,
  token,
  mode,
  disabled = false,
  sectionOpen,
  onSectionOpenChange,
}: PatientBackgroundZoneProps) {
  const { state, setPastSurgicalHistoryStructured } = useRxForm();
  const addFromTemplate = useAddFromTemplate();
  const [counts, setCounts] = useState({
    conditionActive: 0,
    conditionPast: 0,
    medActive: 0,
    medPast: 0,
    hasSectionNotes: false,
  });

  const handleStatusCounts = useCallback(
    (next: {
      conditionActive: number;
      conditionPast: number;
      medActive: number;
      medPast: number;
      hasSectionNotes: boolean;
    }) => setCounts(next),
    [],
  );

  const readonly = mode === "readonly" || disabled;
  const pmhControlsRef = useRef<SectionTemplateControlsBinding | null>(null);
  const [pmhControlsReady, setPmhControlsReady] = useState(false);

  const pmhSummary = formatActivePastSummary(
    counts.conditionActive,
    counts.conditionPast,
    "active conditions",
    "past conditions",
    "",
  );
  const pmhMedSummary = formatActivePastSummary(
    counts.medActive,
    counts.medPast,
    "active meds",
    "past meds",
    "",
  );
  const pmhPreview = joinPreviewParts([
    pmhSummary,
    pmhMedSummary,
    counts.hasSectionNotes ? "notes" : "",
  ]);
  const pmhFilledCount =
    counts.conditionActive +
    counts.conditionPast +
    counts.medActive +
    counts.medPast +
    (counts.hasSectionNotes ? 1 : 0);

  const surgicalStructured = state.fields.pastSurgicalHistoryStructured;
  const surgicalPreview = formatPastSurgicalHistoryPreview(surgicalStructured);

  const zonePreview = joinPreviewParts([pmhPreview ?? "", surgicalPreview ?? ""]);

  const subsectionAccordion = useAccordionOpenState({
    items: BACKGROUND_SUBSECTIONS,
    initialOpenIds: [
      ...(pmhFilledCount > 0 ? ["pmh"] : []),
      ...(hasPastSurgicalHistoryStructuredContent(surgicalStructured) ? ["past_surgical"] : []),
    ],
    fallbackOpenIds: ["pmh"],
  });

  const applyPatientBackgroundTemplate = useCallback(
    async (template: DoctorRxTemplate) => {
      if (pmhTemplateHasContent(template.pmh_json)) {
        await pmhControlsRef.current?.applyOverride(template);
      }
      if (resolvePastSurgicalHistoryForCarryForward(templateSubjective(template))) {
        addFromTemplate("past_surgical", template, (fields) =>
          addScopedTemplate("past_surgical", template, fields),
        );
      }
    },
    [addFromTemplate],
  );

  const buildPatientBackgroundSave = useCallback((): ScopedSavePayload | null => {
    const pmhBuilt = pmhControlsRef.current?.buildSaveOverride() ?? null;
    const hasPsh = scopeHasContent("past_surgical", state.fields);
    if (!pmhBuilt && !hasPsh) return null;

    const pshPayload = hasPsh
      ? buildScopedTemplateSavePayload("past_surgical", state.fields)
      : null;

    return {
      scope: "patient_background",
      medicines: [],
      ...(pmhBuilt?.pmh ? { pmh: pmhBuilt.pmh } : {}),
      ...(pshPayload?.subjective ? { subjective: pshPayload.subjective } : {}),
    };
  }, [state.fields]);

  return (
    <CollapsibleContainer
      title="Patient background"
      sectionIcon={sectionHeaderIcon(resolveSubjectiveSectionIcon("patient_background")!)}
      toggleLabel="Toggle patient background"
      testId="patient-background-zone"
      scrollIntoViewIfNeeded
      stickyHeader
      open={sectionOpen}
      onOpenChange={onSectionOpenChange}
      preview={zonePreview ? `— ${zonePreview}` : undefined}
      bodyClassName="space-y-2"
      depthTone
      leadingActions={<SectionReorderLeadingAction sectionId="patient_background" />}
      actions={
        !readonly ? (
          <SubjectiveSectionTemplateButton
            scope="patient_background"
            disabled={readonly}
            applyOverride={applyPatientBackgroundTemplate}
            buildSaveOverride={buildPatientBackgroundSave}
            defaultSaveName="Patient background"
          />
        ) : undefined
      }
    >
      <CollapsibleContainer
        title="Past medical history"
        toggleLabel="Toggle past medical history"
        testId="past-medical-history-field"
        variant="subsection"
        count={pmhFilledCount > 0 ? pmhFilledCount : null}
        preview={pmhPreview ? `— ${pmhPreview}` : undefined}
        open={subsectionAccordion.isOpen("pmh")}
        onOpenChange={(open) => subsectionAccordion.setOpen("pmh", open)}
        scrollIntoViewIfNeeded
        stickyHeader
        nestedSticky
        bodyClassName="space-y-3"
        actions={
          !readonly ? (
            <SubjectiveSectionTemplateHeaderActions
              scope="past_medical"
              controlsRef={pmhControlsRef}
              ready={pmhControlsReady}
            />
          ) : undefined
        }
      >
        <ProblemOrientedMedicalSection
          patientId={patientId}
          token={token}
          layout={BACKGROUND_LAYOUT}
          mode={readonly ? "readonly" : "default"}
          templateControlsRef={pmhControlsRef}
          onTemplateControlsReadyChange={setPmhControlsReady}
          onStatusCountsChange={handleStatusCounts}
        />
      </CollapsibleContainer>

      <PastSurgicalHistoryField
        value={surgicalStructured}
        disabled={readonly}
        onChange={setPastSurgicalHistoryStructured}
        sectionOpen={subsectionAccordion.isOpen("past_surgical")}
        onSectionOpenChange={(open) => subsectionAccordion.setOpen("past_surgical", open)}
        scrollOnExpand
        closeScrollToSelector='[data-testid="patient-background-zone"]'
        stickyHeader
        nestedSticky
      />
    </CollapsibleContainer>
  );
}
