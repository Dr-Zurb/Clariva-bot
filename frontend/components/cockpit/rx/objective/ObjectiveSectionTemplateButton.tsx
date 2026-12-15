"use client";

import { useState } from "react";
import { BookmarkPlus, LayoutTemplate } from "lucide-react";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import TemplatePicker from "@/components/ehr/TemplatePicker";
import { useSaveRxTemplate } from "@/components/cockpit/rx/templates/useSaveRxTemplate";
import { TemplateNoticeLine } from "@/components/cockpit/rx/templates/TemplateNoticeLine";
import { useAddFromTemplate } from "@/hooks/useAddFromTemplate";
import {
  addObjectiveTemplate,
  buildObjectiveCustomBlockTemplateSavePayload,
  buildObjectiveTemplateSavePayload,
  defaultObjectiveSaveName,
  objectiveScopeHasContent,
  type FormStateObjectiveTemplateScope,
} from "@/lib/cockpit/apply-objective-template";
import type { DoctorRxTemplate } from "@/types/rx-template";
import { Button } from "@/components/ui/button";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { cn } from "@/lib/utils";

const ICON_BTN_CLASS =
  "h-7 w-7 shrink-0 p-0 text-muted-foreground hover:text-foreground";

const SAVE_EMPTY_MESSAGES: Record<FormStateObjectiveTemplateScope, string> = {
  vitals: "Enter at least one vital before saving a template.",
  exam_systemic: "Record structured exam findings before saving a template.",
  exam_general: "Record general exam findings before saving a template.",
  exam_cvs: "Record cardiovascular exam findings before saving a template.",
  exam_resp: "Record respiratory exam findings before saving a template.",
  exam_abd: "Record abdominal exam findings before saving a template.",
  exam_cns: "Record neurological exam findings before saving a template.",
  exam_additional_notes: "Add examination additional notes before saving a template.",
  objective_notes: "Add objective notes before saving a template.",
  test_results: "Add a result row before saving a template.",
  point_of_care: "Add a point-of-care result row before saving a template.",
  objective_custom_block: "Add section notes or sub-sections before saving a template.",
  objective_full:
    "Add exam findings, tests or a custom section before saving a template. Vitals are saved from their own section.",
};

const SAVE_PROMPT_LABELS: Record<FormStateObjectiveTemplateScope, string> = {
  vitals: "Save current vitals as template",
  exam_systemic: "Save current structured exam as template",
  exam_general: "Save current general exam as template",
  exam_cvs: "Save current cardiovascular exam as template",
  exam_resp: "Save current respiratory exam as template",
  exam_abd: "Save current abdominal exam as template",
  exam_cns: "Save current neurological exam as template",
  exam_additional_notes: "Save current examination additional notes as template",
  objective_notes: "Save current objective notes as template",
  test_results: "Save current reports as template",
  point_of_care: "Save current point-of-care results as template",
  objective_custom_block: "Save current custom section as template",
  objective_full: "Save current objective as template",
};

export interface ObjectiveSectionTemplateButtonProps {
  scope: Exclude<FormStateObjectiveTemplateScope, "objective_custom_block">;
  disabled?: boolean;
}

export function ObjectiveSectionTemplateButton({
  scope,
  disabled = false,
}: ObjectiveSectionTemplateButtonProps) {
  const { token, state } = useRxForm();
  const addFromTemplate = useAddFromTemplate();
  const { saving, saveTemplate, sameNameDialog } = useSaveRxTemplate(token);
  const [open, setOpen] = useState(false);

  const handleApply = (template: DoctorRxTemplate) => {
    addFromTemplate(scope, template, (fields) =>
      addObjectiveTemplate(scope, template, fields),
    );
  };

  const handleSaveCurrent = async () => {
    if (!objectiveScopeHasContent(scope, state.fields)) {
      window.alert(SAVE_EMPTY_MESSAGES[scope]);
      return;
    }

    await saveTemplate({
      payload: buildObjectiveTemplateSavePayload(scope, state.fields),
      promptText: `${SAVE_PROMPT_LABELS[scope]} — enter a short name:`,
      nameSeed: defaultObjectiveSaveName(scope, state.fields),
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
              data-testid={`objective-section-template-save-${scope}`}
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
              data-testid={`objective-section-template-${scope}`}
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
        variant="objective"
        scope={scope}
        onApply={handleApply}
      />
      {sameNameDialog}
    </>
  );
}

export interface ObjectiveWholeTemplateButtonProps {
  disabled?: boolean;
}

/**
 * obj-19: the whole-objective ("Templates") button. Composes obj-17's per-scope
 * save/apply for `objective_full` (exam + tests + custom sections, never vitals)
 * with one result summary. Form-state only — no server step, so there is no
 * partial-failure branch (mirrors subj-18).
 */
export function ObjectiveWholeTemplateButton({
  disabled = false,
}: ObjectiveWholeTemplateButtonProps) {
  const { token, state } = useRxForm();
  const addFromTemplate = useAddFromTemplate();
  const { saving, saveTemplate, sameNameDialog } = useSaveRxTemplate(token);
  const [open, setOpen] = useState(false);

  const handleApply = (template: DoctorRxTemplate) => {
    addFromTemplate("objective_full", template, (fields) =>
      addObjectiveTemplate("objective_full", template, fields),
    );
  };

  const handleSaveCurrent = async () => {
    if (!objectiveScopeHasContent("objective_full", state.fields)) {
      window.alert(SAVE_EMPTY_MESSAGES.objective_full);
      return;
    }

    await saveTemplate({
      payload: buildObjectiveTemplateSavePayload("objective_full", state.fields),
      promptText: `${SAVE_PROMPT_LABELS.objective_full} — enter a short name:`,
      nameSeed: defaultObjectiveSaveName("objective_full", state.fields),
    });
  };

  return (
    <>
      <IconTooltipGroup>
        <span className="inline-flex items-center gap-0.5">
          <IconTooltip label="Save current objective as template">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || saving}
              className={cn(ICON_BTN_CLASS)}
              data-testid="objective-template-save-trigger"
              aria-label="Save current objective as template"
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
              data-testid="objective-template-trigger"
              aria-label="Templates"
              onClick={() => setOpen(true)}
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </IconTooltip>
        </span>
      </IconTooltipGroup>

      <TemplateNoticeLine scope="objective_full" inline />

      <TemplatePicker
        open={open}
        onClose={() => setOpen(false)}
        token={token}
        variant="objective"
        scope="objective_full"
        onApply={handleApply}
      />
      {sameNameDialog}
    </>
  );
}

export interface ObjectiveCustomSectionTemplateButtonProps {
  sectionId: string;
  sectionTitle?: string;
  disabled?: boolean;
}

export function ObjectiveCustomSectionTemplateButton({
  sectionId,
  sectionTitle = "",
  disabled = false,
}: ObjectiveCustomSectionTemplateButtonProps) {
  const { token, state } = useRxForm();
  const addFromTemplate = useAddFromTemplate();
  const { saving, saveTemplate, sameNameDialog } = useSaveRxTemplate(token);
  const [open, setOpen] = useState(false);
  const scope = "objective_custom_block";

  const handleApply = (template: DoctorRxTemplate) => {
    addFromTemplate(
      scope,
      template,
      (fields) => addObjectiveTemplate(scope, template, fields, { sectionId }),
      { sectionId },
    );
  };

  const handleSaveCurrent = async () => {
    const payload = buildObjectiveCustomBlockTemplateSavePayload(sectionId, state.fields);
    if (!payload) {
      window.alert(SAVE_EMPTY_MESSAGES.objective_custom_block);
      return;
    }

    await saveTemplate({
      payload,
      promptText: `${SAVE_PROMPT_LABELS.objective_custom_block} — enter a short name:`,
      nameSeed:
        defaultObjectiveSaveName(scope, state.fields, { sectionId, sectionTitle }) ||
        "Custom section",
    });
  };

  return (
    <>
      <IconTooltipGroup>
        <span className="inline-flex items-center gap-0.5">
          <IconTooltip label="Save custom section as template">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || saving}
              className={cn(ICON_BTN_CLASS)}
              data-testid={`objective-custom-section-template-save-${sectionId}`}
              aria-label="Save custom section as template"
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
              data-testid={`objective-custom-section-template-${sectionId}`}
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
        variant="objective"
        scope="objective_custom_block"
        priorityCustomSectionId={sectionId}
        onApply={handleApply}
      />
      {sameNameDialog}
    </>
  );
}
