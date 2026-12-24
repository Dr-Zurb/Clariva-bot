/**
 * What worked, and AxoAid's weekly ideas. Shapes follow CONTRACTS.md.
 */

import { socialRequest } from "./social-cards";

export type WorkedFormat = "post" | "reel";

export type WorkedPost = {
  id: string;
  title: string;
  format: WorkedFormat;
  topic: string | null;
  postedAt: string;
  url: string | null;
  /** False for a post put up straight from Instagram. */
  onBoard: boolean;
  facts: string[];
};

export type WhatWorked = {
  state: "off" | "reconnect" | "reading" | "unavailable" | "early" | "steady" | "ready";
  need: { count: number; format: WorkedFormat } | null;
  posts: WorkedPost[];
  pattern: string | null;
};

export type NextIdea = { id: string; title: string; topic: string | null; reason: string; addedAt: string };

export type NextIdeas = {
  state: "no_plan" | "off" | "not_agreed" | "unavailable" | "ready" | "working" | "full" | "done";
  ideas: NextIdea[];
  perWeek: number;
  /** The Monday of the next ideas, YYYY-MM-DD. */
  nextOn: string;
};

const BASE = "/api/v1/social/next";

export function getWhatWorked(token: string): Promise<WhatWorked> {
  return socialRequest<WhatWorked>(token, `${BASE}/what-worked`);
}

export function getNextIdeas(token: string): Promise<NextIdeas> {
  return socialRequest<NextIdeas>(token, `${BASE}/ideas`);
}

export function addNextIdeas(token: string): Promise<NextIdeas> {
  return socialRequest<NextIdeas>(token, `${BASE}/ideas`, { method: "POST" });
}
