"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  BarChart3,
  CalendarCheck,
  Clapperboard,
  FileText,
  Video,
} from "lucide-react";

import { AnalysisMock } from "./mock/AnalysisMock";
import { BoardMock } from "./mock/BoardMock";
import { BookingPageMock } from "./mock/BookingPageMock";
import { BrowserFrame } from "./mock/BrowserFrame";
import { ConsultMock } from "./mock/ConsultMock";
import { HOW_STEP_EVENT } from "./howStep";
import { RecordMock } from "./mock/RecordMock";

const ADVANCE_MS = 9000;

type Point = { title: string; body: string };

const STEPS: readonly {
  title: string;
  headline: string;
  body: string;
  points: readonly Point[];
  label: string;
  icon: typeof Clapperboard;
  picture: ReactNode;
}[] = [
  {
    title: "Content",
    headline: "Every post idea, in one place.",
    body: "Jot it down when it comes to you. Move it through Ideas, Chosen, Making, and Ready, then give it a day on your week.",
    points: [
      {
        title: "Board",
        body: "Ideas, Chosen, Making, Ready. You can see what is next at a glance.",
      },
      {
        title: "On the card",
        body: "The script, the caption, and the clips stay with the post.",
      },
      {
        title: "Your editor",
        body: "Mark who has the reel, and leave a note on the cut.",
      },
      {
        title: "Your week",
        body: "Pick a day and time for each post, and a day to start making it.",
      },
    ],
    label:
      "Post board. Fees and timings in Ideas, Clinic tour in Chosen, Post-op care with the editor in Making, Acne reel ready for Monday at 7:00 PM.",
    icon: Clapperboard,
    picture: <BoardMock />,
  },
  {
    title: "Booking",
    headline: "Patients book from your post.",
    body: "Each post links to your own booking page. They choose the visit, pick a time, and pay. It joins today’s list beside your walk-ins.",
    points: [
      {
        title: "Your page",
        body: "Your clinic and your services on one link for your bio.",
      },
      {
        title: "Fees your way",
        body: "One fee for every visit, or a fee for each service, with its own price for text, voice, and video.",
      },
      {
        title: "Before they arrive",
        body: "Name, age, and the reason for the visit come with the booking.",
      },
      {
        title: "Paid at booking",
        body: "They pay when they pick the time.",
      },
    ],
    label:
      "Booking page opened from Acne reel. Video visit, Thursday at 4:30 PM, with name, age, and reason, then pay.",
    icon: CalendarCheck,
    picture: <BookingPageMock />,
  },
  {
    title: "Consult",
    headline: "In the clinic, or online.",
    body: "Booked patients and walk-ins share one list for the day. See them in person, or by video, voice, or text, with the chart open beside you.",
    points: [
      {
        title: "Front desk",
        body: "Staff check patients in and add vitals, history, labs, and papers before they sit down.",
      },
      {
        title: "One list",
        body: "Booked times and walk-ins in order, so you and the desk see the same day.",
      },
      {
        title: "Video, voice, or text",
        body: "A text visit can move to a call when you need to see or hear them.",
      },
      {
        title: "Chart beside the call",
        body: "History and allergies stay open while you talk.",
      },
    ],
    label:
      "Today's list with a walk-in, a clinic visit, and a 4:30 PM video visit. Chart reason is acne. No name and no face.",
    icon: Video,
    picture: <ConsultMock />,
  },
  {
    title: "Record",
    headline: "Chart it once. It is there next time.",
    body: "Write the chart and the prescription during the visit. The PDF reaches the patient on your letterhead, with the follow-up date on it.",
    points: [
      {
        title: "Patient chart",
        body: "History, allergies, vitals, and every past visit in one place.",
      },
      {
        title: "Prescriptions",
        body: "Templates for what you write often, on your letterhead.",
      },
      {
        title: "Sent to the patient",
        body: "The PDF goes to them by email when you finish.",
      },
      {
        title: "Follow-ups",
        body: "The next visit is named on the prescription, and the last one is open when they return.",
      },
    ],
    label:
      "Prescription on clinic letterhead, follow-up in 2 weeks, sent to the patient, with earlier visits on 12 Oct, 28 Sep, and 02 Sep.",
    icon: FileText,
    picture: <RecordMock />,
  },
  {
    title: "Analysis",
    headline: "Know what is working.",
    body: "Each booking is counted on the post it came from. Your practice numbers sit on the same page.",
    points: [
      {
        title: "Posts",
        body: "Bookings from every post, so you know what to make again.",
      },
      {
        title: "Your practice",
        body: "Visits completed, no-shows, and revenue for the dates you pick.",
      },
      {
        title: "Your patients",
        body: "Your most common diagnoses, medicines, and tests, and how many visits were online.",
      },
    ],
    label:
      "This month Acne reel has 31 bookings, Clinic tour 4, and Fees and timings 1. Sample practice tiles: 212 visits completed, 6 percent no-shows, 28 percent online.",
    icon: BarChart3,
    picture: <AnalysisMock />,
  },
];

/** Step pills across the top, the words on the left, the screen on the right. */
export function HowItWorksTabs() {
  const baseId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const remainingRef = useRef(ADVANCE_MS);
  const runStartRef = useRef(0);
  const [active, setActive] = useState(0);
  const [locked, setLocked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [motion, setMotion] = useState<"unknown" | "reduce" | "ok">("unknown");

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotion(media.matches ? "reduce" : "ok");
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.35 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onStep = (event: Event) => {
      const index = (event as CustomEvent<number>).detail;
      if (!Number.isInteger(index) || index < 0 || index >= STEPS.length) {
        return;
      }
      setActive(index);
      setLocked(true);
    };
    window.addEventListener(HOW_STEP_EVENT, onStep);
    return () => window.removeEventListener(HOW_STEP_EVENT, onStep);
  }, []);

  useEffect(() => {
    if (motion !== "ok" || paused || locked || !inView) return;
    const delay = remainingRef.current;
    runStartRef.current = performance.now();
    let finished = false;
    const id = window.setTimeout(() => {
      finished = true;
      remainingRef.current = ADVANCE_MS;
      setActive((current) => (current + 1) % STEPS.length);
    }, delay);
    return () => {
      window.clearTimeout(id);
      if (!finished) {
        const spent = performance.now() - runStartRef.current;
        remainingRef.current = Math.max(0, delay - spent);
      }
    };
  }, [motion, paused, locked, inView, active]);

  useEffect(() => {
    const tab = tabRefs.current[active];
    const scroller = tabListRef.current;
    if (!tab || !scroller) return;
    const left = tab.offsetLeft - scroller.offsetLeft;
    scroller.scrollTo({
      left: Math.max(0, left - 8),
      behavior: motion === "reduce" ? "auto" : "smooth",
    });
  }, [active, motion]);

  function choose(index: number) {
    setActive(index);
    setLocked(true);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = STEPS.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      next = Math.min(active + 1, last);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      next = Math.max(active - 1, 0);
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = last;
    }
    if (next === null || next === active) return;
    event.preventDefault();
    choose(next);
    tabRefs.current[next]?.focus();
  }

  const showProgress = motion === "ok" && !locked;

  return (
    <div
      ref={rootRef}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
          setPaused(false);
        }
      }}
    >
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--halo-blue))]">
            How it works
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[hsl(var(--halo-navy))] sm:text-4xl">
            From the post to the follow-up.
          </h2>
        </div>
        <div
          ref={tabListRef}
          role="tablist"
          aria-orientation="horizontal"
          aria-label="How Halo Aid works"
          className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] xl:shrink-0 xl:overflow-visible xl:pb-0 [&::-webkit-scrollbar]:hidden"
          onKeyDown={onKeyDown}
        >
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const selected = index === active;
            return (
              <button
                key={step.title}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${index}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${index}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => choose(index)}
                className={`relative inline-flex shrink-0 items-center gap-2 overflow-hidden rounded-full px-3.5 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--halo-blue))] focus-visible:ring-offset-2 ${
                  selected
                    ? "bg-[hsl(var(--halo-blue))] text-white"
                    : "border border-[hsl(var(--halo-blue))]/25 bg-white text-[hsl(var(--halo-navy))]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {step.title}
                {selected && showProgress ? (
                  <span
                    aria-hidden
                    className="halo-tab-progress absolute inset-x-0 bottom-0 h-0.5 bg-white/80"
                    style={{
                      animationPlayState:
                        paused || !inView ? "paused" : "running",
                    }}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:mt-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
        <div className="grid">
          {STEPS.map((step, index) => {
            const selected = index === active;
            return (
              <div
                key={step.title}
                ref={(node) => {
                  if (!node) return;
                  if (selected) node.removeAttribute("inert");
                  else node.setAttribute("inert", "");
                }}
                role="tabpanel"
                id={`${baseId}-panel-${index}`}
                aria-labelledby={`${baseId}-tab-${index}`}
                className={`col-start-1 row-start-1 ${
                  selected ? "opacity-100" : "pointer-events-none opacity-0"
                } ${motion === "reduce" ? "" : "transition-opacity duration-200"}`}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[hsl(var(--halo-blue))]">
                  {step.title}
                </p>
                <h3 className="mt-2 text-[1.65rem] font-bold leading-tight tracking-tight text-[hsl(var(--halo-navy))]">
                  {step.headline}
                </h3>
                <p className="mt-3 text-base leading-6 text-[hsl(var(--halo-ink))]/75">
                  {step.body}
                </p>
                <ul className="mt-6 space-y-3">
                  {step.points.map((point) => (
                    <li key={point.title}>
                      <p className="text-sm font-semibold text-[hsl(var(--halo-navy))]">
                        {point.title}
                      </p>
                      <p className="mt-0.5 text-sm leading-5 text-[hsl(var(--halo-ink))]/70">
                        {point.body}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="relative grid">
          <div
            aria-hidden
            className="pointer-events-none absolute left-4 top-8 -z-10 h-[calc(100%-1.5rem)] w-[calc(100%-0.75rem)] rounded-[2rem] bg-[hsl(var(--halo-wash))]"
          />
          {STEPS.map((step, index) => {
            const selected = index === active;
            return (
              <div
                key={step.title}
                aria-hidden={!selected}
                className={`col-start-1 row-start-1 ${
                  selected ? "opacity-100" : "pointer-events-none opacity-0"
                } ${motion === "reduce" ? "" : "transition-opacity duration-200"}`}
              >
                <BrowserFrame label={step.label}>{step.picture}</BrowserFrame>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
