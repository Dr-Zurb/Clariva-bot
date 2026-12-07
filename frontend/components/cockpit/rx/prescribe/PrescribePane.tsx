"use client";

/**
 * PrescribePane — the Prescribe page (prescribe-pad · pad-04).
 *
 * One scroll with the doctor's own order and hidden list (pad-07), or the
 * PP-3 sections in the PP-3 order when nothing is saved. Every section is the
 * one its SOAP tab shows: each tab is mounted once here in placed mode and
 * portals its sections into this page's slots (FRONTEND_RECIPES F8). Plan is
 * placed through the visit form (`RxWorkspace` → `PrescriptionForm`), which
 * keeps the medicine rows, the checks, templates, preview and Send.
 *
 * Never mounted together with the SOAP tabs (PP-2): `pad-05` offers either
 * this tab or the four SOAP tabs, by mode.
 *
 * Reads RxFormContext from the lifted provider in PatientProfilePage.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { ClinicalAiRecordBar } from "@/components/clinical-ai/ClinicalAiRecordBar";
import { ChartChangeList } from "@/components/clinical-ai/ChartChangeList";
import RxWorkspace from "@/components/consultation/cockpit/RxWorkspace";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { usePrescriptionFormShell } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { useRxSectionLock } from "@/components/cockpit/rx/useRxLock";
import { SubjectiveSection } from "@/components/cockpit/rx/sections/SubjectiveSection";
import { ObjectiveSection } from "@/components/cockpit/rx/sections/ObjectiveSection";
import { AssessmentSection } from "@/components/cockpit/rx/sections/AssessmentSection";
import { SoapSectionListSkeleton } from "@/components/cockpit/rx/sections/section-chrome";
import {
  SectionPlacementProvider,
  SectionSlot,
} from "@/components/cockpit/rx/placement/SectionPlacement";
import {
  isPrescribeCustomSection,
  placedIdsByTab,
  prescribeCustomSections,
  prescribeSectionHasVisitContent,
  prescribeSectionName,
  prescribeSectionTitle,
  type PrescribeCustomSection,
} from "@/lib/cockpit/prescribe-page";
import {
  registerRxHiddenSource,
  type RxHiddenTarget,
} from "@/components/cockpit/rx/command-bar/rx-hidden-set";
import { PRESCRIBE_ALL_SECTIONS } from "@/lib/cockpit/prescribe-page-order";

import { resolveSectionDropIntent } from "@/lib/cockpit/section-drag";
import type { PrescribeSectionName } from "@/types/doctor-settings";
import { usePrescribePageArrange } from "@/components/cockpit/rx/prescribe/usePrescribePageArrange";
import { PrescribeSectionsMenu } from "@/components/cockpit/rx/prescribe/PrescribeSectionsMenu";
import {
  PRESCRIBE_PAGE_PART_LABEL,
  PrescribePageBulkProvider,
  usePrescribePageBulkRegistry,
} from "@/components/cockpit/rx/prescribe/prescribe-page-bulk";
import { SoapTabExpandCollapseClearButtons } from "@/components/cockpit/rx/SoapTabChromeActions";
import { ClearAllConfirmDialog } from "@/components/cockpit/rx/ClearAllConfirmDialog";
import { PrescribeVisitTemplateButtons } from "@/components/cockpit/rx/prescribe/PrescribeVisitTemplateButtons";
import {
  PrescribeNewCustomSection,
  newCustomSectionGroupLabel,
} from "@/components/cockpit/rx/prescribe/PrescribeNewCustomSection";
import type { PlacementTab } from "@/components/cockpit/rx/placement/SectionPlacement";
import {
  CUSTOM_SUBSECTIONS_MAX,
  createEmptyCustomSubsection,
} from "@/lib/cockpit/custom-subsections";
import { showPrescribeSection } from "@/lib/cockpit/prescribe-page-order";
import type { CockpitState } from "@/lib/patient-profile/state";
import type { Appointment } from "@/types/appointment";

/** Every AI chart change the four tabs list at their tops, in one place. */
const PAGE_CHART_CHANGE_SECTIONS = [
  "complaints",
  "vitals",
  "examination",
  "diagnoses",
  "investigations",
  "medicines",
  "advice",
  "followUp",
  "referral",
  "clinicalNotes",
] as const;

export interface PrescribePaneProps {
  appointment: Appointment;
  token: string;
  state: CockpitState;
  onRxSent?: () => void;
  onFinishVisit?: () => void;
  onMedicineCountChange?: (count: number) => void;
}

export default function PrescribePane({
  appointment,
  token,
  state,
  onRxSent,
  onFinishVisit,
  onMedicineCountChange,
}: PrescribePaneProps): JSX.Element {
  const patientId = appointment.patient_id ?? null;
  const hasChart = patientId != null;
  const { contentLocked } = useRxSectionLock();
  const { state: formState, dispatch } = useRxForm();
  const shell = usePrescriptionFormShell();
  // pad-07: the page's own lists. `null` until the settings read answers;
  // `undefined` for a shell without them (the page then uses PP-3).
  const pageSettings = shell?.prescribePageSettings;
  // The placeholder holds until the visit and the page's lists are both in,
  // so sections never rearrange after they appear (pad-07 2.2).
  const visitReady = !(shell?.loading ?? false) && pageSettings !== null;
  const fields = formState.fields;

  // pad-10: the visit's custom sections, all four kinds. Rebuilt only when one
  // is added, removed or renamed, not on every keystroke in its body.
  const customKey = JSON.stringify(
    prescribeCustomSections(fields).map((s) => [s.tab, s.custom.id, s.custom.title]),
  );
  const customSections = useMemo(
    () =>
      (JSON.parse(customKey) as [PrescribeCustomSection["tab"], string, string][]).map(
        ([tab, id, title]): PrescribeCustomSection => ({
          tab,
          sectionId: `custom_block:${id}`,
          custom: { id, title },
        }),
      ),
    [customKey],
  );

  // PP-13 / PA-3: a section that holds something for this visit shows even
  // when hidden or not in the doctor's order. Once shown it stays for this
  // visit, so it never disappears under the doctor's cursor while they clear it.
  const [stickyContent, setStickyContent] = useState<readonly string[]>([]);
  const withContentNow = visitReady
    ? [...PRESCRIBE_ALL_SECTIONS, ...customSections].filter((section) =>
        prescribeSectionHasVisitContent(section, fields),
      ).map(prescribeSectionName)
    : [];
  if (withContentNow.some((name) => !stickyContent.includes(name))) {
    setStickyContent(Array.from(new Set([...stickyContent, ...withContentNow])));
  }

  const withContent = useMemo(() => new Set(stickyContent), [stickyContent]);
  // pad-08: the page's order, and moving a section by drag or keyboard. A
  // visit that can no longer be edited shows no grips (3.1).
  const arrange = usePrescribePageArrange({
    token,
    hasChart,
    withContent,
    customSections,
    canArrange: visitReady && !contentLocked,
  });
  const sections = arrange.page.sections;

  const placed = useMemo(() => placedIdsByTab(sections), [sections]);

  // pad-12: the `/` bar offers "Show <section>" for a built-in section that
  // is off the page, and a jump to one brings it in. Both go through the
  // page's own list (PA-7); a SOAP tab's lists are never touched. Custom
  // sections are not in field search, so they are not offered here.
  // A visit that can no longer be edited offers nothing to show.
  const offPage = arrange.page.offPage;
  const showOnPage = arrange.show;
  const canShowOnPage = visitReady && !contentLocked;
  useEffect(() => {
    if (!canShowOnPage) return;
    const hidden: RxHiddenTarget[] = offPage
      .filter((section) => !isPrescribeCustomSection(section))
      .map((section) => ({
        kind: "section",
        pane: section.tab,
        section: section.sectionId,
        label: prescribeSectionTitle(section),
      }));
    const offNames = new Set(offPage.map(prescribeSectionName));
    return registerRxHiddenSource("prescribe-page", {
      hidden,
      show: (target) => {
        if (target.kind !== "section") return false;
        const name = `${target.pane}:${target.section}` as PrescribeSectionName;
        if (!offNames.has(name)) return false;
        showOnPage(name);
        return true;
      },
    });
  }, [canShowOnPage, offPage, showOnPage]);

  // Drops are read natively on the scroll container: React events from a
  // section's content bubble through its tab's tree (it is portaled), not
  // through this page's slots.
  const scrollRef = useRef<HTMLDivElement>(null);
  const { draggingRef, setDropTarget, move } = arrange;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const slotUnder = (target: EventTarget | null) => {
      const slot = (target as Element | null)?.closest?.("[data-prescribe-slot]");
      return slot instanceof HTMLElement ? slot : null;
    };
    const onDragOver = (e: globalThis.DragEvent) => {
      const from = draggingRef.current;
      if (!from) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
      // 1.5: near the top or bottom of the page, scroll it.
      const box = el.getBoundingClientRect();
      const edge = 56;
      if (e.clientY < box.top + edge) el.scrollTop -= 14;
      else if (e.clientY > box.bottom - edge) el.scrollTop += 14;
      const slot = slotUnder(e.target);
      const name = slot?.dataset.prescribeSlot as PrescribeSectionName | undefined;
      if (!slot || !name || name === from) {
        setDropTarget(null);
        return;
      }
      setDropTarget({ name, intent: resolveSectionDropIntent(e.clientY, slot.getBoundingClientRect()) });
    };
    const onDrop = (e: globalThis.DragEvent) => {
      const from = draggingRef.current;
      if (!from) return;
      e.preventDefault();
      const slot = slotUnder(e.target);
      const name = slot?.dataset.prescribeSlot as PrescribeSectionName | undefined;
      if (slot && name && name !== from) {
        move(from, name, resolveSectionDropIntent(e.clientY, slot.getBoundingClientRect()));
      }
      draggingRef.current = null;
      setDropTarget(null);
    };
    const onDragLeave = (e: globalThis.DragEvent) => {
      if (!el.contains(e.relatedTarget as Node | null)) setDropTarget(null);
    };
    el.addEventListener("dragover", onDragOver);
    el.addEventListener("drop", onDrop);
    el.addEventListener("dragleave", onDragLeave);
    return () => {
      el.removeEventListener("dragover", onDragOver);
      el.removeEventListener("drop", onDrop);
      el.removeEventListener("dragleave", onDragLeave);
    };
  }, [draggingRef, move, setDropTarget]);

  const [menuOpen, setMenuOpen] = useState(false);
  const canArrange = visitReady && !contentLocked;

  // Expand all, Collapse all and Clear all across the page's four parts,
  // as each SOAP tab offers for its own part.
  const { registry: bulkRegistry, bulk } = usePrescribePageBulkRegistry();
  const [clearOpen, setClearOpen] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const clearBullets = useMemo(
    () =>
      // One line per part, in its SOAP tab's own words.
      bulk.clearParts.map(
        ({ part, bullets }) => `${PRESCRIBE_PAGE_PART_LABEL[part]}: ${bullets.join("; ")}`,
      ),
    [bulk.clearParts],
  );
  const confirmClearAll = useCallback(async () => {
    setClearBusy(true);
    try {
      await bulk.clearAll();
      setClearOpen(false);
    } finally {
      setClearBusy(false);
    }
  }, [bulk]);

  // pad-09: a section brought onto the page is scrolled to and its grip
  // focused once the menu closes (Radix calls this after the menu is gone). While the menu is open the page stays put,
  // so the menu (anchored to its button) does not scroll away and the doctor
  // can bring in another.
  const { scrollAfterShow } = arrange;
  const goToShownSection = useCallback((): boolean => {
    const name = scrollAfterShow.current;
    if (!name) return false;
    scrollAfterShow.current = null;
    const slot = scrollRef.current?.querySelector<HTMLElement>(`[data-prescribe-slot="${name}"]`);
    if (!slot) return false;
    slot
      .querySelector<HTMLElement>('[data-testid$="section-drag-handle"]')
      ?.focus({ preventScroll: true });
    slot.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return true;
  }, [scrollAfterShow]);
  const onMenuCloseAutoFocus = useCallback(
    (event: Event) => {
      if (scrollAfterShow.current) {
        event.preventDefault();
        goToShownSection();
      }
    },
    [goToShownSection, scrollAfterShow],
  );

  // After a keyboard move the section's grip keeps focus, even if moving the
  // slot in the page took it away.
  // pad-10 (owner decision 7): a new custom section, in the group the doctor
  // picked. It goes in that group's own list (so its SOAP tab shows it too),
  // joins the page at the bottom, and the cursor goes to its title.
  const customCounts = {
    subjective: fields.customSubsections.length,
    objective: fields.objectiveCustomSections.length,
    assessment: fields.assessmentCustomSections.length,
    plan: fields.planCustomSections.length,
  };
  const fullKey = (Object.keys(customCounts) as PlacementTab[])
    .filter((tab) => customCounts[tab] >= CUSTOM_SUBSECTIONS_MAX)
    .join(",");
  const fullGroups = useMemo(
    () => new Set(fullKey ? (fullKey.split(",") as PlacementTab[]) : []),
    [fullKey],
  );
  const focusNewTitle = useRef<PrescribeSectionName | null>(null);
  const { apply: applyPage, page: arrangedPage } = arrange;
  const createCustomSection = useCallback(
    (tab: PlacementTab) => {
      const section = createEmptyCustomSubsection();
      const type =
        tab === "subjective"
          ? "ADD_CUSTOM_SUBSECTION"
          : tab === "objective"
            ? "ADD_OBJECTIVE_CUSTOM_SECTION"
            : tab === "assessment"
              ? "ADD_ASSESSMENT_CUSTOM_SECTION"
              : "ADD_PLAN_CUSTOM_SECTION";
      dispatch({ type, section });
      const name = `${tab}:custom_block:${section.id}` as PrescribeSectionName;
      focusNewTitle.current = name;
      applyPage(
        showPrescribeSection(arrangedPage.names, name),
        `New ${newCustomSectionGroupLabel(tab)} section added at the bottom of the page.`,
      );
    },
    [applyPage, arrangedPage.names, dispatch],
  );
  useEffect(() => {
    const name = focusNewTitle.current;
    if (!name) return;
    // The section's fields mount a moment after its slot (they are portaled
    // from its tab), so look for the title over a few frames.
    let frames = 0;
    let raf = 0;
    const tryFocus = () => {
      const slot = scrollRef.current?.querySelector<HTMLElement>(
        `[data-prescribe-slot="${name}"]`,
      );
      const title = slot?.querySelector<HTMLInputElement>(
        'input[aria-label="Section title"], [data-testid^="objective-custom-section-title-"]',
      );
      if (title) {
        focusNewTitle.current = null;
        title.focus();
        title.scrollIntoView({ block: "nearest" });
        return;
      }
      // Subjective, Assessment and Plan show the title as text until renamed.
      const rename = slot?.querySelector<HTMLButtonElement>('button[aria-label^="Rename "]');
      if (rename) rename.click();
      if (++frames < 20) raf = window.requestAnimationFrame(tryFocus);
      else focusNewTitle.current = null;
    };
    raf = window.requestAnimationFrame(tryFocus);
    return () => window.cancelAnimationFrame(raf);
  }, [sections]);

  // pad-13: a move from Manage sections keeps focus on the menu's arrow, so
  // the menu stays open for the next move (by touch or keyboard).
  const { step } = arrange;
  const moveFromMenu = useCallback(
    (name: PrescribeSectionName, direction: "up" | "down") =>
      step(name, direction, { keepFocus: true }),
    [step],
  );

  const { focusAfterMove } = arrange;
  useEffect(() => {
    const name = focusAfterMove.current;
    if (!name) return;
    focusAfterMove.current = null;
    const grip = scrollRef.current?.querySelector<HTMLElement>(
      `[data-prescribe-slot="${name}"] [data-testid$="section-drag-handle"]`,
    );
    if (grip && document.activeElement !== grip) grip.focus();
  }, [sections, focusAfterMove]);

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="prescribe-pane">
      {/* Same scroll container as the SOAP panes: pt-0 so nothing paints over
          a sticky section header; overflow-anchor:none so fold tweens own
          scrollTop. pad-13: on a phone the pane already sits inside padding,
          so the page keeps less of its own and the fields get the width. */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-y-contain [overflow-anchor:none] px-1 pb-3 pt-0 sm:px-4"
      >
        {visitReady ? (
          // pad-09: the page's chrome row, where a SOAP tab puts its own.
          <div
            className="flex min-h-9 flex-nowrap items-center justify-end gap-0.5"
            data-testid="prescribe-page-chrome"
          >
            {canArrange ? (
              <PrescribeNewCustomSection fullGroups={fullGroups} onCreate={createCustomSection} />
            ) : null}
            <SoapTabExpandCollapseClearButtons
              expandTestId="prescribe-page-expand-all"
              collapseTestId="prescribe-page-collapse-all"
              clearTestId="prescribe-page-clear-all"
              onExpandAll={bulk.expandAll}
              onCollapseAll={bulk.collapseAll}
              onClearAll={() => setClearOpen(true)}
              clearDisabled={contentLocked || !bulk.hasClearable}
            />
            {!contentLocked ? (
              <PrescribeVisitTemplateButtons token={token} bulk={bulk} />
            ) : null}
            {canArrange ? (
            <PrescribeSectionsMenu
              page={arrange.page}
              withContent={withContent}
              open={menuOpen}
              onOpenChange={setMenuOpen}
              onHide={arrange.hide}
              onShow={arrange.show}
              onMove={moveFromMenu}
              onReset={arrange.reset}
              onCloseAutoFocus={onMenuCloseAutoFocus}
            />
            ) : null}
          </div>
        ) : (
          <div className="h-3" aria-hidden />
        )}
        <ClinicalAiRecordBar token={token} patientId={patientId} />
        <ChartChangeList sections={[...PAGE_CHART_CHANGE_SECTIONS]} />
        <PrescribePageBulkProvider registry={bulkRegistry}>
        <SectionPlacementProvider reorder={arrange.reorderLookup}>
          {/* The visit form: owns the medicine rows, the checks, templates,
              preview and Send. Its own Plan sections are placed below. */}
          <RxWorkspace
            appointmentId={appointment.id}
            patientId={patientId}
            token={token}
            state={state}
            onSent={onRxSent}
            onFinish={onFinishVisit}
            onMedicineCountChange={onMedicineCountChange}
            actionsInFooter
            dxLifted
            safetyLifted
            subjectiveLifted
            objectiveLifted
            entryModeLifted
            photoLifted
            cockpitMode
            planPlacedSectionIds={placed.plan}
          />
          {!visitReady ? (
            <SoapSectionListSkeleton testId="prescribe-page-skeleton" rows={6} />
          ) : null}
          <div
            className="space-y-3"
            aria-label="Rx pad"
            role="region"
            data-testid="prescribe-page-sections"
            hidden={!visitReady}
          >
            {arrange.saveFailed ? (
              <div
                role="alert"
                data-testid="prescribe-page-order-save-failed"
                className="flex items-center gap-1.5 rounded-md border border-amber-300/60 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-300"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                The section order is kept for this visit but was not saved to your account.
                <button
                  type="button"
                  onClick={arrange.retrySave}
                  disabled={arrange.saving}
                  className="ml-auto rounded px-1 font-medium underline underline-offset-2 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                  Retry
                </button>
              </div>
            ) : null}
            {canArrange && sections.length === 0 ? (
              <div
                className="rounded-md border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground"
                data-testid="prescribe-page-all-hidden"
              >
                Every section is hidden.{" "}
                <button
                  type="button"
                  className="font-medium text-foreground underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setMenuOpen(true)}
                >
                  Open Manage sections
                </button>{" "}
                to bring them back.
              </div>
            ) : null}
            {sections.map((section) => {
              const name = prescribeSectionName(section);
              const drop = arrange.dropTarget?.name === name ? arrange.dropTarget.intent : null;
              return (
                <div
                  key={name}
                  className="relative"
                  data-prescribe-slot={name}
                  // pad-13: a screen reader names the section on the way in,
                  // since sections from four tabs share one page.
                  role="group"
                  aria-label={prescribeSectionTitle(section)}
                >
                  {drop === "before" ? (
                    <div
                      className="pointer-events-none absolute -top-2 left-0 right-0 z-10 h-0.5 rounded-full bg-primary"
                      aria-hidden
                    />
                  ) : null}
                  <SectionSlot tab={section.tab} sectionId={section.sectionId} />
                  {drop === "after" ? (
                    <div
                      className="pointer-events-none absolute -bottom-2 left-0 right-0 z-10 h-0.5 rounded-full bg-primary"
                      aria-hidden
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
          <div aria-live="polite" className="sr-only" data-testid="prescribe-page-announcer">
            {arrange.announcement}
          </div>
          <SubjectiveSection
            heading={null}
            disabled={contentLocked}
            patientId={patientId}
            token={token}
            chartMode={contentLocked ? "readonly" : "default"}
            placedSectionIds={placed.subjective}
          />
          <ObjectiveSection
            heading={null}
            disabled={contentLocked}
            placedSectionIds={placed.objective}
          />
          <AssessmentSection
            heading={null}
            disabled={contentLocked}
            placedSectionIds={placed.assessment}
          />
        </SectionPlacementProvider>
        </PrescribePageBulkProvider>
      </div>
      <ClearAllConfirmDialog
        open={clearOpen}
        onOpenChange={(open) => {
          if (!clearBusy) setClearOpen(open);
        }}
        title="Clear the whole Rx pad?"
        descriptionLead="This cannot be undone from this screen. It clears what each SOAP tab's Clear all clears."
        bullets={clearBullets}
        busy={clearBusy}
        testId="prescribe-page-clear-all-dialog"
        onConfirm={confirmClearAll}
      />
    </div>
  );
}
