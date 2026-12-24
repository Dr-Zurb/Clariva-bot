/**
 * The Instagram check-up and the posting plan. Shapes follow CONTRACTS.md.
 */

import { socialRequest } from "./social-cards";

export const PLAN_TOPICS_MAX = 3;
export const PLAN_TOPIC_MAX = 40;
export const PLAN_AUDIENCE_MAX = 80;
export const PLAN_LANGUAGE_MAX = 60;
export const PLAN_SERIES_MAX = 120;
export const PLAN_POSTS_MAX = 7;

export type PostingPlanFields = {
  topics: string[];
  audience: string;
  language: string;
  postsPerWeek: number;
  series: string;
};

export type PostingPlan = PostingPlanFields & {
  /** Whether AxoAid adds ideas to the board each week. */
  weeklyIdeas: boolean;
  paceSince: string;
  updatedAt: string;
};

export type CheckUpLine = {
  id: string;
  label: string;
  state: "done" | "todo" | "unknown";
  note: string | null;
};

export type CheckUpFix = {
  id: string;
  title: string;
  detail: string | null;
  bio: string | null;
  links: { label: string; href: string }[];
};

export type SocialCheckUpReport = {
  instagram: "connected" | "not_connected" | "reconnect" | "unavailable";
  username: string | null;
  postsRead: number;
  done: number;
  total: number;
  lines: CheckUpLine[];
  fixes: CheckUpFix[];
  checkedAt: string | null;
};

const BASE = "/api/v1/social/check-up";

export function getSocialCheckUp(token: string, again: boolean): Promise<SocialCheckUpReport> {
  return socialRequest<SocialCheckUpReport>(token, again ? `${BASE}?again=1` : BASE);
}

export async function getPostingPlan(token: string): Promise<PostingPlan | null> {
  return (await socialRequest<{ plan: PostingPlan | null }>(token, `${BASE}/plan`)).plan;
}

export async function savePostingPlan(
  token: string,
  plan: PostingPlanFields & { weeklyIdeas: boolean }
): Promise<PostingPlan> {
  return (await socialRequest<{ plan: PostingPlan }>(token, `${BASE}/plan`, { method: "PUT", body: plan })).plan;
}

export async function suggestPostingPlan(token: string): Promise<PostingPlanFields> {
  return (await socialRequest<{ plan: PostingPlanFields }>(token, `${BASE}/plan/suggestion`, { method: "POST" })).plan;
}
