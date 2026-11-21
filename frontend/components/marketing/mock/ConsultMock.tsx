import { Mic, PhoneOff, User, Video } from "lucide-react";

const TODAY = [
  ["10:00 AM", "Walk-in", "Checked in", false],
  ["11:30 AM", "Booked", "In clinic", false],
  ["4:30 PM", "Booked", "Video", true],
] as const;

/** Today's list beside a video consult. No face and no name. */
export function ConsultMock() {
  return (
    <div className="grid gap-3 sm:grid-cols-[0.9fr_1.1fr]">
      <div>
        <p className="text-[13px] font-semibold text-[hsl(var(--halo-navy))]">
          Today
        </p>
        <ul className="mt-2 space-y-1.5">
          {TODAY.map((row) => (
            <li
              key={row[0]}
              className={
                row[3]
                  ? "rounded-lg border border-[hsl(var(--halo-blue))]/40 bg-[hsl(var(--halo-blue))]/10 px-2 py-1.5"
                  : "rounded-lg bg-[hsl(var(--halo-mist))] px-2 py-1.5"
              }
            >
              <p className="text-[11px] font-semibold text-[hsl(var(--halo-navy))]">
                {row[0]}
              </p>
              <p className="text-[10px] text-[hsl(var(--halo-ink))]/60">
                {row[1]} · {row[2]}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-2">
        <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-[hsl(var(--halo-navy))]">
          <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2 py-1 text-[10px] font-semibold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Video
          </span>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white">
            <User className="h-6 w-6" aria-hidden />
          </span>
          <span className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white">
              <Mic className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white">
              <Video className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500 text-white">
              <PhoneOff className="h-3.5 w-3.5" aria-hidden />
            </span>
          </span>
        </div>
        <div className="rounded-xl border border-[hsl(var(--halo-navy))]/10 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[hsl(var(--halo-ink))]/45">
            Reason for visit
          </p>
          <p className="mt-1 text-[13px] font-semibold text-[hsl(var(--halo-navy))]">
            Acne
          </p>
        </div>
      </div>
    </div>
  );
}
