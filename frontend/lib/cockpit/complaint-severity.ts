import type { ComplaintSeverity } from "@/types/prescription";

// ---------------------------------------------------------------------------
// Severity ⇄ 0–10 pain score (NRS) binding (subj-14 refine).
// The categorical chip and the numeric slider are one linked control on pain
// cards: dragging the slider derives the band; tapping a chip sets a
// representative score (unless the score is already in that band).
// ---------------------------------------------------------------------------

/** Categorical severity bands offered in the UI (excludes legacy `minimal`). */
export type SeverityBand = "mild" | "moderate" | "severe" | "very_severe";

/** Inclusive 0–10 range each band covers. */
const SEVERITY_BAND_RANGE: Record<SeverityBand, [number, number]> = {
  mild: [1, 3],
  moderate: [4, 6],
  severe: [7, 8],
  very_severe: [9, 10],
};

/** Representative score a chip tap sets when the score isn't already in-band. */
const SEVERITY_BAND_SCORE: Record<SeverityBand, number> = {
  mild: 2,
  moderate: 5,
  severe: 8,
  very_severe: 10,
};

/** Map a 0–10 score onto its band (0 → null = no pain). */
export function painScoreToSeverityBand(score: number): SeverityBand | null {
  if (score <= 0) return null;
  if (score <= 3) return "mild";
  if (score <= 6) return "moderate";
  if (score <= 8) return "severe";
  return "very_severe";
}

/** Representative score for a band (legacy `minimal` treated as mild). */
export function severityBandToScore(
  severity: ComplaintSeverity | null | undefined
): number | null {
  if (
    severity === null ||
    severity === undefined ||
    typeof severity === "number"
  )
    return null;
  if (severity === "minimal") return SEVERITY_BAND_SCORE.mild;
  return SEVERITY_BAND_SCORE[severity] ?? null;
}

/** Whether a numeric score already falls inside a band's range. */
export function isScoreInSeverityBand(
  score: number | null | undefined,
  severity: ComplaintSeverity | null | undefined
): boolean {
  if (typeof score !== "number") return false;
  if (
    severity === null ||
    severity === undefined ||
    typeof severity === "number"
  )
    return false;
  const band = severity === "minimal" ? "mild" : (severity as SeverityBand);
  const range = SEVERITY_BAND_RANGE[band];
  if (!range) return false;
  return score >= range[0] && score <= range[1];
}

/** Display labels for the categorical severity bands (multi-word safe). */
const SEVERITY_LABELS: Record<string, string> = {
  minimal: "Minimal",
  mild: "Mild",
  moderate: "Moderate",
  severe: "Severe",
  very_severe: "Very severe",
};

export function formatComplaintSeverityLabel(
  severity: ComplaintSeverity | null | undefined
): string | null {
  if (severity === null || severity === undefined) return null;
  if (typeof severity === "number") return `${severity}/10`;
  return (
    SEVERITY_LABELS[severity] ??
    severity.charAt(0).toUpperCase() + severity.slice(1)
  );
}
