"use client";

import { useState } from "react";
import { BookmarkPlus, LayoutTemplate } from "lucide-react";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import TemplatePicker from "@/components/ehr/TemplatePicker";
import { useSaveRxTemplate } from "@/components/cockpit/rx/templates/useSaveRxTemplate";
import { useAddFromTemplate } from "@/hooks/useAddFromTemplate";
import {
  addInvestigationsTemplate,
  buildInvestigationsTemplateSavePayload,
  defaultInvestigationsSaveName,
  INVESTIGATIONS_TEMPLATE_SCOPE,
  investigationsScopeHasContent,
} from "@/lib/cockpit/apply-investigations-template";
import type { DoctorRxTemplate } from "@/types/rx-template";
import { Button } from "@/components/ui/button";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { cn } from "@/lib/utils";

const ICON_BTN_CLASS =
  "h-7 w-7 shrink-0 p-0 text-muted-foreground hover:text-foreground";

export interface InvestigationsSectionTemplateButtonProps {
  disabled?: boolean;
}

/**
 * Save / apply a set of investigations. A template is the only place a set is
 * kept (INV-D12): applying one puts its tests on the list under its name, and it
 * changes only when the doctor saves over it here and confirms.
 */
export function InvestigationsSectionTemplateButton({
  disabled = false,
}: InvestigationsSectionTemplateButtonProps): JSX.Element {
  const { token, state } = useRxForm();
  const addFromTemplate = useAddFromTemplate();
  const { saving, saveTemplate, sameNameDialog } = useSaveRxTemplate(token);
  const [open, setOpen] = useState(false);

  const handleApply = (template: DoctorRxTemplate) => {
    addFromTemplate(INVESTIGATIONS_TEMPLATE_SCOPE, template, (fields) =>
      addInvestigationsTemplate(template, fields),
    );
  };

  const handleSaveCurrent = async () => {
    if (!investigationsScopeHasContent(state.fields)) {
      window.alert("Add at least one investigation before saving a template.");
      return;
    }
    await saveTemplate({
      payload: buildInvestigationsTemplateSavePayload(state.fields),
      promptText: "Save current investigations as template — enter a short name:",
      nameSeed: defaultInvestigationsSaveName(state.fields),
    });
  };

  return (
    <>
      <IconTooltipGroup>
        <span className="inline-flex items-center gap-0.5">
          <IconTooltip label="Save as template">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || saving}
              className={cn(ICON_BTN_CLASS)}
              data-testid="investigations-section-template-save"
              aria-label="Save as template"
              onClick={() => void handleSaveCurrent()}
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </IconTooltip>
          <IconTooltip label="Templates">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || saving}
              className={cn(ICON_BTN_CLASS)}
              data-testid="investigations-section-template"
              aria-label="Templates"
              onClick={() => setOpen(true)}
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </IconTooltip>
        </span>
      </IconTooltipGroup>

      <TemplatePicker
        open={open}
        onClose={() => setOpen(false)}
        token={token}
        variant="subjective"
        scope={INVESTIGATIONS_TEMPLATE_SCOPE}
        onApply={handleApply}
      />
      {sameNameDialog}
    </>
  );
}
