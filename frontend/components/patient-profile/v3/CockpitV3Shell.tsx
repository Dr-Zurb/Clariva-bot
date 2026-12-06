"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  useRxFocusDeepLink,
  type RxFocusLayoutApi,
} from "@/lib/cockpit/rx-focus";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  flattenPaneDefinitions,
  type PaneDefinition,
} from "@/lib/patient-profile/v3/foundation";
import { paneTreeToFlat } from "@/lib/patient-profile/v3/foundation";
import {
  resolveSeedLayout,
  type DefaultLayoutId,
} from "@/lib/patient-profile/v3/default-layouts";
import { DestinationFlashProvider } from "@/lib/patient-profile/v3/destination-flash";
import { TabSetSwapProvider } from "@/lib/patient-profile/v3/tab-set-swap";
import {
  maxComfortableColumns,
  maxRowsPerColumn,
} from "@/lib/patient-profile/v3/column-cap";
import { useCockpitV3Layout } from "@/lib/patient-profile/v3/useCockpitV3Layout";
import {
  builtInLayoutsForPanes,
  isFullEightPaneRegistry,
} from "@/lib/patient-profile/v3/default-layouts";
import { PRESCRIBE_TAB_ID } from "@/lib/patient-profile/v3/cockpit-tabs";
import { isSoapPaneId } from "@/lib/patient-profile/pane-icons";
import { setPrescribePageOnScreen } from "@/lib/cockpit/prescribe-page-on-screen";
import { useCockpitLayoutSwitcher } from "@/lib/patient-profile/v3/useCockpitLayoutSwitcher";
import { useCockpitLayoutPresets } from "@/lib/patient-profile/v3/useCockpitLayoutPresets";
import { useCockpitLayoutHotkeys } from "@/lib/patient-profile/v3/useCockpitLayoutHotkeys";
import { toastOnCapRejection } from "@/lib/patient-profile/v3/cockpit-cap-toast";
import { trackCockpitV3DragDrop } from "@/lib/patient-profile/telemetry";
import { CallStageChromeProvider } from "@/components/consultation/CallStageChromeContext";
import {
  CONSULT_STAGE_SIZE_PCT,
  CONSULT_THUMBNAIL_SIZE_PCT,
  consultAlreadyRoomyForChat,
  resizeConsultBodyColumn,
  withConsultBodyMinSize,
} from "@/lib/call/consult-chat-layout";
import CockpitCanvas from "./CockpitCanvas";
import CockpitDndContext, {
  type CockpitDropMovePayload,
  type CockpitDropReorderPayload,
  type CockpitDropSwapPayload,
} from "./CockpitDndContext";
import CockpitPalette from "./CockpitPalette";
import CockpitMobileFallback from "./CockpitMobileFallback";
import { ChartSenseHost } from "@/components/clinical-ai/ChartSenseHost";

export interface CockpitV3ShellProps {
  panes?: PaneDefinition[];
  storageKey?: string;
  /**
   * Previously locked Consult (`body`) drag while live (v3-DL-6). Kept for
   * call-site compat — Consult is freely rearrangeable during teleconsult now.
   */
  consultActive?: boolean;
  /** Anchored clinical-safety chrome (v3-DL-6 / P0-DL-3). */
  safetyDock?: ReactNode;
  /** Describe-visit bar — palette row on desktop, safety dock on mobile. */
  describeSlot?: ReactNode;
  /** Anchored "Send Rx & finish" footer (v3-DL-6 / P0-DL-3). */
  actionDock?: ReactNode;
  /** Doctor auth token — enables saved custom layouts in the palette (cv3l-05). */
  token?: string;
  /**
   * Stable Consult host (`<ConsultSurfaceHost>`). Must render as a React child
   * of `CallStageChromeProvider` so the portaled VideoRoom sees chrome context
   * (in-call chat min-width / Focus widen). DOM still portals into the body slot.
   */
  consultSurfaceHost?: ReactNode;
  /**
   * First-open seed for the full 5-pane registry. In-clinic defaults to
   * Write (`document`); live tele passes `consult` (Call). Walk-in 2-tab stays blank.
   */
  seedLayoutId?: DefaultLayoutId;
  /**
   * prescribe-pad (pad-05): the `Rx pad | SOAP` switch, drawn first on the top
   * row (a fixed spot: the pane buttons after it differ by mode). The shell is
   * never keyed by mode: panes and storageKey change in place so the Consult
   * host (and a live call) stays mounted.
   */
  modeSwitch?: ReactNode;
  /** Other PatientProfileShell props are accepted but ignored in Phase 1. */
  [key: string]: unknown;
}

function RxFocusDeepLinkHost({
  layout,
  prescribePage,
}: {
  layout: RxFocusLayoutApi;
  prescribePage: boolean;
}) {
  useRxFocusDeepLink(layout, { prescribePage });
  return null;
}

/**
 * Cockpit v3 — Phase 1 shell (cv3c-04).
 *
 * Desktop: anchored docks + palette + recursive editor-group canvas.
 * Mobile: flat stacked visible panes (v3-DL-8). Shared layout persistence
 * via `useCockpitV3Layout` / `useShellLayout`.
 *
 * Must NOT import Shell.tsx / customize-mode-context (P0-DL-4).
 */
export default function CockpitV3Shell({
  panes = [],
  storageKey = "cockpit-v3-default",
  consultActive: _consultActive = false,
  safetyDock,
  describeSlot,
  actionDock,
  token,
  consultSurfaceHost = null,
  seedLayoutId,
  modeSwitch = null,
}: CockpitV3ShellProps) {
  void _consultActive;
  const isLg = useMediaQuery("(min-width: 1024px)", true);

  /**
   * In-call chat raises Consult's splitter floor so neighbours cannot
   * drag below video+chat mins. Reported from `<VideoRoom>` via chrome.
   */
  const [consultChatOpen, setConsultChatOpen] = useState(false);
  const [consultThumbnail, setConsultThumbnail] = useState(false);
  const [consultStagePinned, setConsultStagePinned] = useState(false);
  const canvasPanes = useMemo(
    () =>
      withConsultBodyMinSize(panes, {
        chatOpen: consultChatOpen,
        thumbnail: consultThumbnail && !consultChatOpen,
      }),
    [panes, consultChatOpen, consultThumbnail]
  );

  const { paneById: paneByIdRecord } = useMemo(
    () => flattenPaneDefinitions(canvasPanes),
    [canvasPanes]
  );
  const { paneOrder } = useMemo(() => flattenPaneDefinitions(panes), [panes]);
  const seedLayout = useMemo(
    () => resolveSeedLayout(panes, seedLayoutId),
    [panes, seedLayoutId]
  );
  const defaultFlat = useMemo(
    () => paneTreeToFlat(seedLayout.paneTree),
    [seedLayout]
  );

  const canvasMeasureRef = useRef<HTMLDivElement>(null);
  const [comfortableColumnCap, setComfortableColumnCap] = useState(4);
  const [comfortableRowCap, setComfortableRowCap] = useState(4);

  useEffect(() => {
    const el = canvasMeasureRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      // A 0 measurement means "not laid out yet / hidden" (jsdom, or a
      // display:none ancestor) — NOT a tiny viewport. Keep the last good cap
      // instead of collapsing to 1, which would over-eagerly tab new panes
      // instead of laying them out as columns/rows.
      const widthPx = el.clientWidth;
      const heightPx = el.clientHeight;
      if (widthPx > 0) setComfortableColumnCap(maxComfortableColumns(widthPx));
      if (heightPx > 0) setComfortableRowCap(maxRowsPerColumn(heightPx));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // prescribe-pad: the `Rx pad | SOAP` switch swaps the tab set in place, and
  // the storage key changes with it. Fade the canvas in once, so the swap
  // reads as one change rather than a hard cut.
  const lastStorageKeyRef = useRef(storageKey);
  useLayoutEffect(() => {
    if (lastStorageKeyRef.current === storageKey) return;
    lastStorageKeyRef.current = storageKey;
    const el = canvasMeasureRef.current;
    if (!el || typeof el.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ opacity: 0.55 }, { opacity: 1 }], {
      duration: 160,
      easing: "ease-out",
    });
  }, [storageKey]);

  const layout = useCockpitV3Layout({
    storageKey,
    defaultPaneOrder: defaultFlat.paneOrder,
    defaultPaneState: defaultFlat.paneState,
    knownLeafIds: paneOrder,
    blankDefaultTree: seedLayout.paneTree,
    maxComfortableColumns: comfortableColumnCap,
    maxRowsPerColumn: comfortableRowCap,
  });

  // Saved layouts are SOAP-only (prescribe-pad PP-9); built-in layouts follow
  // the tab set: four for SOAP, two for Prescribe, none for walk-ins.
  const showFullLayoutRegistry = isFullEightPaneRegistry(panes);
  const builtInLayouts = useMemo(() => builtInLayoutsForPanes(panes), [panes]);
  const layoutPresets = useCockpitLayoutPresets(token, showFullLayoutRegistry);
  const layoutSwitcher = useCockpitLayoutSwitcher(
    layout,
    layoutPresets.presets,
    builtInLayouts
  );
  useCockpitLayoutHotkeys(
    builtInLayouts.length > 0,
    layoutSwitcher.applyDefaultLayout,
    builtInLayouts
  );

  // prescribe-pad PT-10: in Prescribe mode a request for a SOAP tab opens the
  // Prescribe page instead of failing (pad-12 lands it on the section).
  const showPane = useCallback(
    (paneId: string) => {
      const target =
        paneByIdRecord[paneId] != null
          ? paneId
          : isSoapPaneId(paneId) && paneByIdRecord[PRESCRIBE_TAB_ID] != null
            ? PRESCRIBE_TAB_ID
            : null;
      if (!target) return;
      toastOnCapRejection(layout.addPane(target));
    },
    [layout, paneByIdRecord]
  );

  // prescribe-pad pad-12: search, the `/` bar, the jump and the flash follow
  // the tab set on screen. The Prescribe tab exists only in Prescribe mode.
  const prescribePageOnScreen =
    paneByIdRecord[PRESCRIBE_TAB_ID] != null && paneByIdRecord.subjective == null;
  useEffect(() => {
    setPrescribePageOnScreen(prescribePageOnScreen);
  }, [prescribePageOnScreen]);
  useEffect(() => () => setPrescribePageOnScreen(false), []);
  const resolveFlashPaneId = useCallback(
    (paneId: string) =>
      prescribePageOnScreen && isSoapPaneId(paneId) ? PRESCRIBE_TAB_ID : paneId,
    [prescribePageOnScreen]
  );

  // All panes (including Consult / `body` during live teleconsult) are
  // rearrangeable — the old live-consult drag lock was inconvenient in practice.
  const canDragPane = useCallback((_paneId: string) => true, []);

  const fillTabActive =
    layout.isFocused &&
    layout.ratio === "full" &&
    (layout.focusedLeafId === "body" ||
      Boolean(layout.focusedLeafId?.includes("body")));

  const enterFillTab = useCallback(() => {
    layout.enterSplit("body", "full");
  }, [layout]);

  const exitFillTab = useCallback(() => {
    layout.exitFocus();
  }, [layout]);

  /** True when in-call chat opened Focus so we must Restore on close. */
  const chatFocusOwnedRef = useRef(false);

  const prepareConsultForChat = useCallback(() => {
    if (
      consultAlreadyRoomyForChat({
        isFocused: layout.isFocused,
        focusedLeafId: layout.focusedLeafId,
        ratio: layout.ratio,
      })
    ) {
      // Don't steal ownership — closing chat must not undo user's Full/Wide.
      return;
    }
    const ok = layout.enterSplit("body", "wide");
    if (ok) chatFocusOwnedRef.current = true;
  }, [layout]);

  const releaseConsultAfterChat = useCallback(() => {
    if (!chatFocusOwnedRef.current) return;
    chatFocusOwnedRef.current = false;
    const stillOnBody =
      layout.isFocused &&
      (layout.focusedLeafId === "body" ||
        Boolean(layout.focusedLeafId?.includes("body")));
    if (stillOnBody) {
      layout.exitFocus();
    }
  }, [layout]);

  /** Wide still too tight for video+chat — take Full and own restore. */
  const escalateConsultForChat = useCallback(() => {
    const ok = layout.enterSplit("body", "full");
    if (ok) chatFocusOwnedRef.current = true;
  }, [layout]);

  const applyConsultBodySize = useCallback(
    (sizePct: number) => {
      if (layout.isFocused) return;
      const sizes = resizeConsultBodyColumn(layout.paneTree, sizePct);
      if (sizes) layout.setGroupSizes("__root__", sizes);
    },
    [layout],
  );

  const restoreConsultStage = useCallback(() => {
    setConsultThumbnail(false);
    applyConsultBodySize(CONSULT_STAGE_SIZE_PCT);
  }, [applyConsultBodySize]);

  const shrinkConsultToThumbnail = useCallback(() => {
    if (consultStagePinned || consultChatOpen || layout.isFocused) return;
    setConsultThumbnail(true);
    applyConsultBodySize(CONSULT_THUMBNAIL_SIZE_PCT);
  }, [
    applyConsultBodySize,
    consultChatOpen,
    consultStagePinned,
    layout.isFocused,
  ]);

  const pinConsultStage = useCallback(
    (pinned: boolean) => {
      setConsultStagePinned(pinned);
      if (pinned) restoreConsultStage();
    },
    [restoreConsultStage],
  );

  useEffect(() => {
    if (consultChatOpen) setConsultThumbnail(false);
  }, [consultChatOpen]);

  useEffect(() => {
    const root = canvasMeasureRef.current;
    if (!root) return;
    let timer: number | undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const pane = target?.closest("[data-cockpit-pane-id]");
      const paneId = pane?.getAttribute("data-cockpit-pane-id");
      if (!paneId || paneId === "body") return;
      if (consultStagePinned || consultChatOpen || layout.isFocused) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        shrinkConsultToThumbnail();
      }, 700);
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-cockpit-pane-id='body']")) {
        restoreConsultStage();
      }
    };
    root.addEventListener("keydown", onKeyDown, true);
    root.addEventListener("click", onClick);
    return () => {
      root.removeEventListener("keydown", onKeyDown, true);
      root.removeEventListener("click", onClick);
      window.clearTimeout(timer);
    };
  }, [
    consultChatOpen,
    consultStagePinned,
    layout.isFocused,
    restoreConsultStage,
    shrinkConsultToThumbnail,
  ]);

  const handleDrop = useCallback(
    (route: CockpitDropMovePayload) => {
      const res = route.gutter
        ? layout.moveIntoGutter(
            route.sourcePaneId,
            route.gutter.parentId,
            route.gutter.leftChildId,
            route.gutter.rightChildId,
            route.targetGroupId,
            route.zone
          )
        : layout.movePane(route.sourcePaneId, route.targetGroupId, route.zone);
      toastOnCapRejection(res);
      if (res.ok) {
        trackCockpitV3DragDrop({
          sourcePaneId: route.sourcePaneId,
          targetGroupId: route.targetGroupId,
          zone: route.zone,
        });
      }
    },
    [layout]
  );

  const handleReorder = useCallback(
    (route: CockpitDropReorderPayload) => {
      toastOnCapRejection(
        layout.reorderWithinGroup(
          route.groupId,
          route.sourcePaneId,
          route.overPaneId,
          route.place
        )
      );
    },
    [layout]
  );

  const handleSwap = useCallback(
    (route: CockpitDropSwapPayload) => {
      const res = layout.swapLeaves(route.sourceGroupId, route.targetGroupId);
      toastOnCapRejection(res);
      if (res.ok) {
        trackCockpitV3DragDrop({
          sourcePaneId: route.sourcePaneId,
          targetGroupId: route.targetGroupId,
          zone: "center",
        });
      }
    },
    [layout]
  );

  const chrome = (
    <CallStageChromeProvider
      fillTabActive={Boolean(fillTabActive)}
      onEnterFillTab={enterFillTab}
      onExitFillTab={exitFillTab}
      onPrepareConsultForChat={prepareConsultForChat}
      onReleaseConsultAfterChat={releaseConsultAfterChat}
      onEscalateConsultForChat={escalateConsultForChat}
      onConsultChatOpenChange={setConsultChatOpen}
      consultStagePinned={consultStagePinned}
      consultThumbnail={consultThumbnail}
      onPinConsultStage={pinConsultStage}
      onRestoreConsultStage={restoreConsultStage}
    >
      <DestinationFlashProvider resolvePaneId={resolveFlashPaneId}>
      <ChartSenseHost showPane={showPane} />
      <TabSetSwapProvider swapKey={storageKey}>
      {isLg ? (
        <div
          data-testid="p1-cockpit-v3-shell-desktop"
          className="flex h-full min-h-0 w-full flex-col"
        >
          {safetyDock ? (
            <div data-testid="cockpit-v3-safety-dock" className="shrink-0">
              {safetyDock}
            </div>
          ) : null}
          <CockpitPalette
            panes={panes}
            layout={layout}
            layoutSwitcher={layoutSwitcher}
            token={token}
            describeSlot={describeSlot}
            modeSwitch={modeSwitch}
            className="shrink-0"
          />
          <CockpitDndContext
            paneById={paneByIdRecord}
            onDrop={handleDrop}
            onReorder={handleReorder}
            onSwap={handleSwap}
          >
            <div ref={canvasMeasureRef} className="min-h-0 flex-1">
              <CockpitCanvas
                panes={canvasPanes}
                layout={layout}
                canDragPane={canDragPane}
              />
            </div>
          </CockpitDndContext>
          {actionDock ? (
            <div data-testid="cockpit-v3-action-dock" className="shrink-0">
              {actionDock}
            </div>
          ) : null}
        </div>
      ) : (
        <div
          data-testid="p1-cockpit-v3-shell-mobile"
          className="flex h-full min-h-0 w-full flex-col"
        >
          <CockpitMobileFallback
            panes={panes}
            layout={layout}
            safetyDock={
              describeSlot || safetyDock || modeSwitch ? (
                <>
                  {modeSwitch ? (
                    <div className="flex justify-end px-2 pt-1">{modeSwitch}</div>
                  ) : null}
                  {describeSlot ? (
                    <div className="px-2 py-1">{describeSlot}</div>
                  ) : null}
                  {safetyDock}
                </>
              ) : undefined
            }
            actionDock={actionDock}
          />
        </div>
      )}
      </TabSetSwapProvider>
      {/* Portaled Consult must stay under this provider (context, not DOM). */}
      {consultSurfaceHost}
      {/* Child is skipped in Vitest so existing v3 suites need no App Router mock. */}
      {process.env.NODE_ENV === "test" ? null : (
        <RxFocusDeepLinkHost
          layout={layout}
          prescribePage={prescribePageOnScreen}
        />
      )}
      </DestinationFlashProvider>
    </CallStageChromeProvider>
  );

  return chrome;
}
