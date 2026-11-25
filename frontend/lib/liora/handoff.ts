import type { HaloSensePageKind } from "@/lib/liora/page-map";

export const HALO_SENSE_SUMMARY_LIMIT = 500;

export interface HaloSenseFieldOffer {
  label: string;
  getValue: () => string;
  insert: (text: string) => void;
}

export interface HaloSenseHandoffOffer {
  summary?: string;
  field?: HaloSenseFieldOffer;
  /** Every field Insert can fill. The single field stays the one last focused. */
  fields?: HaloSenseFieldOffer[];
}

/**
 * A summary is built only from the fields the page lists.
 * The page does not hand over the rest of its state.
 */
export function buildHaloSenseSummary(fields: Record<string, string>): string {
  return Object.entries(fields)
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n")
    .slice(0, HALO_SENSE_SUMMARY_LIMIT);
}

export function assertHaloSenseHandoff(
  kind: HaloSensePageKind,
  offer: { summary?: string; fieldLabel?: string } | null,
): void {
  if (!offer) return;
  const handing = Boolean(offer.summary) || Boolean(offer.fieldLabel);
  if (!handing) return;
  if (kind === "patient-list" || kind === "one-patient") {
    throw new Error("Halo Sense cannot take a summary from this page.");
  }
  if (offer.summary && offer.summary.length > HALO_SENSE_SUMMARY_LIMIT) {
    throw new Error("Halo Sense summary is too long.");
  }
}
