"use client";

/** What a patient sees after scanning the QR code. Nothing about the patient is here. */

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { HandoutIcon } from "@/components/handouts/HandoutIcon";
import { HandoutVideo } from "@/components/handouts/HandoutVideo";
import { fetchSharedHandouts, sharedHandoutUrl } from "@/lib/api/handouts";
import { formatDateMedium } from "@/lib/format-date";
import { handoutKindLine } from "@/lib/handouts";
import type { PatientHandout, SharedHandouts } from "@/types/handout";

type State =
  | { phase: "loading" }
  | { phase: "ready"; shared: SharedHandouts }
  | { phase: "expired" | "unknown" | "error" };

const MESSAGES = {
  expired: {
    title: "This link has expired",
    text: "Please ask your clinic for a new prescription link.",
  },
  unknown: {
    title: "This link does not work",
    text: "Please scan the QR code on your prescription again, or ask your clinic.",
  },
  error: {
    title: "The guides could not be loaded",
    text: "Please check your internet connection and try again.",
  },
} as const;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900">
      <div className="mx-auto max-w-md">{children}</div>
    </main>
  );
}

const ROW =
  "flex w-full items-center gap-3 rounded-lg p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900";

function Guide({
  handout,
  code,
  playing,
  onToggle,
}: {
  handout: PatientHandout;
  code: string;
  playing: boolean;
  onToggle: () => void;
}) {
  const row = useRef<HTMLLIElement>(null);
  // The video that closes can be above this one, and would move it off the screen.
  useEffect(() => {
    if (playing) row.current?.scrollIntoView?.({ block: "nearest" });
  }, [playing]);

  const url = handout.linkUrl ?? sharedHandoutUrl(code, handout.id);
  const playsHere = Boolean(handout.youtubeId) || (handout.kind === "video" && !handout.linkUrl);
  const Arrow = playing ? ChevronDown : ChevronRight;

  const about = (
    <>
      <HandoutIcon kind={handout.kind} className="h-6 w-6 shrink-0 text-gray-500" />
      <span className="min-w-0 flex-1">
        <span className="block break-words font-medium">{handout.title}</span>
        <span className="block text-sm text-gray-600">{handoutKindLine(handout)}</span>
        <span className="block text-sm text-gray-600">
          Updated {formatDateMedium(handout.updatedAt)}
        </span>
      </span>
      <Arrow className="h-5 w-5 shrink-0 text-gray-400" aria-hidden />
    </>
  );

  return (
    <li
      ref={row}
      className="rounded-lg border border-gray-200 bg-white shadow-sm hover:border-gray-400"
    >
      {playsHere ? (
        <button type="button" className={ROW} aria-expanded={playing} onClick={onToggle}>
          {about}
        </button>
      ) : (
        <a href={url} target="_blank" rel="noopener noreferrer" className={ROW}>
          {about}
        </a>
      )}
      {/* Not before the tap, so the video site does not know who only looked at the list. */}
      {playing ? (
        <HandoutVideo
          title={handout.title}
          youtubeId={handout.youtubeId}
          url={url}
          className="px-4 pb-4"
        />
      ) : null}
    </li>
  );
}

export function SharedHandoutsPage({ code }: { code: string }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  // One at a time, so two videos never talk over each other.
  const [playingId, setPlayingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ phase: "loading" });
    try {
      setState({ phase: "ready", shared: await fetchSharedHandouts(code) });
    } catch (error) {
      const status = (error as { status?: number }).status;
      setState({
        phase: status === 410 ? "expired" : status === 404 || status === 400 ? "unknown" : "error",
      });
    }
  }, [code]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.phase === "loading") {
    return (
      <Shell>
        <div className="animate-pulse space-y-3" role="status" aria-label="Loading">
          <div className="h-6 w-2/3 rounded bg-gray-200" />
          <div className="h-20 rounded-lg bg-gray-200" />
          <div className="h-20 rounded-lg bg-gray-200" />
        </div>
      </Shell>
    );
  }

  if (state.phase !== "ready") {
    const message = MESSAGES[state.phase];
    return (
      <Shell>
        <div className="rounded-lg border border-gray-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold">{message.title}</h1>
          <p className="mt-2 text-sm text-gray-600">{message.text}</p>
          {state.phase === "error" ? (
            <button
              type="button"
              className="mt-4 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white"
              onClick={() => void load()}
            >
              Try again
            </button>
          ) : null}
        </div>
      </Shell>
    );
  }

  const { clinicName, handouts, expiresAt } = state.shared;
  return (
    <Shell>
      <h1 className="text-xl font-semibold">Your doctor&apos;s guides</h1>
      {clinicName ? <p className="mt-1 break-words text-gray-600">{clinicName}</p> : null}

      {handouts.length === 0 ? (
        <p className="mt-6 rounded-lg border border-gray-200 bg-white p-6 text-center text-sm text-gray-600 shadow-sm">
          There are no guides here now. Please ask your clinic.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {handouts.map((handout) => (
            <Guide
              key={handout.id}
              handout={handout}
              code={code}
              playing={playingId === handout.id}
              onToggle={() => setPlayingId((now) => (now === handout.id ? null : handout.id))}
            />
          ))}
        </ul>
      )}

      <p className="mt-6 text-sm text-gray-600">
        Follow your prescription first. If a guide says something different, ask your doctor.
      </p>
      <p className="mt-2 text-xs text-gray-500">
        This link works until {formatDateMedium(expiresAt)}.
      </p>
    </Shell>
  );
}
