/**
 * What worked, and what to post next. Shapes follow CONTRACTS.md.
 */

export type WorkedFormat = 'post' | 'reel';

/** One post with the numbers Instagram gave us. Null is unmeasured. */
export interface MeasuredPost {
  id: string;
  title: string;
  format: WorkedFormat;
  topic: string | null;
  postedAt: string;
  url: string | null;
  /** False for a post put up straight from Instagram. Its title is then its caption, and is not saved. */
  onBoard: boolean;
  watchMs: number | null;
  /** Saves and shares together. */
  kept: number | null;
  views: number | null;
}

export interface WorkedPost {
  id: string;
  title: string;
  format: WorkedFormat;
  topic: string | null;
  postedAt: string;
  url: string | null;
  onBoard: boolean;
  /** Plain lines, each beside this doctor's own usual. */
  facts: string[];
}

export type WhatWorkedState =
  /** Instagram is not connected. */
  | 'off'
  /** Connected, and the numbers are still being read. */
  | 'reading'
  /** Instagram did not answer, and the board alone has too few posts. */
  | 'unavailable'
  /** Connected, but Instagram does not let us read the numbers. */
  | 'reconnect'
  | 'early'
  /** Enough posts, and none did clearly better. */
  | 'steady'
  | 'ready';

export interface WhatWorked {
  state: WhatWorkedState;
  /** Posts still needed, when it is too early to tell. */
  need: { count: number; format: WorkedFormat } | null;
  posts: WorkedPost[];
  /** One line on what the posts share. Null when they share nothing. */
  pattern: string | null;
}

export type NextIdeasState =
  | 'no_plan'
  /** The doctor switched the weekly ideas off. */
  | 'off'
  | 'not_agreed'
  /** AxoAid is switched off for everyone. */
  | 'unavailable'
  /** This week's ideas can be added now. */
  | 'ready'
  | 'working'
  /** Enough ideas are waiting already. */
  | 'full'
  | 'done';

export interface NextIdea {
  id: string;
  title: string;
  topic: string | null;
  reason: string;
  addedAt: string;
}

export interface NextIdeas {
  state: NextIdeasState;
  ideas: NextIdea[];
  /** How many AxoAid aims for each week. 0 without a plan. */
  perWeek: number;
  /** The Monday of the next ideas, YYYY-MM-DD in the doctor's timezone. */
  nextOn: string;
}

/** Most ideas from AxoAid that may wait on the board at one time. */
export const IDEAS_WAITING_MAX = 6;
/** An idea nobody touched goes to the bin after this many days. */
export const IDEA_WAIT_DAYS = 14;
export const IDEA_REASON_MAX = 200;
