/**
 * prescribe-pad · pad-05 — Prescribe mode's tabs and layouts.
 *
 * - The built-in layouts follow the tab set (SOAP four, Prescribe two, walk-in none).
 * - First open: tele → Consult + Prescribe; any other visit → Prescribe only.
 * - Each mode keeps its own layout through a switch to the other and back
 *   (PP-8), with the shell's storage key changing in place (no remount).
 */

import { describe, it, expect, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { COCKPIT_TAB_ORDER } from "@/lib/patient-profile/v3/cockpit-tabs";
import {
  DEFAULT_SEED_ID,
  PRESCRIBE_LAYOUTS,
  PRESCRIBE_MODE_TAB_ORDER,
  TELE_LIVE_SEED_ID,
  builtInLayoutsForPanes,
  getDefaultLayoutTree,
  isPrescribeModeRegistry,
  resolveSeedLayout,
  type DefaultLayoutId,
} from "@/lib/patient-profile/v3/default-layouts";
import {
  LAYOUT_VERSION,
  paneTreeToFlat,
  serialiseTree,
  type PaneDefinition,
  type PaneTreeNode,
} from "@/lib/patient-profile/v3/foundation";
import {
  readPersistedLayout,
  v4TreeLayoutStorageKey,
} from "@/lib/patient-profile/useShellLayout";
import { useCockpitV3Layout } from "@/lib/patient-profile/v3/useCockpitV3Layout";
import { prescribeLayoutStorageKey } from "@/lib/patient-profile/layout";

function makePanes(ids: readonly string[]): PaneDefinition[] {
  return ids.map((id) => ({ id, title: id, render: () => null }));
}

const SOAP_PANES = makePanes(COCKPIT_TAB_ORDER);
const PRESCRIBE_PANES = makePanes(PRESCRIBE_MODE_TAB_ORDER);
const WALK_IN_PANES = makePanes(["body", "plan"]);

function visibleIds(tree: PaneTreeNode): string[] {
  const out: string[] = [];
  const walk = (node: PaneTreeNode) => {
    if (!node.children?.length) {
      if (!node.hidden) out.push(...(node.paneIds?.length ? node.paneIds : [node.id]));
      return;
    }
    node.children.forEach(walk);
  };
  walk(tree);
  return out;
}

function allIds(tree: PaneTreeNode): string[] {
  const out: string[] = [];
  const walk = (node: PaneTreeNode) => {
    if (!node.children?.length) {
      out.push(...(node.paneIds?.length ? node.paneIds : [node.id]));
      return;
    }
    node.children.forEach(walk);
  };
  walk(tree);
  return out.sort();
}

describe("prescribe-pad pad-05 — built-in layouts by tab set", () => {
  it("offers the four SOAP layouts for the SOAP tabs", () => {
    expect(builtInLayoutsForPanes(SOAP_PANES).map((e) => e.id)).toEqual([
      "consult",
      "read",
      "document",
      "review",
    ]);
  });

  it("offers Consult + Prescribe and Prescribe only, on the first two shortcuts, in Prescribe mode", () => {
    expect(isPrescribeModeRegistry(PRESCRIBE_PANES)).toBe(true);
    const entries = builtInLayoutsForPanes(PRESCRIBE_PANES);
    expect(entries.map((e) => [e.id, e.label, e.hotkey])).toEqual([
      ["prescribe-consult", "Consult + Rx pad", "mod+shift+1"],
      ["prescribe-only", "Rx pad only", "mod+shift+2"],
    ]);
  });

  it("offers no built-in layouts for a walk-in", () => {
    expect(builtInLayoutsForPanes(WALK_IN_PANES)).toEqual([]);
  });

  it("never puts a SOAP tab in a Prescribe layout", () => {
    for (const entry of PRESCRIBE_LAYOUTS) {
      expect(allIds(entry.tree)).toEqual([...PRESCRIBE_MODE_TAB_ORDER].sort());
    }
  });

  it("opens a voice, video or text consult on Consult + Prescribe", () => {
    const seed = resolveSeedLayout(PRESCRIBE_PANES, TELE_LIVE_SEED_ID);
    expect(visibleIds(seed.paneTree)).toEqual(["body", "prescribe"]);
  });

  it("opens any other visit on Prescribe only", () => {
    const seed = resolveSeedLayout(PRESCRIBE_PANES, DEFAULT_SEED_ID);
    expect(visibleIds(seed.paneTree)).toEqual(["prescribe"]);
    expect(visibleIds(resolveSeedLayout(PRESCRIBE_PANES).paneTree)).toEqual([
      "prescribe",
    ]);
  });
});

function shellOpts(
  storageKey: string,
  panes: PaneDefinition[],
  seedId: DefaultLayoutId,
) {
  const seed = resolveSeedLayout(panes, seedId);
  const flat = paneTreeToFlat(seed.paneTree);
  return {
    storageKey,
    defaultPaneOrder: flat.paneOrder,
    defaultPaneState: flat.paneState,
    knownLeafIds: panes.map((p) => p.id),
    blankDefaultTree: seed.paneTree,
  };
}

async function flushLayoutWrite(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 250));
  });
}

describe("prescribe-pad pad-05 — each mode keeps its own layout", () => {
  const SOAP_KEY = "pad05-test-visit-layout";
  const PRESCRIBE_KEY = prescribeLayoutStorageKey(SOAP_KEY);

  beforeEach(() => {
    window.localStorage.clear();
  });

  it("survives a switch to the other mode and back, without loading the other mode's tabs", async () => {
    const soapProps = shellOpts(SOAP_KEY, SOAP_PANES, "document");
    const prescribeProps = shellOpts(PRESCRIBE_KEY, PRESCRIBE_PANES, "document");

    const { result, rerender } = renderHook(
      (props: ReturnType<typeof shellOpts>) => useCockpitV3Layout(props),
      { initialProps: soapProps },
    );

    // SOAP: the doctor picks Notes.
    act(() => {
      result.current.applyLayout({
        version: LAYOUT_VERSION,
        paneTree: getDefaultLayoutTree("read"),
      });
    });
    await flushLayoutWrite();
    expect(visibleIds(result.current.paneTree)).toEqual(["subjective", "objective"]);

    // Switch to Prescribe: first open → Prescribe only, nothing from SOAP.
    rerender(prescribeProps);
    await flushLayoutWrite();
    expect(allIds(result.current.paneTree)).toEqual(
      [...PRESCRIBE_MODE_TAB_ORDER].sort(),
    );
    expect(visibleIds(result.current.paneTree)).toEqual(["prescribe"]);
    // Undo cannot bring back the SOAP tree.
    expect(result.current.canUndo).toBe(false);

    // Prescribe: the doctor picks Consult + Prescribe.
    act(() => {
      result.current.applyLayout({
        version: LAYOUT_VERSION,
        paneTree: getDefaultLayoutTree("prescribe-consult"),
      });
    });
    await flushLayoutWrite();

    // Back to SOAP: Notes again.
    rerender(soapProps);
    await flushLayoutWrite();
    expect(visibleIds(result.current.paneTree)).toEqual(["subjective", "objective"]);

    // And Prescribe again: Consult + Prescribe.
    rerender(prescribeProps);
    await flushLayoutWrite();
    expect(visibleIds(result.current.paneTree)).toEqual(["body", "prescribe"]);

    // Each key holds only its own mode's tabs.
    const soapSaved = readPersistedLayout(v4TreeLayoutStorageKey(SOAP_KEY));
    const prescribeSaved = readPersistedLayout(v4TreeLayoutStorageKey(PRESCRIBE_KEY));
    expect(soapSaved && serialiseTree(soapSaved.paneTree)).toBe(
      serialiseTree(getDefaultLayoutTree("read")),
    );
    expect(prescribeSaved && allIds(prescribeSaved.paneTree)).toEqual(
      [...PRESCRIBE_MODE_TAB_ORDER].sort(),
    );
  });

  it("writes a change made just before the switch to the mode it was made in", async () => {
    const { result, rerender } = renderHook(
      (props: ReturnType<typeof shellOpts>) => useCockpitV3Layout(props),
      { initialProps: shellOpts(SOAP_KEY, SOAP_PANES, "document") },
    );
    await flushLayoutWrite();
    act(() => {
      result.current.applyLayout({
        version: LAYOUT_VERSION,
        paneTree: getDefaultLayoutTree("review"),
      });
    });
    // No debounce wait: switch at once.
    rerender(shellOpts(PRESCRIBE_KEY, PRESCRIBE_PANES, "document"));
    await flushLayoutWrite();
    const soapSaved = readPersistedLayout(v4TreeLayoutStorageKey(SOAP_KEY));
    expect(soapSaved && serialiseTree(soapSaved.paneTree)).toBe(
      serialiseTree(getDefaultLayoutTree("review")),
    );
  });
});
