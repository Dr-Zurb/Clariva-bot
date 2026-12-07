/**
 * supabase-http: the Supabase clients' fetch keeps connections open between requests.
 */

import { describe, expect, it, jest, beforeEach } from '@jest/globals';

const agentCtor = jest.fn();
const undiciFetch = jest.fn(async () => ({ ok: true }));

jest.mock('undici', () => ({
  Agent: jest.fn().mockImplementation((opts: unknown) => {
    agentCtor(opts);
    return { kind: 'supabase-agent' };
  }),
  fetch: (...args: unknown[]) => (undiciFetch as (...a: unknown[]) => unknown)(...args),
}));

import { SUPABASE_KEEP_ALIVE_MS, supabaseFetch } from '../../../src/config/supabase-http';

describe('supabaseFetch', () => {
  beforeEach(() => {
    undiciFetch.mockClear();
  });

  it('keeps idle connections for 60 s, under the ≥ 150 s Supabase keeps them', () => {
    expect(SUPABASE_KEEP_ALIVE_MS).toBe(60_000);
    expect(agentCtor).toHaveBeenCalledWith({
      keepAliveTimeout: 60_000,
      keepAliveMaxTimeout: 60_000,
    });
  });

  it('sends string URLs through the keep-alive agent with the original options', async () => {
    const init = { method: 'POST', headers: { apikey: 'k' }, body: '{}' };
    await supabaseFetch('https://example.supabase.co/rest/v1/x', init);

    expect(undiciFetch).toHaveBeenCalledWith('https://example.supabase.co/rest/v1/x', {
      ...init,
      dispatcher: { kind: 'supabase-agent' },
    });
  });

  it('sends URL objects through the keep-alive agent too', async () => {
    const url = new URL('https://example.supabase.co/auth/v1/user');
    await supabaseFetch(url);

    expect(undiciFetch).toHaveBeenCalledWith(url, { dispatcher: { kind: 'supabase-agent' } });
  });

  it('leaves Request objects to the built-in fetch', async () => {
    const builtIn = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }));
    const request = new Request('https://example.supabase.co/rest/v1/x');

    await supabaseFetch(request);

    expect(builtIn).toHaveBeenCalledWith(request, undefined);
    expect(undiciFetch).not.toHaveBeenCalled();
    builtIn.mockRestore();
  });
});
