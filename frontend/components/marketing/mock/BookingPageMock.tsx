import { Link2 } from "lucide-react";

const TIMES = [
  { label: "10:00 AM", state: "open" },
  { label: "11:30 AM", state: "open" },
  { label: "4:30 PM", state: "picked" },
  { label: "5:00 PM", state: "open" },
] as const;

const VISITS = ["Video", "Voice", "Text"] as const;
const FIELDS = ["Name", "Age", "Reason"] as const;

/** The public booking page, opened from Acne reel. */
export function BookingPageMock() {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[hsl(var(--halo-blue))]">
        <Link2 className="h-3.5 w-3.5" aria-hidden />
        Opened from Acne reel
      </p>
      <div className="mt-3 flex items-center gap-2">
        <span
          aria-hidden
          className="h-8 w-8 rounded-full bg-[hsl(var(--halo-blue))]"
        />
        <div>
          <p className="text-[13px] font-semibold text-[hsl(var(--halo-navy))]">
            Your clinic
          </p>
          <p className="text-[11px] text-[hsl(var(--halo-ink))]/55">
            Skin consult
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {VISITS.map((visit) => (
          <span
            key={visit}
            className={
              visit === "Video"
                ? "rounded-full bg-[hsl(var(--halo-blue))] px-3 py-1 text-[12px] font-semibold text-white"
                : "rounded-full border border-[hsl(var(--halo-blue))]/20 px-3 py-1 text-[12px] font-semibold text-[hsl(var(--halo-blue))]"
            }
          >
            {visit}
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        {["Wed", "Thu", "Fri"].map((day) => (
          <span
            key={day}
            className={
              day === "Thu"
                ? "rounded-full bg-[hsl(var(--halo-navy))] px-3 py-1 text-[12px] font-semibold text-white"
                : "rounded-full border border-[hsl(var(--halo-navy))]/15 px-3 py-1 text-[12px] font-semibold text-[hsl(var(--halo-navy))]"
            }
          >
            {day}
          </span>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {TIMES.map((time) => (
          <span
            key={time.label}
            className={
              time.state === "picked"
                ? "rounded-lg bg-[hsl(var(--halo-blue))] px-2 py-2 text-center text-[12px] font-semibold text-white"
                : "rounded-lg border border-[hsl(var(--halo-navy))]/10 px-2 py-2 text-center text-[12px] font-semibold text-[hsl(var(--halo-navy))]"
            }
          >
            {time.label}
          </span>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {FIELDS.map((field) => (
          <span
            key={field}
            className="rounded-lg bg-[hsl(var(--halo-mist))] px-2 py-2 text-[11px] text-[hsl(var(--halo-ink))]/45"
          >
            {field}
          </span>
        ))}
      </div>
      <p className="mt-3 rounded-lg bg-[hsl(var(--halo-blue))] py-2.5 text-center text-[13px] font-semibold text-white">
        Pay and book Thursday, 4:30 PM
      </p>
    </div>
  );
}
