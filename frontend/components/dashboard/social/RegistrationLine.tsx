"use client";

/**
 * The name, qualification, and registration number on a doctor's post.
 * A post or a reel ends its caption with it. A story shows it to copy.
 */

import { useCallback, useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { captionLimit } from "./registration-line";
import {
  getRegistrationLine,
  type SocialCardFormat,
  type SocialRegistrationLine,
} from "./social-cards";

export type RegistrationLoad = {
  data: SocialRegistrationLine | null;
  failed: boolean;
  retry: () => void;
};

export function useRegistrationLine(token: string, enabled: boolean): RegistrationLoad {
  const [data, setData] = useState<SocialRegistrationLine | null>(null);
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);
  const retry = useCallback(() => setTurn((current) => current + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let gone = false;
    setFailed(false);
    getRegistrationLine(token)
      .then((next) => {
        if (!gone) setData(next);
      })
      .catch(() => {
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
    };
  }, [enabled, token, turn]);

  // The missing part is filled in on another tab, so look again on the way back.
  const incomplete = enabled && data !== null && data.status !== "ready";
  useEffect(() => {
    if (!incomplete) return;
    window.addEventListener("focus", retry);
    return () => window.removeEventListener("focus", retry);
  }, [incomplete, retry]);

  return { data, failed, retry };
}

function SettingsLink({ href, children }: { href: string; children: string }): JSX.Element {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
      {children}
    </a>
  );
}

export function RegistrationLine({
  load,
  format,
  caption,
  off,
  busy,
  inCaption = false,
  onChange,
}: {
  load: RegistrationLoad;
  format: SocialCardFormat;
  caption: string;
  off: boolean;
  busy: boolean;
  /** Ready already shows the finished caption, so the line is not repeated. */
  inCaption?: boolean;
  onChange: (off: boolean) => void;
}): JSX.Element {
  const [copied, setCopied] = useState(false);
  const { data, failed, retry } = load;
  const box = "rounded-xl border border-border px-3 py-2 text-xs text-muted-foreground";

  if (!data) {
    return failed ? (
      <p role="alert" className={cn(box, "flex items-center justify-between gap-2")}>
        <span>Could not load your registration line.</span>
        <button type="button" onClick={retry} className="shrink-0 text-foreground underline">
          Try again
        </button>
      </p>
    ) : (
      <p role="status" className={box}>
        Loading your registration line
      </p>
    );
  }

  const { line, status } = data;
  if (!line) {
    return (
      <p className={box}>
        A doctor’s post should show a registration number.{" "}
        {status === "in_review" ? (
          "We are checking yours. It is added here after that."
        ) : (
          <>
            <SettingsLink href="/dashboard/get-verified">Get verified</SettingsLink> to add yours here.
          </>
        )}
      </p>
    );
  }

  const story = format === "story";
  const over = story || off ? 0 : caption.trim().length - captionLimit(caption, line);
  return (
    <div role="group" aria-label="Registration line" className={cn(box, "space-y-1.5")}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-foreground">Registration line</span>
        {story ? (
          <button
            type="button"
            aria-label={copied ? "Copied" : "Copy registration line"}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted"
            onClick={() => {
              void navigator.clipboard.writeText(line).then(() => setCopied(true));
            }}
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        ) : (
          <button
            type="button"
            aria-label="Registration line"
            aria-pressed={!off}
            disabled={busy}
            onClick={() => onChange(!off)}
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50",
              off ? "bg-muted" : "bg-primary"
            )}
          >
            <span
              className={cn(
                "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                off ? "translate-x-0" : "translate-x-5"
              )}
            />
          </button>
        )}
      </div>
      {off && !story ? (
        <p>Taken off this post. The medical council asks doctors to show it on every post.</p>
      ) : (
        <>
          {inCaption && !story && over <= 0 ? null : (
            <p className="select-text whitespace-pre-wrap text-sm text-foreground [overflow-wrap:anywhere]">{line}</p>
          )}
          {over > 0 ? (
            <p role="status" className="text-destructive">
              {`The caption is too long to add this. Remove ${over} ${over === 1 ? "character" : "characters"}, or it goes out without the line.`}
            </p>
          ) : (
            <p>
              {story
                ? "A story has no caption. Put this on the picture or video."
                : "Added at the end of the caption."}
            </p>
          )}
          {status === "no_qualification" ? (
            <p>
              Your qualification is missing. Add it in{" "}
              <SettingsLink href="/dashboard/settings/practice-setup/practice-info">Practice info</SettingsLink>.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
