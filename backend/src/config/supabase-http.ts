/**
 * HTTP transport for the Supabase clients: keeps connections open between requests.
 *
 * Node's built-in fetch closes an idle connection after 4 s. Desk staff click
 * every few seconds to minutes, so almost every action paid a fresh TCP + TLS
 * handshake before its first database read. Measured 2026-12-07 from a dev Mac:
 * the same read after 6 s idle took a median of 460 ms on a new connection and
 * 245 ms on a kept connection, and new connections sometimes stalled for 1–9 s.
 * Supabase kept idle connections open for at least 150 s in the same test, so
 * closing ours after 60 s stays safely under the server's limit (a reused
 * connection the server already closed would fail the request).
 *
 * Uses undici's own fetch with its own Agent (never mixed with Node's bundled
 * copy, whose version follows the Node release). Network errors keep the
 * standard `TypeError: fetch failed` shape that `database.ts` retries on.
 */

import { Agent, fetch as undiciFetch } from 'undici';

/** Close a connection after this long unused (below the ≥ 150 s Supabase keeps them). */
export const SUPABASE_KEEP_ALIVE_MS = 60_000;

const supabaseAgent = new Agent({
  keepAliveTimeout: SUPABASE_KEEP_ALIVE_MS,
  keepAliveMaxTimeout: SUPABASE_KEEP_ALIVE_MS,
});

type UndiciInput = Parameters<typeof undiciFetch>[0];
type UndiciInit = NonNullable<Parameters<typeof undiciFetch>[1]>;

/**
 * `fetch` for `createClient({ global: { fetch } })`. Supabase passes string
 * URLs; anything else (a `Request` object) goes to the built-in fetch unchanged.
 */
export const supabaseFetch: typeof fetch = (input, init) => {
  if (typeof input === 'string' || input instanceof URL) {
    return undiciFetch(input as UndiciInput, {
      ...(init as UndiciInit | undefined),
      dispatcher: supabaseAgent,
    }) as unknown as Promise<Response>;
  }
  return fetch(input, init);
};
