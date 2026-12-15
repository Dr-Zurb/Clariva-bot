"use client";

/**
 * prescribe-pad: the Rx pad's two template buttons, as each SOAP tab has for
 * its own part. Here a template is the whole visit (`visit_full`): Subjective,
 * Objective, Assessment and Plan in one row, saved and applied in one go
 * (owner's choice, 6 Dec 2026). Each part builds and applies its own share
 * (`prescribe-page-bulk`), so a part fills exactly as its tab template would.
 */

import { useState } from "react";
import { BookmarkPlus, LayoutTemplate } from "lucide-react";
import TemplatePicker from "@/components/ehr/TemplatePicker";
import { Button } from "@/components/ui/button";
import { IconTooltip, IconTooltipGroup } from "@/components/ui/icon-tooltip";
import { SOAP_TAB_CHROME_ICON_BTN_CLASS } from "@/components/cockpit/rx/SoapTabChromeActions";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { TemplateNoticeLine } from "@/components/cockpit/rx/templates/TemplateNoticeLine";
import { useSaveRxTemplate } from "@/components/cockpit/rx/templates/useSaveRxTemplate";
import type { PrescribePageBulk } from "@/components/cockpit/rx/prescribe/prescribe-page-bulk";
import { showTemplateNotice } from "@/hooks/useAddFromTemplate";
import { cn } from "@/lib/utils";
import type { DoctorRxTemplate } from "@/types/rx-template";

export const RX_PAD_TEMPLATE_EMPTY_MESSAGE =
  "Write something besides vitals before saving the visit as a template.";

export const RX_PAD_TEMPLATE_SAVE_FAILED_MESSAGE =
  "Could not save the Rx pad template. Nothing was saved; try again.";

export function PrescribeVisitTemplateButtons({
  token,
  bulk,
  disabled = false,
}: {
  token: string;
  bulk: Pick<PrescribePageBulk, "visitTemplatePayload" | "applyVisitTemplate">;
  disabled?: boolean;
}): JSX.Element {
  const { appointmentId } = useRxForm();
  const [open, setOpen] = useState(false);
  const { saving, saveTemplate, sameNameDialog } = useSaveRxTemplate(token);
  const [applying, setApplying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSave = async () => {
    const payload = bulk.visitTemplatePayload();
    if (!payload) {
      window.alert(RX_PAD_TEMPLATE_EMPTY_MESSAGE);
      return;
    }
    setNotice(null);
    const saved = await saveTemplate({
      payload,
      promptText: "Save the whole visit as a template — enter a short name:",
      nameSeed: "",
      // The server's own message names internal values; say it plainly.
      failedMessage: RX_PAD_TEMPLATE_SAVE_FAILED_MESSAGE,
    });
    if (saved) setNotice("Rx pad template saved");
  };

  const handleApply = async (template: DoctorRxTemplate) => {
    setApplying(true);
    setNotice(null);
    try {
      showTemplateNotice({
        visitId: appointmentId,
        scope: "visit_full",
        templateName: template.name,
        result: await bulk.applyVisitTemplate(template),
      });
    } finally {
      setApplying(false);
    }
  };

  const busy = disabled || saving || applying;

  return (
    <>
      {notice ? (
        <span
          className="truncate text-xs text-muted-foreground"
          role="status"
          data-testid="prescribe-page-template-notice"
        >
          {notice}
        </span>
      ) : null}
      <TemplateNoticeLine scope="visit_full" inline />
      <IconTooltipGroup>
        <span className="inline-flex items-center gap-0.5">
          <IconTooltip label="Save the whole visit as a template">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              className={cn(SOAP_TAB_CHROME_ICON_BTN_CLASS)}
              data-testid="prescribe-page-template-save"
              aria-label="Save the whole visit as a template"
              onClick={() => void handleSave()}
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </IconTooltip>
          <IconTooltip label={applying ? "Adding…" : "Rx pad templates"}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              className={cn(SOAP_TAB_CHROME_ICON_BTN_CLASS)}
              data-testid="prescribe-page-templates"
              aria-label={applying ? "Adding template…" : "Rx pad templates"}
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
        scope="visit_full"
        onApply={handleApply}
      />
      {sameNameDialog}
    </>
  );
}
