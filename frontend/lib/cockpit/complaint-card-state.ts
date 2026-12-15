import type { Complaint, ComplaintSeverity } from "@/types/prescription";
import { formatComplaintDisplayName } from "@/lib/cockpit/complaint-display";
import {
  resolveComplaintAttributeFields,
  type ComplaintAttributeKey,
} from "@/lib/cockpit/complaint-schema";
import {
  formatComplaintSeverityLabel,
  painScoreToSeverityBand,
} from "@/lib/cockpit/complaint-severity";
import { isNamedInTitle, isSaidInTitle } from "@/lib/cockpit/complaint-title-details";
import {
  formatFeverDisplaySummary,
  type FeverGrade,
} from "@/lib/cockpit/fever-temperature";

export {
  formatComplaintSeverityLabel,
  isScoreInSeverityBand,
  painScoreToSeverityBand,
  severityBandToScore,
  type SeverityBand,
} from "@/lib/cockpit/complaint-severity";

/** Whether a complaint card is complete enough to collapse to summary mode. */
export function isComplaintComplete(value: Complaint): boolean {
  return value.name.trim().length > 0;
}

/** Named associated symptoms on a parent complaint (trimmed, non-empty). */
export function listAssociatedComplaintNames(value: Complaint): string[] {
  return (value.associatedComplaints ?? [])
    .map((c) => c.name.trim())
    .filter(Boolean);
}

/** Those the title does not already name ("Headache associated with nausea"). */
export function listAssociatedNamesToShow(value: Complaint): string[] {
  return listAssociatedComplaintNames(value).filter((name) => !isNamedInTitle(value, name));
}

/** Full associated list for tooltips / aria (UI truncates by width). */
export function buildComplaintAssociatedSuffix(
  value: Complaint
): string | null {
  const names = listAssociatedNamesToShow(value);
  if (names.length === 0) return null;
  return names.map(formatComplaintDisplayName).join(", ");
}

/** Tailwind tone for severity on the collapsed card summary row. */
export function severitySummaryToneClass(
  severity: ComplaintSeverity | null | undefined
): string {
  if (severity === "minimal") return "text-muted-foreground";
  if (severity === "mild") return "text-emerald-600";
  if (severity === "moderate") return "text-amber-600";
  if (severity === "severe") return "text-red-600";
  if (severity === "very_severe") return "text-red-700";
  if (typeof severity === "number")
    return severitySummaryToneClass(painScoreToSeverityBand(severity));
  return "text-muted-foreground";
}

/** Tailwind tone for fever grade on the collapsed card summary row. */
export function feverSummaryToneClass(
  feverGrade: FeverGrade | null | undefined
): string {
  if (feverGrade === "mild") return "text-emerald-600";
  if (feverGrade === "moderate") return "text-amber-600";
  if (feverGrade === "high") return "text-red-600";
  if (feverGrade === "very_high") return "text-red-700";
  return "text-muted-foreground";
}

/** Shown on row 1 (duration) / row 2 (severity or fever) / as the collapsed note — not in detail text. */
const SUMMARY_EXCLUDED_KEYS = new Set<ComplaintAttributeKey>([
  "duration",
  "severity",
  "notes",
  "temperature",
  "feverGrade",
  "measuredBy",
  "reportedBy",
]);

function buildComplaintDetailParts(value: Complaint, full: boolean): string[] {
  const fields = resolveComplaintAttributeFields({
    complaintName: value.name,
    category: value.category,
    laterality: value.laterality,
  });
  const parts: string[] = [];
  for (const field of fields) {
    if (SUMMARY_EXCLUDED_KEYS.has(field.key)) continue;
    if (field.type === "temperature" || field.type === "painscale") continue;
    const raw = value[field.key];
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text || (!full && isSaidInTitle(value, field.key, field.label))) continue;

    if (field.key === "radiation") {
      parts.push(/^radiat/i.test(text) ? text : `→ ${text}`);
    } else if (field.key === "aggravating" || field.key === "relieving") {
      // Some cards use these boxes for something else: "Chills: yes".
      const arrow = /worse|trigger/i.test(field.label)
        ? "↑"
        : /relieved/i.test(field.label)
          ? "↓"
          : `${field.label}:`;
      parts.push(`${arrow} ${text}`);
    } else {
      parts.push(text);
    }
  }
  return parts;
}

export interface ComplaintDetailSummary {
  severityLabel: string | null;
  detailText: string;
  fullText: string;
  hasRow: boolean;
}

/** Temperature and grade, or null when the title already says all of it ("Fever 102"). */
export function feverDetailText(value: Complaint, full = false): string | null {
  const summary = formatFeverDisplaySummary(
    value.temperature,
    value.temperatureUnit ?? "F",
    value.feverGrade,
    value.measuredBy,
    value.reportedBy
  );
  const reading = value.temperature != null ? "temperature" : "feverGrade";
  const repeats =
    !value.measuredBy && !value.reportedBy && isSaidInTitle(value, reading);
  return repeats && !full ? null : summary;
}

/**
 * Row 2 on the collapsed card — severity first, then SOCRATES detail.
 * Duration stays on row 1 (inline). What the title already says is left out,
 * unless `full` is set.
 */
export function buildComplaintDetailSummary(
  value: Complaint,
  { full = false }: { full?: boolean } = {}
): ComplaintDetailSummary {
  const painSeverityLabel =
    !full && isSaidInTitle(value, "severity")
      ? null
      : formatComplaintSeverityLabel(value.severity);
  const severityLabel = painSeverityLabel ?? feverDetailText(value, full);
  const detailText = buildComplaintDetailParts(value, full).join(" · ");
  const fullText = [severityLabel, detailText].filter(Boolean).join(" · ");
  return {
    severityLabel,
    detailText,
    fullText,
    hasRow: Boolean(severityLabel || detailText),
  };
}

/** @deprecated Use buildComplaintDetailSummary — kept for tests and simple string consumers. */
export function buildComplaintSummary(value: Complaint): string {
  return buildComplaintDetailSummary(value).fullText;
}

/** Whether the complaint has free-text notes (shown on the collapsed card). */
export function complaintHasNotes(value: Complaint): boolean {
  return Boolean(value.notes?.trim());
}

export function complaintNotesText(value: Complaint): string {
  return value.notes?.trim() ?? "";
}

/** Longer than one compact line under the complaint name — use the page icon. */
export const COMPLAINT_NOTE_INLINE_MAX_CHARS = 48;

export function complaintNotePrefersInline(text: string): boolean {
  const trimmed = text.trim();
  return (
    trimmed.length > 0 && trimmed.length <= COMPLAINT_NOTE_INLINE_MAX_CHARS
  );
}
