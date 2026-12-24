"use client";

/**
 * The top of Analytics: the Instagram check-up, then the plan. Each loads on
 * its own, so the plan still works when Instagram does not answer.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Circle, Copy, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PostingPlanCard } from "./PostingPlanCard";
import {
  getPostingPlan,
  getSocialCheckUp,
  type CheckUpFix,
  type CheckUpLine,
  type PostingPlan,
  type SocialCheckUpReport,
} from "./social-check-up";

const CONNECT = "/dashboard/settings/integrations";
/** The most posts one check-up reads. */
const POSTS_READ_MAX = 50;

const CARD = "rounded-lg border border-border bg-card px-4 py-4";

function CopyBio({ bio }: { bio: string }): JSX.Element {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <div className="mt-2 space-y-2">
      <p className="select-text whitespace-pre-wrap rounded-md bg-muted px-3 py-2 text-sm text-foreground [overflow-wrap:anywhere]">
        {bio}
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            navigator.clipboard.writeText(bio).then(
              () => setState("copied"),
              () => setState("failed")
            );
          }}
        >
          {state === "copied" ? (
            <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          )}
          {state === "copied" ? "Copied" : "Copy new bio"}
        </Button>
        <p className="text-xs text-muted-foreground" role="status">
          {state === "failed" ? "Could not copy. Select the words and copy them." : "Paste it in Instagram, under Edit profile."}
        </p>
      </div>
    </div>
  );
}

function Fix({ fix, place }: { fix: CheckUpFix; place: number }): JSX.Element {
  return (
    <li className="flex gap-3 border-t border-border py-3">
      <span
        aria-hidden="true"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary"
      >
        {place}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{fix.title}</p>
        {fix.detail ? <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{fix.detail}</p> : null}
        {fix.bio ? <CopyBio bio={fix.bio} /> : null}
        {fix.links.length > 0 ? (
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {fix.links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-foreground underline"
              >
                {link.label}
              </a>
            ))}
          </p>
        ) : null}
      </div>
    </li>
  );
}

const STATE = {
  done: { word: "Done", Icon: Check, tone: "text-primary" },
  todo: { word: "To do", Icon: Circle, tone: "text-foreground" },
  unknown: { word: "Not checked", Icon: Minus, tone: "text-muted-foreground" },
} as const;

function Line({ line }: { line: CheckUpLine }): JSX.Element {
  const { word, Icon, tone } = STATE[line.state];
  return (
    <li className="flex gap-3 py-2">
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-foreground">{line.label}</p>
        {line.note ? <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{line.note}</p> : null}
      </div>
      <span className={`shrink-0 text-xs ${tone}`}>{word}</span>
    </li>
  );
}

function postsRead(count: number): string {
  if (count === 0) return "no posts yet";
  if (count === 1) return "1 post read";
  return count >= POSTS_READ_MAX ? `last ${count} posts read` : `${count} posts read`;
}

function Connected({
  report,
  busy,
  onAgain,
}: {
  report: SocialCheckUpReport;
  busy: boolean;
  onAgain: () => void;
}): JSX.Element {
  const [all, setAll] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-medium text-foreground">Your Instagram check-up</h2>
          <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {[report.username ? `@${report.username}` : null, postsRead(report.postsRead)].filter(Boolean).join(", ")}
          </p>
        </div>
        <p className="text-2xl font-medium text-foreground" role="status">
          {report.done} of {report.total} done
        </p>
      </div>
      {report.fixes.length > 0 ? (
        <ol className="mt-3">
          {report.fixes.map((fix, at) => (
            <Fix key={fix.id} fix={fix} place={at + 1} />
          ))}
        </ol>
      ) : (
        <p className="mt-3 border-t border-border py-3 text-sm text-foreground">Nothing to fix right now.</p>
      )}
      {all ? (
        <ul id="check-up-lines" className="border-t border-border py-2">
          {report.lines.map((line) => (
            <Line key={line.id} line={line} />
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={all}
          aria-controls={all ? "check-up-lines" : undefined}
          onClick={() => setAll((current) => !current)}
        >
          {all ? "Hide the list" : `See all ${report.lines.length}`}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onAgain}>
          {busy ? "Checking" : "Check again"}
        </Button>
        <p className="text-xs text-muted-foreground">We read your page when you open this. We save only its numbers, not your bio or captions.</p>
      </div>
    </>
  );
}

function NotRead({ report, busy, onAgain }: { report: SocialCheckUpReport; busy: boolean; onAgain: () => void }): JSX.Element {
  const waiting = report.instagram === "unavailable";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-base font-medium text-foreground">Your Instagram check-up</h2>
        <p className="text-sm text-muted-foreground" role={waiting ? "alert" : undefined}>
          {waiting
            ? "Instagram did not answer. Your plan still works."
            : report.instagram === "reconnect"
              ? "Connect Instagram again, so we can read your page."
              : "Connect Instagram to see what to fix on your page. Your plan works without it."}
        </p>
      </div>
      {waiting ? (
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onAgain}>
          {busy ? "Checking" : "Try again"}
        </Button>
      ) : (
        <Button asChild size="sm">
          <a href={CONNECT}>{report.instagram === "reconnect" ? "Connect again" : "Connect Instagram"}</a>
        </Button>
      )}
    </div>
  );
}

function Waiting({ what }: { what: string }): JSX.Element {
  return (
    <div className={CARD} aria-busy="true">
      <p className="sr-only" role="status">
        Loading {what}.
      </p>
      <div aria-hidden="true" className="space-y-3">
        <div className="h-5 w-48 rounded bg-muted motion-safe:animate-pulse" />
        <div className="h-4 w-full max-w-md rounded bg-muted/70 motion-safe:animate-pulse" />
        <div className="h-4 w-full max-w-sm rounded bg-muted/70 motion-safe:animate-pulse" />
      </div>
    </div>
  );
}

function Failed({ children, onRetry }: { children: string; onRetry: () => void }): JSX.Element {
  return (
    <div className={`${CARD} flex flex-wrap items-center justify-between gap-3`}>
      <p className="text-sm text-destructive" role="alert">
        {children}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function SocialCheckUp({ token, onPlanSaved }: { token: string; onPlanSaved?: () => void }): JSX.Element {
  const [report, setReport] = useState<SocialCheckUpReport | null>(null);
  const [checking, setChecking] = useState(true);
  const [checkFailed, setCheckFailed] = useState(false);
  const [plan, setPlan] = useState<PostingPlan | null | undefined>(undefined);
  const [planFailed, setPlanFailed] = useState(false);
  /** Only the newest answer counts, and none after leaving the page. */
  const checkTurn = useRef(0);
  const planTurn = useRef(0);

  const check = useCallback(
    async (again: boolean): Promise<void> => {
      const turn = (checkTurn.current += 1);
      setChecking(true);
      setCheckFailed(false);
      try {
        const next = await getSocialCheckUp(token, again);
        if (turn === checkTurn.current) setReport(next);
      } catch {
        if (turn === checkTurn.current) setCheckFailed(true);
      } finally {
        if (turn === checkTurn.current) setChecking(false);
      }
    },
    [token]
  );

  const loadPlan = useCallback(async (): Promise<void> => {
    const turn = (planTurn.current += 1);
    setPlanFailed(false);
    try {
      const next = await getPostingPlan(token);
      if (turn === planTurn.current) setPlan(next);
    } catch {
      if (turn === planTurn.current) setPlanFailed(true);
    }
  }, [token]);

  useEffect(() => {
    void check(false);
    void loadPlan();
    return () => {
      checkTurn.current += 1;
      planTurn.current += 1;
    };
  }, [check, loadPlan]);

  return (
    <div className="space-y-4 px-1 py-2">
      {checkFailed ? (
        <Failed onRetry={() => void check(false)}>Could not load your check-up.</Failed>
      ) : !report ? (
        <Waiting what="your check-up" />
      ) : (
        <section aria-label="Instagram check-up" className={CARD}>
          {report.instagram === "connected" ? (
            <Connected report={report} busy={checking} onAgain={() => void check(true)} />
          ) : (
            <NotRead report={report} busy={checking} onAgain={() => void check(true)} />
          )}
        </section>
      )}
      {planFailed ? (
        <Failed onRetry={() => void loadPlan()}>Could not load your plan.</Failed>
      ) : plan === undefined ? (
        <Waiting what="your plan" />
      ) : (
        <PostingPlanCard
          token={token}
          plan={plan}
          onSaved={(next) => {
            setPlan(next);
            onPlanSaved?.();
            // Some lines look at the plan. Instagram itself is not read again.
            void check(false);
          }}
        />
      )}
    </div>
  );
}
