/**
 * The practice day for Halo Sense's daily count.
 * The day is the calendar date in the doctor's timezone, not a scan of logs.
 */

export function practiceDay(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const bag: Record<string, string> = {};
  for (const part of parts) bag[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(bag.year),
    Number(bag.month) - 1,
    Number(bag.day),
    Number(bag.hour),
    Number(bag.minute),
    Number(bag.second)
  );
  return asUtc - instant.getTime();
}

/** UTC instant of the next local midnight after `now`. */
export function nextLocalMidnight(now: Date, timeZone: string): Date {
  const day = practiceDay(now, timeZone);
  const [year, month, date] = day.split('-').map(Number);
  const utcMidnight = new Date(Date.UTC(year, month - 1, date + 1, 0, 0, 0));
  const offset = zoneOffsetMs(utcMidnight, timeZone);
  return new Date(utcMidnight.getTime() - offset);
}
