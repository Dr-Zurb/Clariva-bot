/** The Instagram check-up and the posting plan. CONTRACTS.md owns the shapes. */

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
  /** When this number of posts a week was first saved. */
  paceSince: string;
  updatedAt: string;
};

export type InstagramPost = {
  id: string;
  postedAt: string;
  isReel: boolean;
  permalink: string | null;
  /** Null when Instagram did not send one. */
  caption: string | null;
};

export type InstagramAccount = {
  username: string | null;
  name: string;
  /** Null when Instagram does not let us read it. An empty bio is ''. */
  bio: string | null;
  /** Null when Instagram does not let us read it. No link is ''. */
  website: string | null;
  postCount: number | null;
  /** Newest first. */
  posts: InstagramPost[];
};

export type LinkState = 'opens' | 'broken' | 'unsure';

export type CheckUpLineId =
  | 'name'
  | 'registration'
  | 'subject'
  | 'link'
  | 'bio_claims'
  | 'recent'
  | 'pace'
  | 'reels'
  | 'caption_claims';

export type CheckUpLine = {
  id: CheckUpLineId;
  label: string;
  state: 'done' | 'todo' | 'unknown';
  note: string | null;
};

export type CheckUpLink = { label: string; href: string };

export type CheckUpFix = {
  id: string;
  title: string;
  detail: string | null;
  /** A new bio to copy. Only on the bio fix. */
  bio: string | null;
  links: CheckUpLink[];
};

export type InstagramState = 'connected' | 'not_connected' | 'reconnect' | 'unavailable';

export type SocialCheckUp = {
  instagram: InstagramState;
  username: string | null;
  postsRead: number;
  done: number;
  /** Lines that could be checked. */
  total: number;
  lines: CheckUpLine[];
  /** Most important first, three at most. */
  fixes: CheckUpFix[];
  checkedAt: string | null;
};
