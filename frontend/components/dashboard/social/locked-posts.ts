/**
 * What the locked Social page shows: a made-up sample, or the doctor's own
 * posts when they have some. Both are drawn the same way.
 */

import { makeLine } from "./make-plan";
import type { SocialCard, SocialCardFormat } from "./social-cards";

export type LockedStage = "thoughts" | "chosen" | "making" | "ready";

export type LockedPost = {
  id: string;
  title: string;
  stage: LockedStage;
  line: string;
};

export type LockedPlanItem = { id: string; title: string; at: Date; kind: "Make" | "Post" };

export type LockedResult = { id: string; title: string; line: string; visits: number };

export type LockedSocial = {
  posts: LockedPost[];
  plan: LockedPlanItem[];
  tiles: { label: string; value: number }[];
  results: LockedResult[];
};

export const LOCKED_COLUMNS: readonly { stage: LockedStage; label: string }[] = [
  { stage: "thoughts", label: "Ideas" },
  { stage: "chosen", label: "Chosen" },
  { stage: "making", label: "Making" },
  { stage: "ready", label: "Ready" },
];

const FORMAT: Record<SocialCardFormat, string> = { post: "Post", reel: "Reel", story: "Story" };

export function weekStart(now: Date): Date {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  day.setDate(day.getDate() - day.getDay());
  return day;
}

export function addDays(date: Date, days: number, hour = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, hour);
}

/** Made up. No doctor, patient, or real post is in it. */
export function sampleSocial(now: Date): LockedSocial {
  const start = weekStart(now);
  return {
    posts: [
      { id: "s1", stage: "thoughts", title: "Do you need sunscreen indoors?", line: "Reel" },
      { id: "s2", stage: "thoughts", title: "Questions I hear every week", line: "Post" },
      { id: "s3", stage: "thoughts", title: "A day in my clinic", line: "Story" },
      { id: "s4", stage: "chosen", title: "What happens on a first visit", line: "Reel · Start making Tuesday" },
      { id: "s5", stage: "chosen", title: "How to read a medicine strip", line: "Post · Start making Thursday" },
      { id: "s6", stage: "making", title: "Hair fall in the monsoon", line: "Reel · With your editor, cut 2" },
      { id: "s7", stage: "ready", title: "Three acne myths", line: "Reel · Goes out Wednesday, 7 pm" },
      { id: "s8", stage: "ready", title: "Clinic hours this festival week", line: "Post · Goes out Friday, 10 am" },
    ],
    plan: [
      { id: "p1", kind: "Make", title: "What happens on a first visit", at: addDays(start, 2, 11) },
      { id: "p2", kind: "Post", title: "Three acne myths", at: addDays(start, 3, 19) },
      { id: "p3", kind: "Make", title: "How to read a medicine strip", at: addDays(start, 4, 16) },
      { id: "p4", kind: "Post", title: "Clinic hours this festival week", at: addDays(start, 5, 10) },
    ],
    tiles: [
      { label: "Bookings", value: 52 },
      { label: "Posts", value: 9 },
      { label: "Views", value: 41200 },
    ],
    results: [
      { id: "r1", title: "Acne reel", line: "Reel · 19,800 views", visits: 31 },
      { id: "r2", title: "Dandruff or dry scalp?", line: "Reel · 12,300 views", visits: 14 },
      { id: "r3", title: "What a first visit costs", line: "Post · 9,100 views", visits: 7 },
    ],
  };
}

function ownStage(card: SocialCard): LockedStage | null {
  if (card.stage === "posted") return null;
  return card.stage === "custom" ? "thoughts" : card.stage;
}

function whenLine(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function ownLine(card: SocialCard, stage: LockedStage): string {
  const time =
    stage === "ready"
      ? card.scheduledAt && whenLine(card.scheduledAt)
      : stage === "chosen" || stage === "making"
        ? makeLine(card.makeAt, stage)
        : null;
  return [card.format ? FORMAT[card.format] : null, time].filter(Boolean).join(" · ");
}

/** The doctor's own posts. Nothing in them can be opened or changed here. */
export function ownSocial(cards: readonly SocialCard[]): LockedSocial {
  const posts: LockedPost[] = [];
  const plan: LockedPlanItem[] = [];
  const results: LockedResult[] = [];
  let visits = 0;
  for (const card of cards) {
    const stage = ownStage(card);
    const format = card.format ? FORMAT[card.format] : "";
    visits += card.visitCount;
    if (!stage) {
      results.push({ id: card.id, title: card.title, line: format, visits: card.visitCount });
      continue;
    }
    posts.push({ id: card.id, title: card.title, stage, line: ownLine(card, stage) });
    if (card.makeAt && (stage === "chosen" || stage === "making")) {
      plan.push({ id: `${card.id}-make`, title: card.title, at: new Date(card.makeAt), kind: "Make" });
    }
    if (card.scheduledAt && stage === "ready") {
      plan.push({ id: `${card.id}-post`, title: card.title, at: new Date(card.scheduledAt), kind: "Post" });
    }
  }
  results.sort((a, b) => b.visits - a.visits);
  return {
    posts,
    plan,
    tiles: [
      { label: "Bookings", value: visits },
      { label: "Posts", value: results.length },
    ],
    results,
  };
}
