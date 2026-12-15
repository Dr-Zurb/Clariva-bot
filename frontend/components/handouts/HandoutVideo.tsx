"use client";

/** Plays a guide: a YouTube video, or a video file of the doctor. */

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface HandoutVideoProps {
  title: string;
  youtubeId: string | null;
  /** The file, or the video on its own site. */
  url: string;
  className?: string;
}

/** Put it on the page only after a tap: that is when YouTube is first contacted. */
export function HandoutVideo({ title, youtubeId, url, className }: HandoutVideoProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={cn("grid gap-2", className)}>
      {youtubeId ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&playsinline=1&rel=0`}
          title={title}
          className="aspect-video max-h-[70vh] w-full rounded-md bg-black"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          // YouTube does not play without it. It is told the site, not the page.
          referrerPolicy="strict-origin"
        />
      ) : failed ? (
        <p role="alert" className="text-sm">
          This video cannot play here.
        </p>
      ) : (
        <video
          src={url}
          title={title}
          className="max-h-[70vh] w-full rounded-md bg-black"
          controls
          autoPlay
          playsInline
          onError={() => setFailed(true)}
        />
      )}
      {youtubeId || failed ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 justify-self-start text-sm underline underline-offset-2"
        >
          {youtubeId ? "Open in YouTube" : "Open the video"}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      ) : null}
    </div>
  );
}
