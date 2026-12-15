"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  scrollExamSystemCardIntoView,
  scrollObjectiveExamSectionToTop,
} from "@/lib/cockpit/exam-card-scroll";
import { ExamCaptureBar } from "@/components/cockpit/rx/inputs/ExamCaptureBar";
import { ExamCardsMenu } from "@/components/cockpit/rx/inputs/ExamCardsMenu";
import { ExamSystemCard } from "@/components/cockpit/rx/inputs/ExamSystemCard";
import { useExamCards } from "@/components/cockpit/rx/inputs/useExamCards";
import { ClearAllConfirmDialog } from "@/components/cockpit/rx/ClearAllConfirmDialog";
import { SoapTabExpandCollapseClearButtons } from "@/components/cockpit/rx/SoapTabChromeActions";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { LastVisitExamStrip } from "@/components/cockpit/rx/last-visit/LastVisitParchiStrips";
import { RX_FIELD_LABEL_CLASS } from "@/components/cockpit/rx/sections/field-styles";
import { ALL_EXAM_CARDS, stepExamCard } from "@/lib/cockpit/exam-cards-page";
import { EXAM_ADDITIONAL_NOTES_SYSTEM, resolveExamSystem } from "@/lib/cockpit/exam-schema";
import type { ExamSystemFinding } from "@/types/prescription";
import { TooltipProvider } from "@/components/ui/tooltip";

export interface ExamSystemListProps {
  disabled?: boolean;
}

function findExamFinding(
  examFindings: ExamSystemFinding[],
  systemId: string,
): ExamSystemFinding | undefined {
  return examFindings.find((f) => f.systemId === systemId);
}

export function ExamSystemList({ disabled = false }: ExamSystemListProps) {
  const { state, dispatch, focusExamSystemRequest } = useRxForm();
  const examFindings = state.fields.examFindings;
  const { kept, specialty, save, saveFailed, retrySave } = useExamCards();
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());
  /** Cards the doctor added for this visit only. */
  const [addedIds, setAddedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState("");
  const cardsButtonRef = useRef<HTMLButtonElement | null>(null);
  const writtenIds = useMemo(
    () => new Set(examFindings.map((finding) => finding.systemId)),
    [examFindings],
  );
  /**
   * The cards that can be normal or abnormal, so not Additional notes. A card
   * the doctor does not keep is below theirs while it has something written,
   * was added for this visit, or is open.
   */
  const examined = useMemo(() => {
    const others = ALL_EXAM_CARDS.filter(
      ({ systemId: id }) =>
        !kept.includes(id) && (writtenIds.has(id) || addedIds.has(id) || openIds.has(id)),
    );
    return [...kept.map(resolveExamSystem), ...others];
  }, [addedIds, kept, openIds, writtenIds]);
  const systems = useMemo(() => [...examined, EXAM_ADDITIONAL_NOTES_SYSTEM], [examined]);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  // Accordion: manual open keeps one system card expanded; expand/collapse-all are
  // bulk survey/reset. Open → glide under the Examination sticky header; close →
  // re-anchor unless already above the sticky line. Bulk actions do not scroll.
  const setOpen = useCallback((systemId: string, open: boolean) => {
    setOpenIds((prev) => {
      if (open) return new Set([systemId]);
      const next = new Set(prev);
      next.delete(systemId);
      return next;
    });
    if (open) scrollExamSystemCardIntoView(systemId);
    else scrollObjectiveExamSectionToTop();
  }, []);

  // External request (e.g. a Vitals shortcut) to open + scroll a system card.
  useEffect(() => {
    if (!focusExamSystemRequest) return;
    const { systemId } = focusExamSystemRequest;
    const known = [...ALL_EXAM_CARDS, EXAM_ADDITIONAL_NOTES_SYSTEM];
    if (!known.some((system) => system.systemId === systemId)) return;
    setOpen(systemId, true);
  }, [focusExamSystemRequest, setOpen]);

  /** An empty card the doctor does not keep leaves the page when it is closed. */
  function closeCard(systemId: string) {
    setOpen(systemId, false);
    const stays =
      kept.includes(systemId) || addedIds.has(systemId) || writtenIds.has(systemId);
    if (stays || systemId === EXAM_ADDITIONAL_NOTES_SYSTEM.systemId) return;
    requestAnimationFrame(() => cardsButtonRef.current?.focus({ preventScroll: true }));
  }

  function setAddedForVisit(systemId: string, added: boolean) {
    setAddedIds((prev) => {
      const next = new Set(prev);
      if (added) next.add(systemId);
      else next.delete(systemId);
      return next;
    });
  }

  function saveCards(next: readonly string[], said: string) {
    save([...next]);
    setAnnouncement(said);
  }

  const nameOf = (systemId: string) => resolveExamSystem(systemId).label;

  function stepCard(systemId: string, direction: "up" | "down") {
    const next = stepExamCard(kept, systemId, direction);
    if (!next) return;
    saveCards(
      next,
      `${nameOf(systemId)} moved to place ${next.indexOf(systemId) + 1} of ${next.length}.`,
    );
  }

  function hideCard(systemId: string) {
    if (kept.length === 1) return;
    setOpen(systemId, false);
    saveCards(
      kept.filter((id) => id !== systemId),
      writtenIds.has(systemId)
        ? `${nameOf(systemId)} hidden. It stays on this visit's page because something is written.`
        : `${nameOf(systemId)} hidden.`,
    );
  }

  function keepCard(systemId: string) {
    setAddedForVisit(systemId, false);
    saveCards([...kept, systemId], `${nameOf(systemId)} added to your page.`);
  }

  function addCardForVisit(systemId: string) {
    setAddedForVisit(systemId, true);
    setOpen(systemId, true);
    setAnnouncement(`${nameOf(systemId)} added for this visit.`);
  }

  function removeCardFromVisit(systemId: string) {
    setAddedForVisit(systemId, false);
    setOpen(systemId, false);
    setAnnouncement(`${nameOf(systemId)} removed.`);
  }

  function goToCard(systemId: string) {
    scrollExamSystemCardIntoView(systemId);
    document
      .querySelector<HTMLButtonElement>(`[data-testid="exam-toggle-${systemId}"]`)
      ?.focus({ preventScroll: true });
  }

  function expandAll() {
    setOpenIds(new Set(systems.map((s) => s.systemId)));
  }

  function collapseAll() {
    setOpenIds(new Set());
  }

  function markAllNormal() {
    if (disabled) return;
    dispatch({
      type: "MARK_ALL_EXAM_NORMAL",
      systemIds: examined.map((system) => system.systemId),
    });
    collapseAll();
  }

  function confirmClearAllExam() {
    if (disabled) return;
    dispatch({ type: "SET_EXAM_FINDINGS", examFindings: [] });
    collapseAll();
    setClearConfirmOpen(false);
  }

  const counts = useMemo(() => {
    let normal = 0;
    let abnormal = 0;
    for (const { systemId } of examined) {
      const finding = findExamFinding(examFindings, systemId);
      if (finding?.status === "normal") normal += 1;
      else if (finding?.status === "abnormal") abnormal += 1;
    }
    const notExamined = examined.length - normal - abnormal;
    return { normal, abnormal, notExamined };
  }, [examFindings, examined]);

  const hasDocumentedExam =
    counts.normal + counts.abnormal > 0 ||
    Boolean(findExamFinding(examFindings, "additional_notes")?.notes?.trim());

  const summaryLabel = `${counts.normal} normal · ${counts.abnormal} abnormal · ${counts.notExamined} not examined`;

  return (
    <TooltipProvider delayDuration={300}>
      <div className="space-y-2" data-testid="exam-system-list">
      <LastVisitExamStrip disabled={disabled} />
      {disabled ? null : (
        <ExamCaptureBar keptCards={kept} onOpenSystem={(systemId) => setOpen(systemId, true)} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className={RX_FIELD_LABEL_CLASS}>Structured examination</span>
          <span
            className="text-[11px] text-muted-foreground"
            data-testid="exam-summary-counts"
          >
            {summaryLabel}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <SoapTabExpandCollapseClearButtons
            expandTestId="exam-expand-all"
            collapseTestId="exam-collapse-all"
            clearTestId="exam-clear-all"
            onExpandAll={expandAll}
            onCollapseAll={collapseAll}
            onClearAll={() => setClearConfirmOpen(true)}
            clearDisabled={disabled || !hasDocumentedExam}
          />
          {disabled ? null : (
            <ExamCardsMenu
              kept={kept}
              added={addedIds}
              written={writtenIds}
              specialty={specialty}
              onStep={stepCard}
              onHide={hideCard}
              onKeep={keepCard}
              onAddForVisit={addCardForVisit}
              onRemoveFromVisit={removeCardFromVisit}
              onReset={() => saveCards([], "Your page is back to its starting cards.")}
              onGoToCard={goToCard}
              saveFailed={saveFailed}
              onRetrySave={retrySave}
              triggerRef={cardsButtonRef}
            />
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={markAllNormal}
            className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/60 hover:bg-muted/40 disabled:opacity-50"
            data-testid="exam-mark-all-normal"
          >
            Mark entire exam normal
          </button>
        </div>
      </div>
      <div className="space-y-2">
        {systems.map((definition) => (
          <ExamSystemCard
            key={definition.systemId}
            definition={definition}
            finding={findExamFinding(examFindings, definition.systemId)}
            disabled={disabled}
            open={openIds.has(definition.systemId)}
            isForVisitOnly={addedIds.has(definition.systemId)}
            onOpenChange={(open) =>
              open ? setOpen(definition.systemId, true) : closeCard(definition.systemId)
            }
          />
        ))}
      </div>
      <p className="sr-only" aria-live="polite" data-testid="exam-cards-announcement">
        {announcement}
      </p>
      <ClearAllConfirmDialog
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title="Clear all examination findings?"
        descriptionLead="This will reset every system to not examined."
        bullets={[
          "Normal and abnormal findings",
          "Per-system notes and finding details",
          "Additional notes",
        ]}
        testId="exam-clear-all-dialog"
        onConfirm={confirmClearAllExam}
      />
      </div>
    </TooltipProvider>
  );
}
