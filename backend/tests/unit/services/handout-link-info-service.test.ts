/** The name of a pasted YouTube video. YouTube itself is not asked here. */

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { getHandoutLinkInfo } from '../../../src/services/handout-link-info-service';

const ask = jest.fn<typeof fetch>();
const realFetch = global.fetch;
const answer = (status: number, body: unknown = {}): void => {
  ask.mockResolvedValue(new Response(JSON.stringify(body), { status }));
};
const VIDEO = 'https://youtu.be/jNQXAC9IVRw?si=private-share-tag';

beforeEach(() => {
  ask.mockReset();
  global.fetch = ask;
});
afterEach(() => {
  global.fetch = realFetch;
});

describe('getHandoutLinkInfo', () => {
  it('gives the name of the video, and sends YouTube only its number', async () => {
    answer(200, { title: ' Me at the zoo ' });
    expect(await getHandoutLinkInfo(VIDEO)).toEqual({
      linkHost: 'youtu.be',
      youtubeId: 'jNQXAC9IVRw',
      title: 'Me at the zoo',
      problem: null,
    });
    const asked = new URL(String(ask.mock.calls[0]![0]));
    expect(asked.origin + asked.pathname).toBe('https://www.youtube.com/oembed');
    expect(asked.searchParams.get('url')).toBe('https://www.youtube.com/watch?v=jNQXAC9IVRw');
  });

  it.each([
    [400, 'not_found'],
    [404, 'not_found'],
    [401, 'private'],
    [403, 'private'],
    [500, null],
  ])('on answer %i says %s', async (status, problem) => {
    answer(status);
    expect(await getHandoutLinkInfo(VIDEO)).toMatchObject({ title: null, problem });
  });

  it('does not fail when YouTube does not answer', async () => {
    ask.mockRejectedValue(new Error('timeout'));
    expect(await getHandoutLinkInfo(VIDEO)).toMatchObject({ title: null, problem: null });
  });

  it('never opens a link to another site', async () => {
    expect(await getHandoutLinkInfo('instagram.com/reel/abc/')).toEqual({
      linkHost: 'instagram.com',
      youtubeId: null,
      title: null,
      problem: null,
    });
    await expect(getHandoutLinkInfo('http://10.0.0.1/admin')).rejects.toThrow('https://');
    expect(ask).not.toHaveBeenCalled();
  });
});
