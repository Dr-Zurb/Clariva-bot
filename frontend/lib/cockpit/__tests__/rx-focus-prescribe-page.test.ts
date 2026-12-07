/**
 * prescribe-pad pad-12 (PF-1): a jump lands on the Prescribe page.
 */
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  RX_FOCUS_PRESCRIBE_PANE_ID,
  revealRxFocusOnPrescribePage,
  useRxFocusDeepLink,
  type PrescribePageRevealState,
} from "@/lib/cockpit/rx-focus";
import {
  registerRxHiddenSource,
  resetRxHiddenSourcesForTests,
  type RxHiddenTarget,
} from "@/components/cockpit/rx/command-bar/rx-hidden-set";
import { PRESCRIBE_TAB_ID } from "@/lib/patient-profile/v3/cockpit-tabs";
import { VITALS_REGISTRY } from "@/lib/cockpit/vitals-schema";
import type { PaneTreeNode } from "@/lib/patient-profile/layout-tree";

const { replaceMock, searchRef, scrollMock } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  searchRef: { current: "rxFocus=subjective.family_history" },
  scrollMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(searchRef.current),
  usePathname: () => "/dashboard/appointments/a1",
  useRouter: () => ({ replace: replaceMock }),
}));

vi.mock("@/lib/cockpit/collapse-scroll", () => ({
  scrollCollapsibleToStickyTop: scrollMock,
}));

function mountSection(attr: string, id: string): HTMLElement {
  const root = document.createElement("div");
  root.setAttribute(attr, id);
  document.body.appendChild(root);
  return root;
}

function addToggle(section: HTMLElement, expanded: boolean): HTMLButtonElement {
  const toggle = document.createElement("button");
  toggle.setAttribute("aria-label", "Toggle Section");
  toggle.setAttribute("aria-expanded", String(expanded));
  section.appendChild(toggle);
  return toggle;
}

afterEach(() => {
  document.body.innerHTML = "";
  resetRxHiddenSourcesForTests();
  scrollMock.mockClear();
});

describe("RX_FOCUS_PRESCRIBE_PANE_ID", () => {
  it("is the Prescribe tab's pane id", () => {
    expect(RX_FOCUS_PRESCRIBE_PANE_ID).toBe(PRESCRIBE_TAB_ID);
  });
});

describe("revealRxFocusOnPrescribePage", () => {
  it("asks the page once to show a section that is off the page, then lands on it", () => {
    const shown: RxHiddenTarget[] = [];
    registerRxHiddenSource("prescribe-page", {
      hidden: [],
      show: (target) => {
        shown.push(target);
        return true;
      },
    });
    const state: PrescribePageRevealState = { askedToShow: false };
    const target = { pane: "subjective" as const, section: "family_history" };

    expect(revealRxFocusOnPrescribePage(target, state)).toBe(false);
    expect(revealRxFocusOnPrescribePage(target, state)).toBe(false);
    expect(shown).toEqual([
      expect.objectContaining({
        kind: "section",
        pane: "subjective",
        section: "family_history",
      }),
    ]);

    // The page draws it on a later frame.
    mountSection("data-subjective-section-id", "family_history");
    expect(revealRxFocusOnPrescribePage(target, state)).toBe(true);
    expect(scrollMock).toHaveBeenCalledTimes(1);
  });

  it("opens a folded section before scrolling and focusing the field", () => {
    const spo2 = VITALS_REGISTRY.find((v) => v.key === "vitalsSpo2");
    if (!spo2) throw new Error("vitalsSpo2 missing from VITALS_REGISTRY");
    const section = mountSection("data-objective-section-id", "vitals");
    const toggle = addToggle(section, false);
    const click = vi.fn(() => toggle.setAttribute("aria-expanded", "true"));
    toggle.addEventListener("click", click);
    const state: PrescribePageRevealState = { askedToShow: false };
    const target = {
      pane: "objective" as const,
      section: "vitals",
      field: "vitalsSpo2",
    };

    expect(revealRxFocusOnPrescribePage(target, state)).toBe(false);
    expect(click).toHaveBeenCalledTimes(1);
    expect(scrollMock).not.toHaveBeenCalled();

    // Open now: the field's input is drawn.
    const input = document.createElement("input");
    input.setAttribute("aria-label", `${spo2.label} in ${spo2.canonicalUnit}`);
    const focus = vi.spyOn(input, "focus").mockImplementation(() => {});
    section.appendChild(input);

    expect(revealRxFocusOnPrescribePage(target, state)).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
    expect(scrollMock).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalled();
  });

  it("clicks the fold once only while the section has not redrawn open yet", () => {
    const section = mountSection("data-objective-section-id", "vitals");
    const toggle = addToggle(section, false);
    const click = vi.fn(); // React has not redrawn: still folded.
    toggle.addEventListener("click", click);
    const state: PrescribePageRevealState = { askedToShow: false };
    const target = { pane: "objective" as const, section: "vitals" };

    for (let frame = 0; frame < 5; frame += 1) {
      expect(revealRxFocusOnPrescribePage(target, state)).toBe(false);
    }
    expect(click).toHaveBeenCalledTimes(1);

    toggle.setAttribute("aria-expanded", "true");
    expect(revealRxFocusOnPrescribePage(target, state)).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("only reads the section's own (first) toggle, not a folded sub-group inside it", () => {
    const section = mountSection("data-subjective-section-id", "social_history");
    addToggle(section, true);
    const inner = addToggle(section, false);
    const click = vi.fn();
    inner.addEventListener("click", click);

    expect(
      revealRxFocusOnPrescribePage(
        { pane: "subjective", section: "social_history" },
        { askedToShow: false },
      ),
    ).toBe(true);
    expect(click).not.toHaveBeenCalled();
  });

  it("does nothing when no source offers the section (a chart section with no chart)", () => {
    const show = vi.fn(() => false);
    registerRxHiddenSource("prescribe-page", { hidden: [], show });
    const state: PrescribePageRevealState = { askedToShow: false };
    expect(
      revealRxFocusOnPrescribePage({ pane: "objective", section: "exam" }, state),
    ).toBe(false);
    expect(show).toHaveBeenCalledTimes(1);
    expect(scrollMock).not.toHaveBeenCalled();
  });
});

describe("useRxFocusDeepLink in Prescribe mode", () => {
  beforeEach(() => {
    replaceMock.mockClear();
    searchRef.current = "rxFocus=subjective.family_history&from=opd";
  });

  const tree: PaneTreeNode = {
    id: "__root__",
    sizePct: 100,
    hidden: false,
    direction: "horizontal",
    children: [
      {
        id: "group-1",
        sizePct: 100,
        hidden: false,
        paneIds: ["summary", PRESCRIBE_TAB_ID],
        activeTabId: "summary",
      },
    ],
  };

  it("activates the Prescribe tab, not the SOAP tab", async () => {
    const applyLayout = vi.fn();
    renderHook(() =>
      useRxFocusDeepLink(
        { hydrated: true, paneTree: tree, applyLayout },
        { prescribePage: true },
      ),
    );
    await waitFor(() => expect(applyLayout).toHaveBeenCalledTimes(1));
    const applied = applyLayout.mock.calls[0]![0] as { paneTree: PaneTreeNode };
    expect(applied.paneTree.children?.[0]?.activeTabId).toBe(PRESCRIBE_TAB_ID);
    expect(replaceMock).toHaveBeenCalledWith(
      "/dashboard/appointments/a1?from=opd",
      { scroll: false },
    );
  });

  it("brings a section onto the page and lands on it", async () => {
    const show = vi.fn(() => {
      mountSection("data-subjective-section-id", "family_history");
      return true;
    });
    registerRxHiddenSource("prescribe-page", { hidden: [], show });
    renderHook(() =>
      useRxFocusDeepLink(
        { hydrated: true, paneTree: tree, applyLayout: vi.fn() },
        { prescribePage: true },
      ),
    );
    await waitFor(() => expect(scrollMock).toHaveBeenCalledTimes(1));
    expect(show).toHaveBeenCalledTimes(1);
  });

  it("without the option keeps the SOAP behaviour (no Prescribe tab, no page source)", async () => {
    const show = vi.fn(() => true);
    registerRxHiddenSource("prescribe-page", { hidden: [], show });
    const applyLayout = vi.fn();
    renderHook(() =>
      useRxFocusDeepLink({ hydrated: true, paneTree: tree, applyLayout }),
    );
    await waitFor(() => expect(replaceMock).toHaveBeenCalled());
    // The SOAP pane is not in this tree, so nothing is applied, and the SOAP
    // path never asks a source to show a section.
    expect(applyLayout).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 50));
    expect(show).not.toHaveBeenCalled();
  });
});
