/**
 * How a doctor's name is written. Mirrors frontend/lib/auth/doctor-name.ts.
 * "Dr" comes off only when a dot or a space follows it, so names such as
 * Drishti and Drona stay whole.
 */

export function stripDoctorPrefix(raw: string): string {
  return raw.trim().replace(/^dr(?:\.\s*|\s+)/i, '').trim();
}

/** "Dr. Name" with one prefix, or an empty string when there is no name. */
export function formatDoctorDisplayName(raw: string): string {
  const bare = stripDoctorPrefix(raw);
  return !bare || /^dr$/i.test(bare) ? '' : `Dr. ${bare}`;
}
