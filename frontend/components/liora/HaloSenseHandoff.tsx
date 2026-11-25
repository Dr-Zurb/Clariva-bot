"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

import {
  assertHaloSenseHandoff,
  type HaloSenseFieldOffer,
  type HaloSenseHandoffOffer,
} from "@/lib/liora/handoff";
import type { HaloSensePageKind } from "@/lib/liora/page-map";

interface HandoffView {
  summary: string | null;
  fieldLabel: string | null;
}

const EMPTY: HandoffView = { summary: null, fieldLabel: null };

interface HandoffApi {
  view: HandoffView;
  fieldRef: React.MutableRefObject<HaloSenseFieldOffer | null>;
  fieldsRef: React.MutableRefObject<HaloSenseFieldOffer[]>;
  setView: (next: HandoffView) => void;
}

const HaloSenseHandoffContext = createContext<HandoffApi | null>(null);

export function HaloSenseHandoffProvider({ children }: { children: React.ReactNode }) {
  const fieldRef = useRef<HaloSenseFieldOffer | null>(null);
  const fieldsRef = useRef<HaloSenseFieldOffer[]>([]);
  const [view, setView] = useState<HandoffView>(EMPTY);
  const value = useMemo(() => ({ view, fieldRef, fieldsRef, setView }), [view]);
  return <HaloSenseHandoffContext.Provider value={value}>{children}</HaloSenseHandoffContext.Provider>;
}

export function useHaloSenseHandoffAvailable(): boolean {
  return useContext(HaloSenseHandoffContext) !== null;
}

export function useHaloSenseHandoffState(): HandoffView & {
  readField: () => HaloSenseFieldOffer | null;
  readFields: () => HaloSenseFieldOffer[];
} {
  const ctx = useContext(HaloSenseHandoffContext);
  if (!ctx) return { ...EMPTY, readField: () => null, readFields: () => [] };
  return {
    ...ctx.view,
    readField: () => ctx.fieldRef.current,
    readFields: () => ctx.fieldsRef.current,
  };
}

/**
 * A page offers a short summary, a field a draft can fill, or both.
 * Leaving the page clears them. A patient page cannot offer either.
 */
export function useHaloSenseHandoff(kind: HaloSensePageKind, offer: HaloSenseHandoffOffer | null) {
  assertHaloSenseHandoff(
    kind,
    offer ? { summary: offer.summary, fieldLabel: offer.field?.label } : null,
  );
  const ctx = useContext(HaloSenseHandoffContext);
  if (!ctx) {
    throw new Error("Halo Sense handoff is only available in the dashboard.");
  }
  const fields = offer?.fields ?? (offer?.field ? [offer.field] : []);
  ctx.fieldRef.current = offer?.field ?? fields[0] ?? null;
  ctx.fieldsRef.current = fields;
  const summary = offer?.summary ?? null;
  const fieldLabel = ctx.fieldRef.current?.label ?? null;
  const { setView, fieldRef, fieldsRef } = ctx;
  useEffect(() => {
    setView({ summary, fieldLabel });
  }, [setView, summary, fieldLabel]);
  useEffect(() => {
    return () => {
      fieldRef.current = null;
      fieldsRef.current = [];
      setView(EMPTY);
    };
  }, [fieldRef, fieldsRef, setView]);
}
