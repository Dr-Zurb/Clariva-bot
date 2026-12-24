"use client";

/**
 * The doctor's plan for their Instagram page. AxoAid can fill it in. Nothing
 * is saved until the doctor presses Use this plan.
 */

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isHaloSenseEnabled } from "@/lib/liora/enabled";
import {
  PLAN_AUDIENCE_MAX,
  PLAN_LANGUAGE_MAX,
  PLAN_POSTS_MAX,
  PLAN_SERIES_MAX,
  PLAN_TOPICS_MAX,
  PLAN_TOPIC_MAX,
  savePostingPlan,
  suggestPostingPlan,
  type PostingPlan,
  type PostingPlanFields,
} from "./social-check-up";

const BLANK: PostingPlanFields = { topics: [], audience: "", language: "", postsPerWeek: 2, series: "" };
/** AxoAid adds one more than the posts a week, up to this. */
const IDEAS_A_WEEK_MAX = 6;
const PACES = Array.from({ length: PLAN_POSTS_MAX }, (_, at) => at + 1);

function paceLabel(count: number): string {
  return `${count} ${count === 1 ? "post" : "posts"} a week`;
}

function threeTopics(topics: readonly string[]): string[] {
  return Array.from({ length: PLAN_TOPICS_MAX }, (_, at) => topics[at] ?? "");
}

function PlanForm({
  token,
  start,
  weeklyIdeas,
  onSaved,
  onCancel,
}: {
  token: string;
  start: PostingPlanFields;
  weeklyIdeas: boolean;
  onSaved: (plan: PostingPlan) => void;
  onCancel?: () => void;
}): JSX.Element {
  const [fields, setFields] = useState<PostingPlanFields>({ ...start, topics: threeTopics(start.topics) });
  const [weekly, setWeekly] = useState(weeklyIdeas);
  const [busy, setBusy] = useState<"suggest" | "save" | null>(null);
  const [suggested, setSuggested] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function change(next: Partial<PostingPlanFields>): void {
    setFields((current) => ({ ...current, ...next }));
  }

  async function suggest(): Promise<void> {
    if (busy) return;
    setBusy("suggest");
    setError(null);
    try {
      const plan = await suggestPostingPlan(token);
      setFields({ ...plan, topics: threeTopics(plan.topics) });
      setSuggested(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "AxoAid could not answer just now.");
    } finally {
      setBusy(null);
    }
  }

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (busy) return;
    const topics = fields.topics.map((topic) => topic.trim()).filter(Boolean);
    if (topics.length === 0) {
      setError("Add at least one topic.");
      return;
    }
    setBusy("save");
    setError(null);
    try {
      const { audience, language, postsPerWeek, series } = fields;
      onSaved(
        await savePostingPlan(token, { topics, audience, language, postsPerWeek, series, weeklyIdeas: weekly })
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save the plan.");
      setBusy(null);
    }
  }

  const words = "block space-y-1 text-sm text-muted-foreground";
  return (
    <form className="space-y-4" onSubmit={(event) => void save(event)}>
      {isHaloSenseEnabled() ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" variant="outline" size="sm" disabled={busy !== null} onClick={() => void suggest()}>
            {busy === "suggest" ? "AxoAid is thinking" : suggested ? "Suggest again" : "Suggest with AxoAid"}
          </Button>
          <p className="text-xs text-muted-foreground" role="status">
            {suggested
              ? "AxoAid filled this in. Change anything you like."
              : "It uses your specialty, city and languages. This counts as 1 AxoAid question."}
          </p>
        </div>
      ) : null}
      <fieldset className="space-y-1" disabled={busy !== null}>
        <legend className="text-sm text-muted-foreground">Be known for</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {fields.topics.map((topic, at) => (
            <Input
              // The three places never move, so their position is their key.
              key={at}
              aria-label={`Topic ${at + 1}`}
              value={topic}
              maxLength={PLAN_TOPIC_MAX}
              placeholder={["For example, diabetes", "Second topic", "Third topic"][at]}
              onChange={(event) =>
                change({ topics: fields.topics.map((old, place) => (place === at ? event.target.value : old)) })
              }
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2" disabled={busy !== null}>
        <label className={words}>
          <span>Who you talk to</span>
          <Input
            value={fields.audience}
            className="text-foreground"
            maxLength={PLAN_AUDIENCE_MAX}
            placeholder="For example, young parents"
            onChange={(event) => change({ audience: event.target.value })}
          />
        </label>
        <label className={words}>
          <span>Language</span>
          <Input
            value={fields.language}
            className="text-foreground"
            maxLength={PLAN_LANGUAGE_MAX}
            placeholder="For example, Hindi and English"
            onChange={(event) => change({ language: event.target.value })}
          />
        </label>
        <label className={words}>
          <span>How often</span>
          <select
            value={fields.postsPerWeek}
            onChange={(event) => change({ postsPerWeek: Number(event.target.value) })}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground disabled:opacity-50"
          >
            {PACES.map((count) => (
              <option key={count} value={count}>
                {paceLabel(count)}
              </option>
            ))}
          </select>
        </label>
        <label className={words}>
          <span>One series that repeats</span>
          <Input
            value={fields.series}
            className="text-foreground"
            maxLength={PLAN_SERIES_MAX}
            placeholder="For example, one health myth a week"
            onChange={(event) => change({ series: event.target.value })}
          />
        </label>
      </fieldset>
      {isHaloSenseEnabled() ? (
        <label className="flex items-start gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={weekly}
            disabled={busy !== null}
            onChange={(event) => setWeekly(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
          />
          <span>
            AxoAid adds {Math.min(fields.postsPerWeek + 1, IDEAS_A_WEEK_MAX)} ideas to my board each week
            <span className="block text-xs text-muted-foreground">Each week counts as 1 AxoAid question.</span>
          </span>
        </label>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy !== null}>
          {busy === "save" ? "Saving" : "Use this plan"}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" size="sm" disabled={busy !== null} onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function Fact({ label, value }: { label: string; value: string }): JSX.Element | null {
  if (!value) return null;
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

export function PostingPlanCard({
  token,
  plan,
  onSaved,
}: {
  token: string;
  /** Null when there is no plan yet. */
  plan: PostingPlan | null;
  onSaved: (plan: PostingPlan) => void;
}): JSX.Element {
  const [changing, setChanging] = useState(false);
  return (
    <section aria-label="Your plan" className="space-y-4 rounded-lg border border-border bg-card px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-medium text-foreground">Your plan</h2>
        {plan && !changing ? (
          <Button type="button" variant="outline" size="sm" onClick={() => setChanging(true)}>
            Change plan
          </Button>
        ) : null}
      </div>
      {plan && !changing ? (
        <dl className="space-y-3">
          <div>
            <dt className="text-sm text-muted-foreground">Be known for</dt>
            <dd className="mt-1 flex flex-wrap gap-2">
              {plan.topics.map((topic) => (
                <span key={topic} className="rounded-md bg-primary/10 px-2.5 py-1 text-sm text-primary">
                  {topic}
                </span>
              ))}
            </dd>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Fact label="Who you talk to" value={plan.audience} />
            <Fact label="Language" value={plan.language} />
            <Fact label="How often" value={paceLabel(plan.postsPerWeek)} />
            <Fact label="Series" value={plan.series} />
          </div>
        </dl>
      ) : (
        <PlanForm
          token={token}
          start={plan ?? BLANK}
          weeklyIdeas={plan?.weeklyIdeas ?? true}
          onSaved={(next) => {
            setChanging(false);
            onSaved(next);
          }}
          onCancel={plan ? () => setChanging(false) : undefined}
        />
      )}
    </section>
  );
}
