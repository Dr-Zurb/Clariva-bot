"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { BookmarkPlus, LayoutTemplate } from "lucide-react";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import TemplatePicker from "@/components/ehr/TemplatePicker";
import { useSaveRxTemplate } from "@/components/cockpit/rx/templates/useSaveRxTemplate";
import { TemplateNoticeLine } from "@/components/cockpit/rx/templates/TemplateNoticeLine";
import { showTemplateNotice, useAddFromTemplate } from "@/hooks/useAddFromTemplate";
import {
  addSubjectiveTemplate,
  buildSubjectiveTemplateSavePayload,
  fullSubjectiveHasContent,
} from "@/lib/cockpit/apply-subjective-template";
import { pmhTemplateHasContent } from "@/lib/chart/use-pmh-template-apply";
import { joinTemplateAdds, type TemplateAdd } from "@/lib/cockpit/template-add";
import type { DoctorRxTemplate, RxTemplatePmh } from "@/types/rx-template";
import { Button } from "@/components/ui/button";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { cn } from "@/lib/utils";

/**
 * Bridge from the PMH chart section (subj-17) into the whole-subjective button
 * (subj-18). Registered by `ProblemOrientedMedicalSection` when chart data loads.
 */
export interface PmhTemplateBridge {
  snapshotForSave: () => RxTemplatePmh | null;
  hasContent: () => boolean;
  applyFromTemplate: (
    template: DoctorRxTemplate,
    opts?: { quiet?: boolean },
  ) => Promise<TemplateAdd>;
  /** Archive all chart conditions/meds and clear section notes (Clear all). */
  clearAll: () => Promise<void>;
}

interface SubjectivePmhBridgeContextValue {
  setBridge: (bridge: PmhTemplateBridge | null) => void;
}

const SubjectivePmhBridgeContext = createContext<SubjectivePmhBridgeContextValue | null>(null);

const ICON_BTN_CLASS =
  "h-7 w-7 shrink-0 p-0 text-muted-foreground hover:text-foreground";

/** Provider — mount in `SubjectiveSection` around the subjective tab tree. */
export function SubjectivePmhBridgeProvider({
  children,
  setBridge,
}: {
  children: ReactNode;
  setBridge: (bridge: PmhTemplateBridge | null) => void;
}) {
  const value = useMemo(() => ({ setBridge }), [setBridge]);
  return (
    <SubjectivePmhBridgeContext.Provider value={value}>
      {children}
    </SubjectivePmhBridgeContext.Provider>
  );
}

/** PMH section registers its snapshot + apply hooks for the full bundle. */
export function useRegisterPmhTemplateBridge(): ((bridge: PmhTemplateBridge | null) => void) | null {
  return useContext(SubjectivePmhBridgeContext)?.setBridge ?? null;
}

export interface SubjectivePresetButtonProps {
  disabled?: boolean;
  /** Live PMH bridge from `ProblemOrientedMedicalSection` (null when chart not mounted). */
  pmhBridge?: PmhTemplateBridge | null;
}

export function SubjectivePresetButton({
  disabled = false,
  pmhBridge = null,
}: SubjectivePresetButtonProps) {
  const { appointmentId, token, state } = useRxForm();
  const addFromTemplate = useAddFromTemplate();
  const { saving, saveTemplate, sameNameDialog } = useSaveRxTemplate(token);
  const [open, setOpen] = useState(false);
  const [applying, setApplying] = useState(false);

  const handleApply = async (template: DoctorRxTemplate) => {
    setApplying(true);
    try {
      const parts = [
        addFromTemplate(
          "subjective_full",
          template,
          (fields) => addSubjectiveTemplate(template, fields),
          { quiet: true },
        ),
      ];
      if (pmhBridge && pmhTemplateHasContent(template.pmh_json)) {
        parts.push(await pmhBridge.applyFromTemplate(template, { quiet: true }));
      }
      showTemplateNotice({
        visitId: appointmentId,
        scope: "subjective_full",
        templateName: template.name,
        result: joinTemplateAdds(parts),
      });
    } finally {
      setApplying(false);
    }
  };

  const handleSaveCurrent = async () => {
    const pmhSnapshot = pmhBridge?.snapshotForSave() ?? null;
    if (!fullSubjectiveHasContent(state.fields, pmhSnapshot)) {
      window.alert(
        "Add at least one complaint, history field, or medical history item before saving a template.",
      );
      return;
    }

    await saveTemplate({
      payload: buildSubjectiveTemplateSavePayload(state.fields, pmhSnapshot),
      promptText: "Save current subjective as template — enter a short name:",
      nameSeed: state.fields.complaints.find((c) => c.name.trim())?.name.trim() || "",
    });
  };

  const busy = applying || saving;

  return (
    <>
      <IconTooltipGroup>
        <span className="inline-flex items-center gap-0.5">
          <IconTooltip label="Save current subjective as template">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || busy}
              className={cn(ICON_BTN_CLASS)}
              data-testid="subjective-template-save-trigger"
              aria-label="Save current subjective as template"
              onClick={() => void handleSaveCurrent()}
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </IconTooltip>
          <IconTooltip label={applying ? "Applying…" : "Subjective templates"}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || busy}
              className={cn(ICON_BTN_CLASS)}
              data-testid="subjective-template-trigger"
              aria-label={applying ? "Applying template…" : "Subjective templates"}
              onClick={() => setOpen(true)}
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </IconTooltip>
        </span>
      </IconTooltipGroup>

      <TemplateNoticeLine scope="subjective_full" inline />

      <TemplatePicker
        open={open}
        onClose={() => setOpen(false)}
        token={token}
        variant="subjective"
        onApply={handleApply}
      />
      {sameNameDialog}
    </>
  );
}
