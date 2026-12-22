/** Days in My notes are the doctor's own calendar days, as YYYY-MM-DD. */

export function dayOf(date: Date): string {
  const two = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

const THIS_YEAR = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
});
const OTHER_YEAR = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "Mon, 21 Dec", or "21 Dec 2025" in another year than today. */
export function dayName(day: string, today: string): string {
  const date = new Date(`${day}T00:00:00`);
  return (day.slice(0, 4) === today.slice(0, 4) ? THIS_YEAR : OTHER_YEAR).format(date);
}
