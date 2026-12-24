"use client";

/**
 * Social on a plan without it. The doctor can look at every tab and use none
 * of it: a sample board, or their own posts if they had Social before. The
 * way in stays at the top. The server refuses changes too.
 */

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { PlanMoveButton } from "@/components/plan/PlanMoveButton";
import type { DoctorPlan } from "@/lib/api/plan";
import { formatNumber } from "@/lib/format-date";
import { CREATOR_PRICE, creatorAdds } from "@/lib/plan/words";
import { cn } from "@/lib/utils";
import {
  LOCKED_COLUMNS,
  addDays,
  ownSocial,
  sampleSocial,
  weekStart,
  type LockedSocial,
} from "./locked-posts";
import { listSocialCards } from "./social-cards";
import { SocialWait } from "./SocialWait";

type Tab = "content" | "schedule" | "analytics";

const TABS: readonly { id: Tab; label: string }[] = [
  { id: "content", label: "Content" },
  { id: "schedule", label: "Schedule" },
  { id: "analytics", label: "Analytics" },
];

const KEPT = "Your posts are kept, but none go out while Social is locked.";

function offerWords(plan: DoctorPlan, own: boolean): { title: string; text: string } {
  const price = `Creator is ${CREATOR_PRICE} a month before GST, ${creatorAdds(plan)} more than you pay now.`;
  if (own) {
    return { title: "Social is locked on Clinic.", text: `${KEPT} ${price}` };
  }
  return { title: "Plan your posts, and see which ones bring patients.", text: price };
}

function Offer({ token, plan, own }: { token: string; plan: DoctorPlan; own: boolean }): JSX.Element {
  const words = offerWords(plan, own);
  return (
    <section
      aria-label="Open Social"
      className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary/30 bg-primary/5 px-4 py-4"
    >
      <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <p className="font-medium text-foreground">{words.title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{words.text}</p>
        </div>
      </div>
      {plan.canChange ? (
        <PlanMoveButton token={token} plan={plan} to="creator" />
      ) : (
        <p className="text-sm text-foreground">
          Your price was agreed with us. Write to{" "}
          <a
            href="mailto:founder@axolem.com?subject=My%20Axolem%20plan"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            founder@axolem.com
          </a>{" "}
          to add Social.
        </p>
      )}
    </section>
  );
}

function Board({ data }: { data: LockedSocial }): JSX.Element {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      {LOCKED_COLUMNS.map((column) => {
        const posts = data.posts.filter((post) => post.stage === column.stage);
        return (
          <section
            key={column.stage}
            aria-label={column.label}
            className="flex flex-col rounded-lg bg-muted/40 md:min-h-[14rem] xl:min-h-[22rem]"
          >
            <div className="flex items-center justify-between px-3 py-2">
              <h2 className="text-sm font-medium text-foreground">{column.label}</h2>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-background px-1.5 text-xs text-muted-foreground">
                {posts.length}
              </span>
            </div>
            <ul className="flex flex-col gap-2 px-2 pb-2">
              {posts.map((post) => (
                <li key={post.id} className="rounded-lg border border-border bg-background px-3.5 py-3">
                  <p className="line-clamp-2 text-sm font-medium leading-5 text-foreground">{post.title}</p>
                  {post.line ? <p className="mt-1 text-xs text-muted-foreground">{post.line}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Week({ data, now }: { data: LockedSocial; now: Date }): JSX.Element {
  const start = weekStart(now);
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const inWeek = data.plan.filter((item) => item.at >= start && item.at < addDays(start, 7));
  return (
    <div className="space-y-3">
      {inWeek.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing is planned this week.</p>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <div className="grid min-h-[20rem] min-w-[48rem] grid-cols-7">
          {days.map((day) => {
            const today = day.toDateString() === now.toDateString();
            return (
              <section
                key={day.toISOString()}
                aria-label={day.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
                className="border-l border-border first:border-l-0"
              >
                <h2 className="flex flex-col items-center gap-1 px-1 py-2 text-xs text-muted-foreground">
                  {day.toLocaleDateString("en-IN", { weekday: "short" })}
                  <span
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center rounded-full text-sm",
                      today ? "bg-primary font-medium text-primary-foreground" : "text-foreground"
                    )}
                  >
                    {day.getDate()}
                  </span>
                </h2>
                <ul className="flex flex-col gap-1 px-1.5 pb-2">
                  {inWeek
                    .filter((item) => item.at.toDateString() === day.toDateString())
                    .map((item) => (
                      <li key={item.id} className="rounded-md bg-primary/10 px-2 py-1.5 text-xs text-foreground">
                        <span className="block text-muted-foreground">
                          {item.kind}, {item.at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                        </span>
                        <span className="line-clamp-3">{item.title}</span>
                      </li>
                    ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Results({ data }: { data: LockedSocial }): JSX.Element {
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {data.tiles.map((tile) => (
          <div key={tile.label} className="rounded-lg border border-border bg-card px-4 py-3">
            <dt className="text-sm text-muted-foreground">{tile.label}</dt>
            <dd className="mt-1 text-2xl font-semibold text-foreground">{formatNumber(tile.value)}</dd>
          </div>
        ))}
      </dl>
      {data.results.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing has been posted.</p>
      ) : (
        <section aria-label="Posts" className="space-y-2">
          <h2 className="text-sm font-medium text-foreground">Posts that brought patients</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {data.results.map((post) => (
              <li key={post.id} className="flex items-baseline justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground">{post.title}</span>
                  <span className="block text-xs text-muted-foreground">{post.line}</span>
                </span>
                <span className="shrink-0 text-sm font-medium text-foreground">
                  {post.visits === 1 ? "1 visit booked" : `${formatNumber(post.visits)} visits booked`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function SocialLocked({ token, plan }: { token: string; plan: DoctorPlan }): JSX.Element {
  const [tab, setTab] = useState<Tab>("content");
  const [now] = useState(() => new Date());
  const [data, setData] = useState<{ own: boolean; social: LockedSocial } | null>(null);

  useEffect(() => {
    let gone = false;
    const sample = () => ({ own: false, social: sampleSocial(now) });
    listSocialCards(token)
      .then((cards) => {
        if (!gone) setData(cards.length > 0 ? { own: true, social: ownSocial(cards) } : sample());
      })
      .catch(() => {
        if (!gone) setData(sample());
      });
    return () => {
      gone = true;
    };
  }, [token, now]);

  return (
    <div className="flex min-h-full flex-1 flex-col gap-4 md:h-full md:min-h-0">
      <h1 className="text-2xl font-semibold text-foreground">Social</h1>
      {data ? (
        <>
          <Offer token={token} plan={plan} own={data.own} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
            <div role="tablist" aria-label="Social sections" className="flex flex-wrap gap-2">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`social-locked-tab-${item.id}`}
                  aria-selected={tab === item.id}
                  aria-controls="social-locked-panel"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm transition-colors",
                    tab === item.id
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              {data.own ? "Your posts, locked" : "Sample"}
            </span>
          </div>
          <div
            role="tabpanel"
            id="social-locked-panel"
            aria-labelledby={`social-locked-tab-${tab}`}
            className="flex-1 cursor-not-allowed select-none pb-4 opacity-60 grayscale md:min-h-0 md:overflow-y-auto"
          >
            {tab === "content" ? <Board data={data.social} /> : null}
            {tab === "schedule" ? <Week data={data.social} now={now} /> : null}
            {tab === "analytics" ? <Results data={data.social} /> : null}
          </div>
        </>
      ) : (
        <SocialWait />
      )}
    </div>
  );
}
