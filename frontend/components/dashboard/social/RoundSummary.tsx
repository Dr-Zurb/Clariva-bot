"use client";

import { useEffect, useState } from "react";
import { listSocialCardTimeline, type SocialCardTimelineStep } from "./social-cards";

function daysBetween(start: string, end: string): number {
  const span = new Date(end).getTime() - new Date(start).getTime();
  return Math.max(0, Math.round(span / 86_400_000));
}

export function roundSummaryLine(
  steps: readonly SocialCardTimelineStep[],
  name: string
): string | null {
  if (steps.length === 0) return null;
  const handoffs = [...new Set(steps.map((step) => step.handoff))].sort((a, b) => a - b);
  const latest = handoffs[handoffs.length - 1];
  const current = steps.filter((step) => step.handoff === latest);
  const cuts = current.filter((step) => step.step === "cut").length;
  const rounds = current.filter((step) => step.step === "sent").length;
  const extras = current.filter((step) => step.step === "sent" && step.extra).length;
  let withEditor = 0;
  let withDoctor = 0;
  current.forEach((step, index) => {
    const next = current[index + 1];
    if (!next) return;
    const days = daysBetween(step.when, next.when);
    if (step.step === "handed" || step.step === "sent") withEditor += days;
    if (step.step === "cut") withDoctor += days;
  });
  const who = name.trim() || "the editor";
  const parts = [
    who,
    `${cuts} cuts`,
    `${rounds} rounds`,
    extras > 0 ? `${extras} extra` : null,
    withEditor > 0 ? `${withEditor} days with ${who}` : null,
    withDoctor > 0 ? `${withDoctor} days with you` : null,
  ].filter((part): part is string => Boolean(part));
  const earlier = handoffs.length - 1;
  return earlier > 0 ? `${parts.join(" · ")} · and ${earlier} earlier handoff` : parts.join(" · ");
}

export function RoundSummary({
  token,
  cardId,
  stage,
  editorName,
}: {
  token: string;
  cardId: string;
  stage: string;
  editorName: string | null;
}): JSX.Element | null {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (stage !== "ready" && stage !== "posted") return;
    let gone = false;
    void listSocialCardTimeline(token, cardId)
      .then((steps) => {
        if (!gone) setLine(roundSummaryLine(steps, editorName ?? ""));
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [token, cardId, stage, editorName]);
  if (!line) return null;
  return <p className="px-4 pt-3 text-xs text-muted-foreground">{line}</p>;
}
