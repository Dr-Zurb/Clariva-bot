/**
 * What a pasted link is, so the doctor does not have to type the name of a
 * YouTube video. Only YouTube is asked, at its own fixed address: the server
 * never opens a link that somebody pasted.
 *
 * Never log the link or the name.
 */

import type { HandoutLinkInfo } from '../types/handout';
import { ValidationError } from '../utils/errors';
import { handoutLinkHost, normalizeHandoutLink, youtubeVideoId } from '../utils/handout-link';

const YOUTUBE_INFO = 'https://www.youtube.com/oembed';
const WAIT_MS = 4000;

async function askYouTube(videoId: string): Promise<Pick<HandoutLinkInfo, 'title' | 'problem'>> {
  const query = new URLSearchParams({
    format: 'json',
    url: `https://www.youtube.com/watch?v=${videoId}`,
  });
  try {
    const res = await fetch(`${YOUTUBE_INFO}?${query.toString()}`, {
      signal: AbortSignal.timeout(WAIT_MS),
    });
    if (res.status === 400 || res.status === 404) return { title: null, problem: 'not_found' };
    if (res.status === 401 || res.status === 403) return { title: null, problem: 'private' };
    if (!res.ok) return { title: null, problem: null };
    const { title } = (await res.json()) as { title?: unknown };
    return { title: typeof title === 'string' ? title.trim() || null : null, problem: null };
  } catch {
    // YouTube did not answer. The doctor can still type a name and save the link.
    return { title: null, problem: null };
  }
}

export async function getHandoutLinkInfo(url: string): Promise<HandoutLinkInfo> {
  const link = normalizeHandoutLink(url);
  if (!link) throw new ValidationError('Use a full website link that starts with https://');
  const youtubeId = youtubeVideoId(link);
  const found = youtubeId ? await askYouTube(youtubeId) : { title: null, problem: null };
  return { linkHost: handoutLinkHost(link), youtubeId, ...found };
}
