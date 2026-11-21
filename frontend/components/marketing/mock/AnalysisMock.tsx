import { Clapperboard } from "lucide-react";

const POSTS = [
  { title: "Acne reel", bookings: 31, width: "100%" },
  { title: "Clinic tour", bookings: 4, width: "28%" },
  { title: "Fees and timings", bookings: 1, width: "12%" },
] as const;

const PRACTICE = [
  ["Visits completed", "212"],
  ["No-show rate", "6%"],
  ["Online", "28%"],
] as const;

/** Bookings per post, then a sample of the practice numbers. */
export function AnalysisMock() {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-[hsl(var(--halo-navy))]">
          Posts that led to bookings
        </p>
        <span className="rounded-full bg-[hsl(var(--halo-mist))] px-2.5 py-1 text-[11px] font-semibold text-[hsl(var(--halo-navy))]">
          This month
        </span>
      </div>
      <div className="mt-4 space-y-3">
        {POSTS.map((post) => (
          <div key={post.title} className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[hsl(var(--halo-blue))] to-[hsl(var(--halo-sky))] text-white">
              <Clapperboard className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[12px] font-semibold text-[hsl(var(--halo-navy))]">
                  {post.title}
                </p>
                <p className="text-[13px] font-semibold text-[hsl(var(--halo-navy))]">
                  {post.bookings}
                </p>
              </div>
              <span className="mt-1.5 block h-1.5 rounded-full bg-[hsl(var(--halo-mist))]">
                <span
                  className="block h-1.5 rounded-full bg-[hsl(var(--halo-blue))]"
                  style={{ width: post.width }}
                />
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {PRACTICE.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl bg-[hsl(var(--halo-mist))] px-2 py-2"
          >
            <p className="text-[10px] leading-4 text-[hsl(var(--halo-ink))]/55">
              {label}
            </p>
            <p className="mt-1 text-lg font-semibold leading-none text-[hsl(var(--halo-navy))]">
              {value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
