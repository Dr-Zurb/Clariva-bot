"use client";

import { useCallback, useState } from "react";
import { Plus, X } from "lucide-react";
import { HandoutIcon } from "@/components/handouts/HandoutIcon";
import { useHandoutViewer } from "@/components/handouts/useHandoutViewer";
import { PrescriptionMediaStrip } from "@/components/cockpit/rx/media/PrescriptionMediaStrip";
import { useVisitHandouts } from "@/components/cockpit/rx/plan/useVisitHandouts";
import { VisitHandoutsDialog } from "@/components/cockpit/rx/plan/VisitHandoutsDialog";
import {
  ADVICE_ATTACHMENT_CATEGORY,
  ADVICE_HANDOUT_ALLOWED_MIME,
  ADVICE_HANDOUT_MAX_FILES,
  ADVICE_HANDOUT_MAX_FILE_SIZE_MB,
  filterAdviceAttachments,
} from "@/lib/cockpit/advice-media";
import { handoutKindLine } from "@/lib/handouts";
import type { PrescriptionHandout } from "@/types/handout";
import type { PrescriptionAttachment } from "@/types/prescription";

export interface AdviceHandoutsStripProps {
  disabled?: boolean;
}

function noteFor(handout: PrescriptionHandout): string | null {
  if (handout.hiddenFromPatients) return "You have hidden this guide from patients.";
  if (handout.replacedSince) return "Replaced since this visit. Patients see the new file.";
  return null;
}

/**
 * Plan Advice handouts. Two kinds, kept apart on purpose:
 * - Library guides (`prescription_handouts`), printed as a QR code.
 * - Files for this patient only (`prescription_attachments` with an `advice/`
 *   path segment), on the private prescription link and never on the QR page.
 */
export function AdviceHandoutsStrip({ disabled = false }: AdviceHandoutsStripProps) {
  const visit = useVisitHandouts();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filterAttachments = useCallback(
    (attachments: readonly PrescriptionAttachment[]) =>
      filterAdviceAttachments(attachments),
    [],
  );

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    }
  }

  const { guides } = visit;
  const { open, viewer } = useHandoutViewer(
    visit.openUrl,
    guides.some((handout) => handout.kind === "pdf"),
  );
  const openGuide = (handoutId: string) =>
    run(() =>
      open(
        handoutId,
        guides.map((guide) => ({ ...guide, id: guide.handoutId })),
      ),
    );
  const message =
    error ?? (visit.guidesFailed ? "The guides on this visit could not be loaded." : null);

  const topItems =
    guides.length > 0 || message ? (
      <>
        {guides.length > 0 ? (
          <ul className="space-y-1" aria-label="Library guides for patient">
            {guides.map((handout) => (
              <li
                key={handout.handoutId}
                className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2 py-1.5"
                data-testid="advice-handouts-guide"
              >
                <HandoutIcon
                  kind={handout.kind}
                  className="h-4 w-4 shrink-0 text-muted-foreground"
                />
                <button
                  type="button"
                  className="min-w-0 flex-1 rounded-sm text-left hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Open ${handout.title}`}
                  onClick={() => void openGuide(handout.handoutId)}
                >
                  <span className="block break-words text-sm text-foreground">{handout.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {noteFor(handout) ?? handoutKindLine(handout)}
                  </span>
                </button>
                {disabled ? null : (
                  <button
                    type="button"
                    className="rounded-full p-1 text-muted-foreground hover:text-destructive focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Remove ${handout.title}`}
                    onClick={() => void run(() => visit.takeBack(handout.handoutId))}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : null}
        {message ? (
          <p role="alert" className="text-xs text-destructive">
            {message}
          </p>
        ) : null}
      </>
    ) : null;

  return (
    <>
      <PrescriptionMediaStrip
        disabled={disabled}
        category={ADVICE_ATTACHMENT_CATEGORY}
        filterAttachments={filterAttachments}
        allowedMime={ADVICE_HANDOUT_ALLOWED_MIME}
        maxFiles={ADVICE_HANDOUT_MAX_FILES}
        maxFileSizeMb={ADVICE_HANDOUT_MAX_FILE_SIZE_MB}
        variant="full"
        testIdBase="advice-handouts"
        sectionLabel="Handouts"
        addLabel="Add handout"
        addAriaLabel="Add advice handout"
        listAriaLabel="Advice handouts for patient"
        emptyMessage="No handouts yet. Add a guide from your library, or a file for this patient."
        emptyMessageDisabled="No handouts attached."
        noShellMessage="Handouts are available in the consultation cockpit."
        allowAdd={false}
        headerActions={
          disabled ? null : (
            <>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-xs font-medium text-foreground hover:border-primary/60 hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                disabled={!visit.canChange}
                onClick={() => setPickerOpen(true)}
                data-testid="advice-handouts-add"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Add handout
              </button>
              <VisitHandoutsDialog open={pickerOpen} onOpenChange={setPickerOpen} />
            </>
          )
        }
        topItems={topItems}
      />
      {viewer}
    </>
  );
}
