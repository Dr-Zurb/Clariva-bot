"use client";

import { useState } from "react";
import { BookmarkPlus, LayoutTemplate } from "lucide-react";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { useSaveRxTemplate } from "@/components/cockpit/rx/templates/useSaveRxTemplate";
import TemplatePicker from "@/components/ehr/TemplatePicker";
import { TemplateNoticeLine } from "@/components/cockpit/rx/templates/TemplateNoticeLine";
import { useAddFromTemplate } from "@/hooks/useAddFromTemplate";
import {
  addPlanTemplate,
  buildPlanTemplateSavePayload,
  defaultPlanSaveName,
  planScopeHasContent,
  SAVE_EMPTY_MESSAGES,
  SAVE_PROMPT_LABELS,
  type PlanTemplateScope,
} from "@/lib/cockpit/apply-plan-template";
import type { DoctorRxTemplate } from "@/types/rx-template";
import { Button } from "@/components/ui/button";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { cn } from "@/lib/utils";

const ICON_BTN_CLASS =
  "h-7 w-7 shrink-0 p-0 text-muted-foreground hover:text-foreground";

export interface PlanSectionTemplateButtonProps {
  scope: Exclude<PlanTemplateScope, "plan_full">;
  disabled?: boolean;
}

/**
 * Scoped save / apply for a Plan L1 (advice / follow-up / referral /
 * clinical notes) — mirrors InvestigationsSectionTemplateButton.
 */
export function PlanSectionTemplateButton({
  scope,
  disabled = false,
}: PlanSectionTemplateButtonProps): JSX.Element {
  const { token, state } = useRxForm();
  const addFromTemplate = useAddFromTemplate();
  const { saving, saveTemplate, sameNameDialog } = useSaveRxTemplate(token);
  const [open, setOpen] = useState(false);

  const handleApply = (template: DoctorRxTemplate) => {
    addFromTemplate(scope, template, (fields) => addPlanTemplate(scope, template, fields));
  };

  const handleSaveCurrent = async () => {
    if (!planScopeHasContent(scope, state.fields)) {
      window.alert(SAVE_EMPTY_MESSAGES[scope]);
      return;
    }

    await saveTemplate({
      payload: buildPlanTemplateSavePayload(scope, state.fields),
      promptText: `${SAVE_PROMPT_LABELS[scope]} — enter a short name:`,
      nameSeed: defaultPlanSaveName(scope, state.fields),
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
              data-testid={`plan-section-template-save-${scope}`}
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
              data-testid={`plan-section-template-${scope}`}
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
        scope={scope}
        onApply={handleApply}
      />
      {sameNameDialog}
    </>
  );
}

export interface PlanWholeTemplateButtonProps {
  disabled?: boolean;
  /** Parent adds the whole plan, because it owns the medicine row ids. */
  onApplyTemplate: (template: DoctorRxTemplate) => void;
}

/**
 * Whole-Plan ("Templates") button — save/apply `plan_full` (investigations +
 * medicines + advice + follow-up + referral + clinical notes).
 */
export function PlanWholeTemplateButton({
  disabled = false,
  onApplyTemplate,
}: PlanWholeTemplateButtonProps): JSX.Element {
  const { token, state } = useRxForm();
  const { saving, saveTemplate, sameNameDialog } = useSaveRxTemplate(token);
  const [open, setOpen] = useState(false);

  const handleSaveCurrent = async () => {
    if (!planScopeHasContent("plan_full", state.fields)) {
      window.alert(SAVE_EMPTY_MESSAGES.plan_full);
      return;
    }

    await saveTemplate({
      payload: buildPlanTemplateSavePayload("plan_full", state.fields),
      promptText: `${SAVE_PROMPT_LABELS.plan_full} — enter a short name:`,
      nameSeed: defaultPlanSaveName("plan_full", state.fields),
    });
  };

  const busy = disabled || saving;

  return (
    <>
      <IconTooltipGroup>
        <span className="inline-flex items-center gap-0.5">
          <IconTooltip label="Save plan as template">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              className={cn(ICON_BTN_CLASS)}
              data-testid="plan-template-save-trigger"
              aria-label="Save plan as template"
              onClick={() => void handleSaveCurrent()}
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </IconTooltip>
          <IconTooltip label="Plan templates">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              className={cn(ICON_BTN_CLASS)}
              data-testid="plan-template-trigger"
              aria-label="Plan templates"
              onClick={() => setOpen(true)}
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </IconTooltip>
        </span>
      </IconTooltipGroup>

      <TemplateNoticeLine scope="plan_full" inline />

      <TemplatePicker
        open={open}
        onClose={() => setOpen(false)}
        token={token}
        variant="subjective"
        scope="plan_full"
        onApply={onApplyTemplate}
      />
      {sameNameDialog}
    </>
  );
}
