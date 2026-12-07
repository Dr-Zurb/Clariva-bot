"use client";

/**
 * prescribe-pad (pad-08): arrange the Prescribe page — move a section by drag
 * or from the keyboard, save the new order to the account as the doctor makes
 * it, and say so when the save fails (PA-4). `pad-09` adds hide, show and reset
 * through `apply`.
 *
 * Writes only the page's own lists, never a SOAP tab's (PA-7).
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
} from "react";
import { usePrescriptionFormShell } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import type { PlacedSectionReorder } from "@/components/cockpit/rx/placement/SectionPlacement";
import { clearDoctorSettingsSharedCache } from "@/lib/api/doctor-settings-shared";
import {
  prescribeSectionName,
  prescribeSectionTitle,
  type PrescribeSection,
} from "@/lib/cockpit/prescribe-page";
import {
  hidePrescribeSection,
  movePrescribeSection,
  resetPrescribePage,
  resolvePrescribePage,
  showPrescribeSection,
  savePrescribePageSettings,
  stepPrescribeSection,
  type PrescribePageSections,
  type PrescribePageSettings,
} from "@/lib/cockpit/prescribe-page-order";
import type { PrescribeSectionName } from "@/types/doctor-settings";

/** Same wait as the SOAP tabs' layout autosave, so quick moves save once. */
export const PRESCRIBE_PAGE_SAVE_MS = 400;

export const PRESCRIBE_SECTION_DRAG_MIME = "application/x-prescribe-section";

export type DropTarget = { name: PrescribeSectionName; intent: "before" | "after" };

export interface PrescribePageArrange {
  page: PrescribePageSections;
  /** For `SectionPlacementProvider`; `null` when the page cannot be arranged. */
  reorderLookup: ((key: string) => PlacedSectionReorder | null) | null;
  /** The name being dragged, while a drag is on. */
  draggingRef: React.MutableRefObject<PrescribeSectionName | null>;
  dropTarget: DropTarget | null;
  setDropTarget: (target: DropTarget | null) => void;
  move: (from: PrescribeSectionName, to: PrescribeSectionName, intent: "before" | "after") => void;
  /** Replace the page's lists. */
  apply: (next: PrescribePageSettings, announce?: string) => void;
  /**
   * One place up or down. From a grip, focus follows the section's grip.
   * From the Manage sections arrows (`keepFocus`), focus stays in the menu so
   * it stays open for the next move (pad-13).
   */
  step: (
    name: PrescribeSectionName,
    direction: "up" | "down",
    options?: { keepFocus?: boolean },
  ) => void;
  /** pad-09: hide a section, bring one onto the page, back to the default. */
  hide: (name: PrescribeSectionName) => void;
  show: (name: PrescribeSectionName) => void;
  reset: () => void;
  /** The section just brought in, for the page to scroll to. */
  scrollAfterShow: React.MutableRefObject<PrescribeSectionName | null>;
  saveFailed: boolean;
  saving: boolean;
  retrySave: () => void;
  /** For a polite live region: the last move, in words. */
  announcement: string;
  /** The section whose grip should keep focus after a keyboard move. */
  focusAfterMove: React.MutableRefObject<PrescribeSectionName | null>;
}

export function usePrescribePageArrange({
  token,
  hasChart,
  withContent,
  customSections,
  canArrange,
}: {
  token: string;
  hasChart: boolean;
  withContent: ReadonlySet<string>;
  /** The visit's custom sections (pad-10); keep the array stable between renders. */
  customSections?: readonly PrescribeSection[];
  /** False while loading or when the visit can no longer be edited (3.1). */
  canArrange: boolean;
}): PrescribePageArrange {
  const shell = usePrescriptionFormShell();
  // The lists live in the visit shell (read once with the per-tab settings).
  // Without one, the page keeps them itself for the visit.
  const [localSettings, setLocalSettings] = useState<PrescribePageSettings | null>(null);
  const shellSetter = shell?.setPrescribePageSettings;
  const settings = shellSetter ? (shell?.prescribePageSettings ?? null) : localSettings;
  const setSettings = shellSetter ?? setLocalSettings;

  const page = useMemo(
    () => resolvePrescribePage({ hasChart, settings, withContent, customSections }),
    [customSections, hasChart, settings, withContent],
  );

  const [saveState, setSaveState] = useState<"idle" | "saving" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const [dropTarget, setDropTargetState] = useState<DropTarget | null>(null);
  const draggingRef = useRef<PrescribeSectionName | null>(null);
  const focusAfterMove = useRef<PrescribeSectionName | null>(null);
  const scrollAfterShow = useRef<PrescribeSectionName | null>(null);

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const latestRef = useRef<PrescribePageSettings | null>(settings);
  latestRef.current = settings;
  const pendingRef = useRef<PrescribePageSettings | null>(null);
  const timerRef = useRef<number | null>(null);
  const seqRef = useRef(0);

  const flush = useCallback(async () => {
    const next = pendingRef.current;
    if (!next || !tokenRef.current) return;
    pendingRef.current = null;
    const seq = ++seqRef.current;
    setSaveState("saving");
    try {
      await savePrescribePageSettings(tokenRef.current, next);
      clearDoctorSettingsSharedCache();
      if (seq === seqRef.current) setSaveState("idle");
    } catch {
      // PA-4: the page keeps the new order for this visit and says so.
      if (seq === seqRef.current) setSaveState("failed");
    }
  }, []);

  const schedule = useCallback(() => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void flush();
    }, PRESCRIBE_PAGE_SAVE_MS);
  }, [flush]);

  // Leaving the visit with a move still waiting: save it now.
  useEffect(
    () => () => {
      if (timerRef.current != null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
        void flush();
      }
    },
    [flush],
  );

  const apply = useCallback(
    (next: PrescribePageSettings, announce?: string) => {
      setSettings(next);
      latestRef.current = next;
      pendingRef.current = next;
      if (announce) setAnnouncement(announce);
      schedule();
    },
    [schedule, setSettings],
  );

  const describePlace = useCallback(
    (next: PrescribePageSettings, name: PrescribeSectionName): string => {
      const after = resolvePrescribePage({ hasChart, settings: next, withContent, customSections });
      const index = after.names.shown.indexOf(name);
      const section = after.sections[index];
      if (!section) return "";
      return `${prescribeSectionTitle(section)} moved to place ${index + 1} of ${after.sections.length}.`;
    },
    [customSections, hasChart, withContent],
  );

  const move = useCallback(
    (from: PrescribeSectionName, to: PrescribeSectionName, intent: "before" | "after") => {
      if (!canArrange || from === to) return;
      const next = movePrescribeSection(page.names, from, to, intent);
      apply(next, describePlace(next, from));
    },
    [apply, canArrange, describePlace, page.names],
  );

  const step = useCallback(
    (
      name: PrescribeSectionName,
      direction: "up" | "down",
      options?: { keepFocus?: boolean },
    ) => {
      if (!canArrange) return;
      const next = stepPrescribeSection(page.names, name, direction);
      if (!next) return;
      if (!options?.keepFocus) focusAfterMove.current = name;
      apply(next, describePlace(next, name));
    },
    [apply, canArrange, describePlace, page.names],
  );

  const titleOf = useCallback(
    (name: PrescribeSectionName) => {
      const section = [...page.sections, ...page.offPage].find(
        (s) => prescribeSectionName(s) === name,
      );
      return section ? prescribeSectionTitle(section) : "Section";
    },
    [page.offPage, page.sections],
  );

  const hide = useCallback(
    (name: PrescribeSectionName) => {
      if (!canArrange) return;
      const stays = withContent.has(name);
      apply(
        hidePrescribeSection(page.names, name),
        stays
          ? `${titleOf(name)} hidden. It stays on this visit's page because it has something written.`
          : `${titleOf(name)} hidden.`,
      );
    },
    [apply, canArrange, page.names, titleOf, withContent],
  );

  const show = useCallback(
    (name: PrescribeSectionName) => {
      if (!canArrange) return;
      scrollAfterShow.current = name;
      apply(showPrescribeSection(page.names, name), `${titleOf(name)} added at the bottom of the page.`);
    },
    [apply, canArrange, page.names, titleOf],
  );

  const reset = useCallback(() => {
    if (!canArrange) return;
    apply(resetPrescribePage(), "The page is back to the default sections and order.");
  }, [apply, canArrange]);

  const setDropTarget = useCallback((target: DropTarget | null) => {
    setDropTargetState((prev) =>
      prev?.name === target?.name && prev?.intent === target?.intent ? prev : target,
    );
  }, []);

  const reorderLookup = useMemo(() => {
    if (!canArrange) return null;
    const count = page.sections.length;
    const byName = new Map<string, PlacedSectionReorder>();
    page.sections.forEach((section, index) => {
      const name = prescribeSectionName(section);
      const dragHandleProps: HTMLAttributes<HTMLDivElement> = {
        draggable: true,
        onDragStart: (e: DragEvent<HTMLDivElement>) => {
          draggingRef.current = name;
          e.dataTransfer?.setData(PRESCRIBE_SECTION_DRAG_MIME, name);
          e.dataTransfer?.setData("text/plain", name);
          if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
        },
        onDragEnd: () => {
          draggingRef.current = null;
          setDropTargetState(null);
        },
      };
      byName.set(name, {
        label: prescribeSectionTitle(section),
        index,
        count,
        dragHandleProps,
        onMoveUp: () => step(name, "up"),
        onMoveDown: () => step(name, "down"),
      });
    });
    return (key: string) => byName.get(key) ?? null;
  }, [canArrange, page.sections, step]);

  const retrySave = useCallback(() => {
    if (!latestRef.current) return;
    pendingRef.current = latestRef.current;
    void flush();
  }, [flush]);

  return {
    page,
    reorderLookup,
    draggingRef,
    dropTarget,
    setDropTarget,
    move,
    apply,
    step,
    hide,
    show,
    reset,
    scrollAfterShow,
    saveFailed: saveState === "failed",
    saving: saveState === "saving",
    retrySave,
    announcement,
    focusAfterMove,
  };
}
