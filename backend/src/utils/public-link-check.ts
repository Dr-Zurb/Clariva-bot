/**
 * Whether a web link opens. The link comes from outside, so the request may
 * only reach a public address: the address is checked at the moment of
 * connecting, on every redirect too. Nothing of the page is read or kept.
 * The link is never logged.
 */

import axios from 'axios';
import { lookup } from 'dns';
import http from 'http';
import https from 'https';
import { BlockList, isIP, type LookupFunction } from 'net';
import type { LinkState } from '../types/social-check-up';

const TIMEOUT_MS = 6000;
const REDIRECTS_MAX = 5;

const closed = new BlockList();
for (const [start, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  closed.addSubnet(start, bits, 'ipv4');
}

/** Only ordinary internet addresses. IPv6 is limited to its public range. */
export function isPublicAddress(address: string): boolean {
  const kind = isIP(address);
  if (kind === 4) return !closed.check(address, 'ipv4');
  if (kind !== 6) return false;
  // 2000::/3 without 6to4, Teredo and documentation, which can hide an IPv4 address.
  return /^[23][0-9a-f]{3}:/i.test(address) && !/^(?:2002:|2001:0{0,4}:|2001:0?db8:)/i.test(address);
}

export class ClosedAddressError extends Error {}

export const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, found) => {
    if (error) {
      callback(error, '', 0);
      return;
    }
    const open = found.filter((entry) => isPublicAddress(entry.address));
    const first = open[0];
    if (!first) {
      callback(new ClosedAddressError('Address not allowed'), '', 0);
      return;
    }
    if (options.all) callback(null, open);
    else callback(null, first.address, first.family);
  });
};

/** An ordinary web page address. Null for anything else. */
export function publicWebUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text) || text.length > 2000) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const ordinary =
    (url.protocol === 'https:' || url.protocol === 'http:') &&
    !url.username &&
    !url.password &&
    !url.port &&
    isIP(url.hostname.replace(/^\[|\]$/g, '')) === 0 &&
    /\.[a-z][a-z0-9-]*$/i.test(url.hostname) &&
    !/\.(?:local|localhost|internal|test)$/i.test(url.hostname);
  return ordinary ? url.href : null;
}

const GONE = new Set([404, 410]);
const DEAD = new Set(['ENOTFOUND', 'ECONNREFUSED', 'CERT_HAS_EXPIRED', 'ERR_TLS_CERT_ALTNAME_INVALID']);

/** 'unsure' when a site refuses us or is slow, because it may still open for people. */
export async function checkPublicLink(raw: string): Promise<LinkState> {
  const url = publicWebUrl(raw);
  if (!url) return 'unsure';
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const response = await axios.get(url, {
      responseType: 'stream',
      timeout: TIMEOUT_MS,
      signal: stop.signal,
      maxRedirects: REDIRECTS_MAX,
      proxy: false,
      validateStatus: () => true,
      httpAgent: new http.Agent({ lookup: publicLookup }),
      httpsAgent: new https.Agent({ lookup: publicLookup }),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LinkCheck/1.0)', Accept: 'text/html,*/*' },
      beforeRedirect: (next: Record<string, unknown>) => {
        if (!publicWebUrl(String(next.href ?? ''))) throw new ClosedAddressError('Address not allowed');
      },
    });
    response.data.destroy();
    if (GONE.has(response.status)) return 'broken';
    return response.status < 400 ? 'opens' : 'unsure';
  } catch (err: unknown) {
    const code = (err as { code?: unknown } | null)?.code;
    return typeof code === 'string' && DEAD.has(code) ? 'broken' : 'unsure';
  } finally {
    clearTimeout(timer);
  }
}
