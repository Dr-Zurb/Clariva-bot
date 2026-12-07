"use client";

import { useCallback, useMemo, useState } from "react";
import {
  deserialiseTree,
  LAYOUT_VERSION,
  serialiseTree,
  type PaneTreeNode,
} from "@/lib/patient-profile/v3/foundation";
import {
  DEFAULT_LAYOUTS,
  type BuiltInLayoutEntry,
  type BuiltInLayoutId,
  type DefaultLayoutEntry,
} from "@/lib/patient-profile/v3/default-layouts";
import { COCKPIT_TAB_ORDER } from "@/lib/patient-profile/v3/cockpit-tabs";
import { prunePaneTreeToKnownLeaves } from "@/lib/patient-profile/v3/prune-layout-leaves";
import type { CockpitV3Layout } from "@/lib/patient-profile/v3/useCockpitV3Layout";

function findMatchingLayoutId(
  tree: PaneTreeNode,
  entries: readonly BuiltInLayoutEntry[],
): BuiltInLayoutId | null {
  const live = serialiseTree(tree);
  for (const entry of entries) {
    if (serialiseTree(entry.tree) === live) return entry.id;
  }
  return null;
}

export interface LayoutMenuSection {
  id: "built-in" | "my-layouts";
  title: string;
  entries: readonly DefaultLayoutEntry[];
  /** Shown when `entries` is empty (Phase 7 custom presets). */
  placeholder?: string;
}

/** Data-driven menu sections — append custom presets to `my-layouts` in Phase 7. */
export const LAYOUT_MENU_SECTIONS: readonly LayoutMenuSection[] = [
  {
    id: "built-in",
    title: "Built-in layouts",
    entries: DEFAULT_LAYOUTS,
  },
] as const;

export interface CockpitLayoutSwitcher {
  activeLayoutId: BuiltInLayoutId | null;
  activeSavedPresetId: string | null;
  applyDefaultLayout: (id: BuiltInLayoutId) => void;
  applySavedLayout: (paneTree: PaneTreeNode, presetId: string) => void;
}

export function useCockpitLayoutSwitcher(
  layout: CockpitV3Layout,
  savedPresets: readonly { id: string; paneTreeV3: PaneTreeNode }[] = [],
  entries: readonly BuiltInLayoutEntry[] = DEFAULT_LAYOUTS,
): CockpitLayoutSwitcher {
  const [lastAppliedId, setLastAppliedId] = useState<BuiltInLayoutId | null>(
    null,
  );
  const [lastAppliedSavedId, setLastAppliedSavedId] = useState<string | null>(
    null,
  );

  const activeLayoutId = useMemo(() => {
    const matched = findMatchingLayoutId(layout.paneTree, entries);
    if (matched) return matched;
    const matchesSaved = savedPresets.some(
      (p) => serialiseTree(p.paneTreeV3) === serialiseTree(layout.paneTree),
    );
    if (matchesSaved) return null;
    // prescribe-pad: a layout applied in the other mode is not active here.
    return entries.some((e) => e.id === lastAppliedId) ? lastAppliedId : null;
  }, [layout.paneTree, lastAppliedId, savedPresets, entries]);

  const activeSavedPresetId = useMemo(() => {
    const live = serialiseTree(layout.paneTree);
    for (const preset of savedPresets) {
      if (serialiseTree(preset.paneTreeV3) === live) return preset.id;
    }
    return lastAppliedSavedId;
  }, [layout.paneTree, lastAppliedSavedId, savedPresets]);

  const applyDefaultLayout = useCallback(
    (id: BuiltInLayoutId) => {
      const entry = entries.find((e) => e.id === id);
      if (!entry) return;
      // Preset while Focused: drop Focus session, keep the preset tree (ctf-02).
      layout.discardFocusSession();
      layout.applyLayout({ version: LAYOUT_VERSION, paneTree: entry.tree });
      setLastAppliedId(id);
      setLastAppliedSavedId(null);
    },
    [layout, entries],
  );

  const applySavedLayout = useCallback(
    (paneTree: PaneTreeNode, presetId: string) => {
      const cloned = deserialiseTree(serialiseTree(paneTree));
      // Ribbon-expand Phase 2B: strip retired Snapshot/History (and any other
      // unknown ids) so custom presets still apply against the current registry.
      const pruned =
        prunePaneTreeToKnownLeaves(cloned, COCKPIT_TAB_ORDER) ?? cloned;
      layout.discardFocusSession();
      layout.applyLayout({
        version: LAYOUT_VERSION,
        paneTree: pruned,
      });
      setLastAppliedSavedId(presetId);
      setLastAppliedId(null);
    },
    [layout],
  );

  return {
    activeLayoutId,
    activeSavedPresetId,
    applyDefaultLayout,
    applySavedLayout,
  };
}
