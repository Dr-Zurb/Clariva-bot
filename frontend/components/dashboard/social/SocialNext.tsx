"use client";

/**
 * What worked, then the ideas AxoAid added this week. Each loads on its own.
 * The ideas are ordinary cards on the board; this is a second way to see them.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteSocialCard } from "./social-cards";
import {
  addNextIdeas,
  getNextIdeas,
  getWhatWorked,
  type NextIdea,
  type NextIdeas,
  type WhatWorked,
  type WorkedPost,
} from "./social-next";

const CARD = "rounded-lg border border-border bg-card px-4 py-4";
const HEADING = "text-base font-medium text-foreground";
const FORMAT = { post: "Post", reel: "Reel" } as const;

function dayText(iso: string, options: Intl.DateTimeFormatOptions, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-IN", { ...options, timeZone }).format(new Date(iso));
}

/** `ymd` is a plain date, so it is not moved into another timezone. */
function mondayText(ymd: string): string {
  return dayText(`${ymd}T00:00:00Z`, { weekday: "long", day: "numeric", month: "long" }, "UTC");
}

function Waiting({ what }: { what: string }): JSX.Element {
  return (
    <div className={CARD} aria-busy="true">
      <p className="sr-only" role="status">
        Loading {what}.
      </p>
      <div aria-hidden="true" className="space-y-3">
        <div className="h-5 w-40 rounded bg-muted motion-safe:animate-pulse" />
        <div className="h-4 w-full max-w-md rounded bg-muted/70 motion-safe:animate-pulse" />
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

function Worked({ post }: { post: WorkedPost }): JSX.Element {
  return (
    <li className="border-t border-border py-3">
      <p className="text-sm font-medium text-foreground [overflow-wrap:anywhere]">{post.title}</p>
      <p className="text-xs text-muted-foreground">
        {[
          FORMAT[post.format],
          dayText(post.postedAt, { weekday: "long", day: "numeric", month: "short" }),
          post.topic,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {post.facts.map((fact) => (
        <p key={fact} className="mt-1 text-sm text-foreground">
          {fact}
        </p>
      ))}
      {post.url ? (
        <a
          href={post.url}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-block text-sm text-foreground underline"
        >
          Open on Instagram
        </a>
      ) : null}
    </li>
  );
}

function workedLine(worked: WhatWorked): string {
  switch (worked.state) {
    case "off":
      return "Connect Instagram, and this shows which posts did better than usual.";
    case "reconnect":
      return "Connect Instagram again, so we can read the numbers of your posts.";
    case "reading":
      return "We are still reading the numbers of your posts. This can take a few hours.";
    case "unavailable":
      return "Instagram did not answer, so we could not compare your posts. Look again later.";
    case "early": {
      const count = worked.need?.count ?? 0;
      const what = worked.need?.format === "post" ? "post" : "reel";
      return `Too early to tell. This needs ${count} more ${count === 1 ? `${what}, at least 7 days old.` : `${what}s, each at least 7 days old.`}`;
    }
    case "steady":
      return "No post did much better than your usual.";
    case "ready":
      return worked.pattern ?? "Each one is compared with your own usual.";
  }
}

function WorkedSection({ worked }: { worked: WhatWorked }): JSX.Element {
  return (
    <section aria-label="What worked" className={CARD}>
      <h2 className={HEADING}>What worked</h2>
      <p className="mt-1 text-sm text-muted-foreground">{workedLine(worked)}</p>
      {worked.posts.length > 0 ? (
        <ul className="mt-3 [&>li:last-child]:pb-0">
          {worked.posts.map((post) => (
            <Worked key={post.id} post={post} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function ideasLine(next: NextIdeas): string {
  switch (next.state) {
    case "no_plan":
      return "Save your plan above, and AxoAid adds ideas to your board each week.";
    case "off":
      return "Weekly ideas are off. You can turn them on under Change plan.";
    case "not_agreed":
      return "Open AxoAid and agree to it first. Then it can add ideas here.";
    case "ready":
      return `AxoAid can add ${next.perWeek} ideas for this week. This counts as 1 AxoAid question.`;
    case "working":
      return "AxoAid is writing this week’s ideas. Look again in a minute.";
    case "full":
      return `${next.ideas.length} ideas are waiting. AxoAid adds more after you use some or remove some.`;
    default:
      return next.ideas.length > 0
        ? `These are in Ideas on your board. More come on ${mondayText(next.nextOn)}.`
        : `You have gone through this week’s ideas. More come on ${mondayText(next.nextOn)}.`;
  }
}

function IdeaRow({
  idea,
  busy,
  onOpen,
  onDrop,
}: {
  idea: NextIdea;
  busy: boolean;
  onOpen: () => void;
  onDrop: () => void;
}): JSX.Element {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border py-3">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-sm font-medium text-foreground [overflow-wrap:anywhere]">{idea.title}</p>
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{idea.reason}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} aria-label={`Open ${idea.title}`} onClick={onOpen}>
          Open
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          aria-label={`Not for me: ${idea.title}`}
          onClick={onDrop}
        >
          Not for me
        </Button>
      </div>
    </li>
  );
}

export function SocialNext({
  token,
  planRevision,
  onOpen,
  onWorked,
}: {
  token: string;
  /** Goes up when the plan is saved, so the ideas are read again. */
  planRevision: number;
  onOpen: (cardId: string) => void;
  /** Tells the page whether posts are shown here, so it does not list them twice. */
  onWorked: (shown: boolean) => void;
}): JSX.Element {
  const [worked, setWorked] = useState<WhatWorked | null>(null);
  const [workedFailed, setWorkedFailed] = useState(false);
  const [next, setNext] = useState<NextIdeas | null>(null);
  const [nextFailed, setNextFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [dropping, setDropping] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Only the newest answer counts, and none after leaving the page. */
  const workedTurn = useRef(0);
  const nextTurn = useRef(0);

  const loadWorked = useCallback(async (): Promise<void> => {
    const turn = (workedTurn.current += 1);
    setWorkedFailed(false);
    try {
      const answer = await getWhatWorked(token);
      if (turn !== workedTurn.current) return;
      setWorked(answer);
      onWorked(answer.posts.length > 0);
    } catch {
      if (turn === workedTurn.current) setWorkedFailed(true);
    }
  }, [token, onWorked]);

  const loadNext = useCallback(async (): Promise<void> => {
    const turn = (nextTurn.current += 1);
    setNextFailed(false);
    try {
      const answer = await getNextIdeas(token);
      if (turn === nextTurn.current) setNext(answer);
    } catch {
      if (turn === nextTurn.current) setNextFailed(true);
    }
  }, [token]);

  useEffect(() => {
    void loadWorked();
    return () => {
      workedTurn.current += 1;
    };
  }, [loadWorked]);

  useEffect(() => {
    void loadNext();
    return () => {
      nextTurn.current += 1;
    };
  }, [loadNext, planRevision]);

  async function add(): Promise<void> {
    if (adding) return;
    const turn = (nextTurn.current += 1);
    setAdding(true);
    setError(null);
    try {
      const answer = await addNextIdeas(token);
      if (turn === nextTurn.current) setNext(answer);
    } catch (err: unknown) {
      if (turn === nextTurn.current) setError(err instanceof Error ? err.message : "AxoAid could not answer just now.");
    } finally {
      setAdding(false);
    }
  }

  async function drop(idea: NextIdea): Promise<void> {
    if (dropping) return;
    setDropping(idea.id);
    setError(null);
    try {
      await deleteSocialCard(token, idea.id);
      setNext((current) =>
        current ? { ...current, ideas: current.ideas.filter((known) => known.id !== idea.id) } : current
      );
      void loadNext();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not remove the idea.");
    } finally {
      setDropping(null);
    }
  }

  return (
    <div className="space-y-4 px-1 py-2">
      {workedFailed ? (
        <Failed onRetry={() => void loadWorked()}>Could not load what worked.</Failed>
      ) : worked ? (
        <WorkedSection worked={worked} />
      ) : (
        <Waiting what="what worked" />
      )}
      {nextFailed ? (
        <Failed onRetry={() => void loadNext()}>Could not load your ideas.</Failed>
      ) : !next ? (
        <Waiting what="your ideas" />
      ) : next.state === "unavailable" && next.ideas.length === 0 ? null : (
        <section aria-label="Ideas from AxoAid" className={CARD}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 basis-64">
              <h2 className={HEADING}>Ideas from AxoAid</h2>
              <p className="mt-1 text-sm text-muted-foreground" role="status">
                {adding ? "AxoAid is writing. This takes a few seconds." : ideasLine(next)}
              </p>
            </div>
            {next.state === "ready" ? (
              <Button type="button" size="sm" disabled={adding} onClick={() => void add()}>
                {adding ? "AxoAid is thinking" : "Get this week’s ideas"}
              </Button>
            ) : next.state === "working" ? (
              <Button type="button" variant="outline" size="sm" onClick={() => void loadNext()}>
                Look again
              </Button>
            ) : null}
          </div>
          {next.ideas.length > 0 ? (
            <ul className="mt-3 [&>li:last-child]:pb-0">
              {next.ideas.map((idea) => (
                <IdeaRow
                  key={idea.id}
                  idea={idea}
                  busy={dropping !== null}
                  onOpen={() => onOpen(idea.id)}
                  onDrop={() => void drop(idea)}
                />
              ))}
            </ul>
          ) : null}
          {error ? (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </section>
      )}
    </div>
  );
}
