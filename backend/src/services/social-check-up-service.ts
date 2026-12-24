/**
 * The Instagram check-up. Reads the doctor's own account when they open the
 * page, and saves nothing: what Instagram sends stays in memory for a few
 * minutes and is dropped when they disconnect. No photo or video is
 * downloaded. Never log a bio, a caption, a link, or a token.
 */

import axios from 'axios';
import { getSupabaseAdminClient } from '../config/database';
import { logger } from '../config/logger';
import type {
  InstagramAccount,
  InstagramPost,
  InstagramState,
  LinkState,
  SocialCheckUp,
} from '../types/social-check-up';
import { InternalError } from '../utils/errors';
import { handleSupabaseError } from '../utils/db-helpers';
import { checkPublicLink } from '../utils/public-link-check';
import { checkUp } from './social-check-up-rules';
import { getPostingPlan } from './social-posting-plan-service';
import { readRegistrationFacts } from './social-registration-line-service';

const GRAPH = 'https://graph.instagram.com/v21.0';
const TIMEOUT_MS = 15000;
const POSTS_READ = 50;
const KEEP_MS = 10 * 60 * 1000;
/** Checking again reads Instagram at most this often. */
const AGAIN_MS = 30 * 1000;
const KEEP_MAX = 200;
/** Meta's code for a field this kind of connection does not have. */
const NO_SUCH_FIELD = 100;

type Read = { account: InstagramAccount; link: LinkState | null };
type Kept = Read & { accountId: string; at: number };

const kept = new Map<string, Kept>();
/** The check-up and What worked open together, and one read serves both. */
const reading = new Map<string, Promise<Read>>();

/** Called when a doctor disconnects Instagram. */
export function forgetInstagramAccount(doctorId: string): void {
  kept.delete(doctorId);
}

function keep(doctorId: string, entry: Kept): void {
  kept.delete(doctorId);
  kept.set(doctorId, entry);
  for (const id of kept.keys()) {
    if (kept.size <= KEEP_MAX) break;
    kept.delete(id);
  }
  // Dropped on time even when nobody opens the page again.
  setTimeout(() => {
    if (kept.get(doctorId) === entry) kept.delete(doctorId);
  }, KEEP_MS).unref();
}

class InstagramReadError extends Error {
  constructor(
    readonly status: number | undefined,
    readonly code: number | undefined
  ) {
    super('Instagram read failed');
  }
}

async function graph(path: string, fields: string, token: string, limit?: number): Promise<Record<string, unknown>> {
  try {
    const { data } = await axios.get<Record<string, unknown>>(`${GRAPH}/${path}`, {
      params: { fields, access_token: token, ...(limit ? { limit } : {}) },
      timeout: TIMEOUT_MS,
    });
    return data ?? {};
  } catch (err: unknown) {
    // The error from axios holds the token, so only the two numbers go further.
    const response = axios.isAxiosError(err) ? err.response : undefined;
    const code = (response?.data as { error?: { code?: unknown } } | undefined)?.error?.code;
    throw new InstagramReadError(response?.status, typeof code === 'number' ? code : undefined);
  }
}

/** Asks again with fewer fields when Instagram does not know one of them. */
async function graphWithFallback(
  path: string,
  full: string,
  basic: string,
  token: string,
  limit?: number
): Promise<{ data: Record<string, unknown>; full: boolean }> {
  try {
    return { data: await graph(path, full, token, limit), full: true };
  } catch (err: unknown) {
    if (!(err instanceof InstagramReadError) || err.code !== NO_SUCH_FIELD) throw err;
    return { data: await graph(path, basic, token, limit), full: false };
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function readPosts(body: Record<string, unknown>): InstagramPost[] {
  const rows = Array.isArray(body.data) ? (body.data as Record<string, unknown>[]) : [];
  // Instagram leaves an empty caption out. When every caption is missing, it did not send any.
  const captions = rows.some((row) => typeof row.caption === 'string');
  return rows
    .map((row) => ({
      id: text(row.id),
      // "+0000" is not a form every date reader takes.
      postedAt: text(row.timestamp).replace(/([+-]\d{2})(\d{2})$/, '$1:$2'),
      isReel: row.media_product_type === 'REELS' || row.media_type === 'VIDEO',
      permalink: text(row.permalink).startsWith('https://') ? text(row.permalink) : null,
      caption: captions ? text(row.caption) : null,
    }))
    .filter((post) => post.id && Number.isFinite(Date.parse(post.postedAt)))
    .sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt));
}

export async function readInstagramAccount(token: string): Promise<Read> {
  const profile = await graphWithFallback(
    'me',
    'user_id,username,name,biography,website,media_count',
    'user_id,username,name,media_count',
    token
  );
  const media = await graphWithFallback(
    'me/media',
    'id,timestamp,media_type,media_product_type,permalink,caption',
    'id,timestamp,media_type,permalink',
    token,
    POSTS_READ
  );
  const account: InstagramAccount = {
    username: text(profile.data.username) || null,
    name: text(profile.data.name),
    bio: profile.full ? text(profile.data.biography) : null,
    website: profile.full ? text(profile.data.website).trim() : null,
    postCount: typeof profile.data.media_count === 'number' ? profile.data.media_count : null,
    posts: readPosts(media.data),
  };
  return { account, link: account.website ? await checkPublicLink(account.website) : null };
}

function blank(instagram: InstagramState): SocialCheckUp {
  return { instagram, username: null, postsRead: 0, done: 0, total: 0, lines: [], fixes: [], checkedAt: null };
}

async function accountFor(
  doctorId: string,
  again: boolean,
  correlationId: string,
  now: Date
): Promise<Kept | Exclude<InstagramState, 'connected'>> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  const { data, error } = await admin
    .from('doctor_instagram')
    .select('instagram_page_id, instagram_access_token')
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const row = data as { instagram_page_id: string | null; instagram_access_token: string | null } | null;
  const token = row?.instagram_access_token?.trim();
  if (!row || !token) {
    forgetInstagramAccount(doctorId);
    return 'not_connected';
  }

  const accountId = String(row.instagram_page_id ?? '');
  const last = kept.get(doctorId);
  const age = last ? now.getTime() - last.at : Number.POSITIVE_INFINITY;
  if (last && last.accountId === accountId && age < (again ? AGAIN_MS : KEEP_MS)) return last;

  try {
    const turn = `${doctorId}:${accountId}`;
    const open = reading.get(turn);
    const read = open ?? readInstagramAccount(token).finally(() => reading.delete(turn));
    if (!open) reading.set(turn, read);
    const entry: Kept = { ...(await read), accountId, at: now.getTime() };
    keep(doctorId, entry);
    return entry;
  } catch (err: unknown) {
    if (!(err instanceof InstagramReadError)) throw err;
    logger.warn(
      { correlationId, status: err.status, graphCode: err.code },
      'social check-up: Instagram not read'
    );
    const refused = err.status === 401 || err.code === 190 || err.code === 10 || err.code === 200;
    return refused ? 'reconnect' : 'unavailable';
  }
}

/** The doctor's own recent posts, newest first. Kept in memory only, like the check-up. */
export async function readInstagramPosts(
  doctorId: string,
  correlationId: string,
  now: Date
): Promise<{ state: InstagramState; posts: InstagramPost[] }> {
  const entry = await accountFor(doctorId, false, correlationId, now);
  return typeof entry === 'string' ? { state: entry, posts: [] } : { state: 'connected', posts: entry.account.posts };
}

export async function getSocialCheckUp(
  doctorId: string,
  options: { again: boolean },
  correlationId: string,
  now: Date = new Date()
): Promise<SocialCheckUp> {
  const entry = await accountFor(doctorId, options.again, correlationId, now);
  if (typeof entry === 'string') return blank(entry);
  const [facts, plan] = await Promise.all([
    readRegistrationFacts(doctorId, correlationId),
    getPostingPlan(doctorId, correlationId),
  ]);
  return {
    instagram: 'connected',
    username: entry.account.username,
    postsRead: entry.account.posts.length,
    ...checkUp({ account: entry.account, link: entry.link, facts, plan, now }),
    checkedAt: new Date(entry.at).toISOString(),
  };
}
