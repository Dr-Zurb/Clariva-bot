"use client";

/**
 * Section placement (pad-02) — show a SOAP tab's sections outside the tab, in a
 * place and order another container chooses, while the tab's own logic runs once.
 *
 * Pattern (mirrors `ConsultSurfaceContext`):
 *   - `<SectionPlacementProvider>` wraps the container and the tab mounts.
 *   - The container renders one `<SectionSlot tab sectionId />` per section, in
 *     the order it wants. Each slot is an empty portal target.
 *   - A tab mounted with `placedSectionIds` renders only those sections, each
 *     through `<PlacedSection>`, which portals it into the matching slot. The
 *     section stays inside its tab's React tree, so its state (open / closed,
 *     focus, bridges) and every context it reads are the tab's own — no copy.
 *
 * A section whose slot is not mounted renders nothing.
 *
 * Reorder (prescribe-pad pad-08): a container that lets the doctor move placed
 * sections passes `reorder` to the provider. Each placed section then shows
 * the same six-dot grip a SOAP tab shows, in the same header place: Subjective
 * sections read it from their reorder context, the other tabs render
 * `<PlacedSectionGrip>` as the header's leading action. Without `reorder`
 * nothing changes (PT-4).
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  SectionDragHandle,
  SectionReorderProvider,
} from "@/components/cockpit/rx/subjective/section-reorder-context";
import type { SubjectiveSectionId } from "@/lib/cockpit/subjective-section-order";

export type PlacementTab = "subjective" | "objective" | "assessment" | "plan";

export function placementKey(tab: PlacementTab, sectionId: string): string {
  return `${tab}:${sectionId}`;
}

/** What a placed section's grip needs, given by the container (pad-08). */
export interface PlacedSectionReorder {
  /** The section's title, for the grip's label. */
  label: string;
  index: number;
  count: number;
  dragHandleProps: HTMLAttributes<HTMLDivElement>;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export type PlacedSectionReorderLookup = (key: string) => PlacedSectionReorder | null;

interface SectionPlacementContextValue {
  slots: Readonly<Record<string, HTMLElement>>;
  registerSlot: (key: string, el: HTMLElement | null) => void;
  reorder: PlacedSectionReorderLookup | null;
}

const SectionPlacementContext =
  createContext<SectionPlacementContextValue | null>(null);

export function SectionPlacementProvider({
  children,
  reorder = null,
}: {
  children: ReactNode;
  /** pad-08: lets the doctor move placed sections. Omit for none. */
  reorder?: PlacedSectionReorderLookup | null;
}) {
  const [slots, setSlots] = useState<Record<string, HTMLElement>>({});

  const registerSlot = useCallback((key: string, el: HTMLElement | null) => {
    setSlots((prev) => {
      if (el) {
        if (prev[key] === el) return prev;
        return { ...prev, [key]: el };
      }
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ slots, registerSlot, reorder }),
    [slots, registerSlot, reorder],
  );

  return (
    <SectionPlacementContext.Provider value={value}>
      {children}
    </SectionPlacementContext.Provider>
  );
}

export interface SectionSlotProps {
  tab: PlacementTab;
  sectionId: string;
  className?: string;
}

/** Empty portal target for one section. The container decides where it sits. */
export function SectionSlot({ tab, sectionId, className }: SectionSlotProps) {
  const ctx = useContext(SectionPlacementContext);
  const key = placementKey(tab, sectionId);
  const register = ctx?.registerSlot;
  const ref = useCallback(
    (el: HTMLElement | null) => {
      register?.(key, el);
    },
    [key, register],
  );
  return (
    <div
      ref={ref}
      className={className}
      data-placement-slot={key}
      data-testid={`placement-slot-${tab}-${sectionId}`}
    />
  );
}

export interface PlacedSectionProps {
  tab: PlacementTab;
  sectionId: string;
  children: ReactNode;
}

/** Portals one section into its slot, or renders nothing if there is no slot. */
export function PlacedSection({ tab, sectionId, children }: PlacedSectionProps) {
  const ctx = useContext(SectionPlacementContext);
  const key = placementKey(tab, sectionId);
  const target = ctx?.slots[key] ?? null;
  if (!target) return null;
  const reorder = tab === "subjective" ? (ctx?.reorder?.(key) ?? null) : null;
  // Subjective sections draw their grip from this context, as in the tab.
  const content = reorder ? (
    <SectionReorderProvider
      value={{
        sectionId: sectionId as SubjectiveSectionId,
        label: reorder.label,
        index: reorder.index,
        count: reorder.count,
        disabled: false,
        dragHandleProps: reorder.dragHandleProps,
        onMoveUp: reorder.onMoveUp,
        onMoveDown: reorder.onMoveDown,
      }}
    >
      {children}
    </SectionReorderProvider>
  ) : (
    children
  );
  return createPortal(content, target);
}

/**
 * The grip for a placed Objective, Assessment or Plan section. Calls
 * `children` with the grip for the header's leading action, or `undefined`
 * when the container does not let the doctor move sections (so the header
 * keeps its usual layout).
 */
export function WithPlacedSectionGrip({
  tab,
  sectionId,
  children,
}: {
  tab: PlacementTab;
  sectionId: string;
  children: (grip: ReactNode | undefined) => ReactNode;
}) {
  const ctx = useContext(SectionPlacementContext);
  const reorder = ctx?.reorder?.(placementKey(tab, sectionId)) ?? null;
  const grip = reorder ? (
    <SectionDragHandle
      dragHandleProps={reorder.dragHandleProps}
      // Same words as a SOAP tab's grip; the page announces the new place.
      ariaLabel={`Reorder ${reorder.label}. Use arrow keys to move.`}
      index={reorder.index}
      count={reorder.count}
      onMoveUp={reorder.onMoveUp}
      onMoveDown={reorder.onMoveDown}
      testId="prescribe-section-drag-handle"
    />
  ) : undefined;
  return <>{children(grip)}</>;
}
