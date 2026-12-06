/**
 * default-layouts.ts — v3-native intent-based workflow layouts.
 *
 * Four complete PaneTreeNode presets. Ids stay consult / read / document /
 * review (hotkeys). Labels are Call / Notes / Write / After. Every tree
 * contains all `COCKPIT_TAB_ORDER` pane ids so the palette can toggle any
 * pane back on. At most two leaves are visible — a third column is a
 * palette click, not a default.
 */

import {
  COCKPIT_TAB_ORDER,
  PRESCRIBE_TAB_ID,
} from "@/lib/patient-profile/v3/cockpit-tabs";
import { blankLayout, assertFlatLeafRegistry } from "@/lib/patient-profile/v3/blankLayout";
import {
  LAYOUT_VERSION,
  type PaneDefinition,
  type PaneTreeNode,
  type PatientProfileLayout,
} from "@/lib/patient-profile/v3/foundation";

export type DefaultLayoutId = "consult" | "read" | "document" | "review";

/** prescribe-pad (PP-9): the two built-in layouts of Prescribe mode. */
export type PrescribeLayoutId = "prescribe-consult" | "prescribe-only";

/** Any built-in layout, either mode. */
export type BuiltInLayoutId = DefaultLayoutId | PrescribeLayoutId;

export interface BuiltInLayoutEntry<Id extends BuiltInLayoutId = BuiltInLayoutId> {
  id: Id;
  label: string;
  description: string;
  hotkey?: string;
  tree: PaneTreeNode;
}

export type DefaultLayoutEntry = BuiltInLayoutEntry<DefaultLayoutId>;

/** In-clinic / full-registry first-open seed (Write). Tele-live passes `"consult"`. */
export const DEFAULT_SEED_ID: DefaultLayoutId = "document";

/** Live teleconsult first-open seed (Call). */
export const TELE_LIVE_SEED_ID: DefaultLayoutId = "consult";

const ALL_PANE_IDS = [...COCKPIT_TAB_ORDER] as const;

function visibleLeaf(paneId: string, sizePct: number): PaneTreeNode {
  return {
    id: paneId,
    sizePct,
    hidden: false,
    paneIds: [paneId],
    activeTabId: paneId,
  };
}

function hiddenLeaf(paneId: string): PaneTreeNode {
  return {
    id: paneId,
    sizePct: 33,
    hidden: true,
    paneIds: [paneId],
    activeTabId: paneId,
  };
}

/** Call — Consult dock + Plan. SOAP off-canvas. */
function buildConsultTree(): PaneTreeNode {
  return {
    id: "__root__",
    sizePct: 100,
    hidden: false,
    direction: "horizontal",
    children: [
      visibleLeaf("body", 22),
      visibleLeaf("plan", 78),
      hiddenLeaf("subjective"),
      hiddenLeaf("objective"),
      hiddenLeaf("assessment"),
      hiddenLeaf("halo-sense"),
    ],
  };
}

/** Notes — Subjective | Objective. Plan and Consult hidden. */
function buildReadTree(): PaneTreeNode {
  return {
    id: "__root__",
    sizePct: 100,
    hidden: false,
    direction: "horizontal",
    children: [
      visibleLeaf("subjective", 50),
      visibleLeaf("objective", 50),
      hiddenLeaf("assessment"),
      hiddenLeaf("halo-sense"),
      hiddenLeaf("body"),
      hiddenLeaf("plan"),
    ],
  };
}

/** Write — Subjective | Plan. In-clinic default. */
function buildDocumentTree(): PaneTreeNode {
  return {
    id: "__root__",
    sizePct: 100,
    hidden: false,
    direction: "horizontal",
    children: [
      visibleLeaf("subjective", 30),
      visibleLeaf("plan", 70),
      hiddenLeaf("objective"),
      hiddenLeaf("assessment"),
      hiddenLeaf("halo-sense"),
      hiddenLeaf("body"),
    ],
  };
}

/** After — visit summary strip over Plan. SOAP off-canvas. */
function buildReviewTree(): PaneTreeNode {
  return {
    id: "__root__",
    sizePct: 100,
    hidden: false,
    direction: "vertical",
    children: [
      visibleLeaf("body", 18),
      visibleLeaf("plan", 82),
      hiddenLeaf("subjective"),
      hiddenLeaf("objective"),
      hiddenLeaf("assessment"),
      hiddenLeaf("halo-sense"),
    ],
  };
}

const CONSULT_TREE = buildConsultTree();
const READ_TREE = buildReadTree();
const DOCUMENT_TREE = buildDocumentTree();
const REVIEW_TREE = buildReviewTree();

export const DEFAULT_LAYOUTS: readonly DefaultLayoutEntry[] = [
  {
    id: "consult",
    label: "Call",
    description: "Live tele — video dock, Plan fills the rest.",
    hotkey: "mod+shift+1",
    tree: CONSULT_TREE,
  },
  {
    id: "read",
    label: "Notes",
    description: "Subjective and Objective side by side.",
    hotkey: "mod+shift+2",
    tree: READ_TREE,
  },
  {
    id: "document",
    label: "Write",
    description: "In-clinic — complaints beside Plan.",
    hotkey: "mod+shift+3",
    tree: DOCUMENT_TREE,
  },
  {
    id: "review",
    label: "After",
    description: "Post-visit — summary strip over Plan.",
    hotkey: "mod+shift+4",
    tree: REVIEW_TREE,
  },
] as const;

/**
 * prescribe-pad: the tabs of Prescribe mode — Consult, Prescribe, AxoAid
 * (PP-2, PP-6). Never together with the SOAP tabs.
 */
export const PRESCRIBE_MODE_TAB_ORDER = [
  "body",
  PRESCRIBE_TAB_ID,
  "halo-sense",
] as const;

/** Consult + Prescribe — Consult dock beside the page (tele first open). */
function buildPrescribeConsultTree(): PaneTreeNode {
  return {
    id: "__root__",
    sizePct: 100,
    hidden: false,
    direction: "horizontal",
    children: [
      visibleLeaf("body", 22),
      visibleLeaf(PRESCRIBE_TAB_ID, 78),
      hiddenLeaf("halo-sense"),
    ],
  };
}

/** Prescribe only — the page fills the screen (in-clinic first open). */
function buildPrescribeOnlyTree(): PaneTreeNode {
  return {
    id: "__root__",
    sizePct: 100,
    hidden: false,
    direction: "horizontal",
    children: [
      visibleLeaf(PRESCRIBE_TAB_ID, 100),
      hiddenLeaf("body"),
      hiddenLeaf("halo-sense"),
    ],
  };
}

const PRESCRIBE_CONSULT_TREE = buildPrescribeConsultTree();
const PRESCRIBE_ONLY_TREE = buildPrescribeOnlyTree();

/**
 * PP-9 / PT-8: Prescribe mode's built-in layouts. They take the first two
 * layout shortcuts; the other two do nothing in Prescribe mode.
 */
export const PRESCRIBE_LAYOUTS: readonly BuiltInLayoutEntry<PrescribeLayoutId>[] = [
  {
    id: "prescribe-consult",
    label: "Consult + Rx pad",
    description: "Consult beside the Rx pad.",
    hotkey: "mod+shift+1",
    tree: PRESCRIBE_CONSULT_TREE,
  },
  {
    id: "prescribe-only",
    label: "Rx pad only",
    description: "The Rx pad fills the screen.",
    hotkey: "mod+shift+2",
    tree: PRESCRIBE_ONLY_TREE,
  },
] as const;

const TREE_BY_ID: Record<BuiltInLayoutId, PaneTreeNode> = {
  consult: CONSULT_TREE,
  read: READ_TREE,
  document: DOCUMENT_TREE,
  review: REVIEW_TREE,
  "prescribe-consult": PRESCRIBE_CONSULT_TREE,
  "prescribe-only": PRESCRIBE_ONLY_TREE,
};

export function getDefaultLayoutTree(id: BuiltInLayoutId): PaneTreeNode {
  return TREE_BY_ID[id];
}

function registryIs(panes: PaneDefinition[], ids: readonly string[]): boolean {
  if (panes.length !== ids.length) return false;
  const have = new Set(panes.map((p) => p.id));
  return ids.every((id) => have.has(id));
}

/** prescribe-pad: true when the registry is exactly Prescribe mode's tabs. */
export function isPrescribeModeRegistry(panes: PaneDefinition[]): boolean {
  return registryIs(panes, PRESCRIBE_MODE_TAB_ORDER);
}

/**
 * The built-in layouts for this tab set: the four SOAP layouts for the full
 * registry, the two Prescribe layouts in Prescribe mode, none for walk-ins.
 */
export function builtInLayoutsForPanes(
  panes: PaneDefinition[],
): readonly BuiltInLayoutEntry[] {
  if (isFullEightPaneRegistry(panes)) return DEFAULT_LAYOUTS;
  if (isPrescribeModeRegistry(panes)) return PRESCRIBE_LAYOUTS;
  return [];
}

/**
 * True when the registry is the full cockpit (all `COCKPIT_TAB_ORDER` panes),
 * not the walk-in subset. Name is historical (was eight / seven tabs) — the
 * count tracks `COCKPIT_TAB_ORDER` (six after the Halo Sense pane).
 */
export function isFullEightPaneRegistry(panes: PaneDefinition[]): boolean {
  return registryIs(panes, ALL_PANE_IDS);
}

/**
 * Seed layout for CockpitV3Shell: Write/`document` for the full registry unless
 * the caller passes a tele seed (`consult`). Walk-in / partial subsets stay
 * a blank canvas (2-tab `body`+`plan` must not receive the five-pane tree).
 */
export function resolveSeedLayout(
  panes: PaneDefinition[],
  seedId: DefaultLayoutId = DEFAULT_SEED_ID,
): PatientProfileLayout {
  assertFlatLeafRegistry(panes);
  if (isFullEightPaneRegistry(panes)) {
    return {
      version: LAYOUT_VERSION,
      paneTree: getDefaultLayoutTree(seedId),
    };
  }
  if (isPrescribeModeRegistry(panes)) {
    // prescribe-pad: a voice, video or text consult (tele seed) opens on
    // Consult + Prescribe; any other visit on Prescribe only.
    return {
      version: LAYOUT_VERSION,
      paneTree: getDefaultLayoutTree(
        seedId === TELE_LIVE_SEED_ID ? "prescribe-consult" : "prescribe-only",
      ),
    };
  }
  return blankLayout(panes);
}
