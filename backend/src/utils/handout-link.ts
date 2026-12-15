/**
 * Links a doctor pastes as a guide. Patients open them, so only an ordinary
 * https website is accepted.
 */

import { isIP } from 'net';

const LINK_MAX = 2000;
const YOUTUBE_HOSTS = ['youtube.com', 'youtu.be', 'music.youtube.com', 'youtube-nocookie.com'];
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** Cleaned link, or null when patients should not be sent there. */
export function normalizeHandoutLink(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname;
  const ordinary =
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !url.port &&
    /\.[a-z][a-z0-9-]*$/i.test(host) &&
    !/\.(local|localhost|internal|test)$/i.test(host) &&
    isIP(host) === 0;
  return ordinary && url.href.length <= LINK_MAX ? url.href : null;
}

export function handoutLinkHost(link: string): string {
  return new URL(link).hostname.replace(/^(www|m)\./, '');
}

/** The video in a YouTube link. Null for a channel, a playlist or another site. */
export function youtubeVideoId(link: string): string | null {
  const host = handoutLinkHost(link);
  if (!YOUTUBE_HOSTS.includes(host)) return null;
  const { pathname, searchParams } = new URL(link);
  const [first, second] = pathname.split('/').filter(Boolean);
  const inPath = ['shorts', 'embed', 'live', 'v'].includes(first ?? '') ? second : null;
  const id = host === 'youtu.be' ? first : (inPath ?? searchParams.get('v'));
  return id && YOUTUBE_ID.test(id) ? id : null;
}

export function isVideoLink(link: string): boolean {
  if (youtubeVideoId(link)) return true;
  const host = handoutLinkHost(link);
  if (host === 'instagram.com') return /\/(reel|reels|tv)\//.test(new URL(link).pathname);
  return host === 'vimeo.com' || host.endsWith('.vimeo.com');
}
