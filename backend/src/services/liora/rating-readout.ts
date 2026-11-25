/**
 * Counts of thumbs per skill and week.
 * The result has no doctor id and no reply text.
 */

export const RATINGS_MIN_DOCTORS = 3;

export interface RatingReadoutSource {
  skill: string;
  rating: 'up' | 'down';
  model: string;
  doctorId: string;
  ratedAt: string;
}

export interface RatingReadoutLine {
  skill: string;
  week: string;
  up: number | 'too few';
  down: number | 'too few';
  shareUp: string;
}

/** ISO week in UTC, such as 2026-W48. */
export function ratingWeek(ratedAt: string): string {
  const parsed = new Date(ratedAt);
  const utc = new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function ratingReadout(rows: readonly RatingReadoutSource[], model?: string): RatingReadoutLine[] {
  const groups = new Map<string, { skill: string; week: string; up: number; down: number; doctors: Set<string> }>();
  for (const row of rows) {
    if (model && row.model !== model) continue;
    if (row.rating !== 'up' && row.rating !== 'down') continue;
    const week = ratingWeek(row.ratedAt);
    const key = `${row.skill}\t${week}`;
    const group = groups.get(key) ?? { skill: row.skill, week, up: 0, down: 0, doctors: new Set<string>() };
    group[row.rating] += 1;
    group.doctors.add(row.doctorId);
    groups.set(key, group);
  }
  return [...groups.values()]
    .sort((left, right) => left.skill.localeCompare(right.skill) || left.week.localeCompare(right.week))
    .map((group) => {
      if (group.doctors.size < RATINGS_MIN_DOCTORS) {
        return { skill: group.skill, week: group.week, up: 'too few', down: 'too few', shareUp: 'too few' };
      }
      const total = group.up + group.down;
      const share = total === 0 ? 'too few' : `${Math.round((group.up / total) * 100)}%`;
      return { skill: group.skill, week: group.week, up: group.up, down: group.down, shareUp: share };
    });
}
