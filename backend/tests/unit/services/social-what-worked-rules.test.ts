import { describe, expect, it } from '@jest/globals';
import { whatWorked } from '../../../src/services/social-what-worked-rules';
import type { MeasuredPost } from '../../../src/types/social-next-ideas';

const NOW = new Date('2026-12-24T12:00:00.000Z');

function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

function reel(id: string, days: number, numbers: Partial<MeasuredPost> = {}): MeasuredPost {
  return {
    id,
    title: `Reel ${id}`,
    format: 'reel',
    topic: null,
    postedAt: daysAgo(days),
    url: null,
    onBoard: true,
    watchMs: 6000,
    kept: 4,
    views: 400,
    ...numbers,
  };
}

const USUAL = [10, 12, 14, 16, 18, 20].map((days) => reel(`usual-${days}`, days));

describe('whatWorked', () => {
  it('says how many more posts are needed below six others of the format', () => {
    const result = whatWorked(USUAL.slice(0, 4), NOW);
    expect(result).toEqual({ state: 'early', need: { count: 3, format: 'reel' }, posts: [], pattern: null });
  });

  it('does not count a post younger than seven days', () => {
    const result = whatWorked([...USUAL, reel('new', 2, { views: 90000, kept: 900 })], NOW);
    expect(result.state).toBe('early');
    expect(result.need).toEqual({ count: 1, format: 'reel' });
  });

  it('says so when nothing did clearly better', () => {
    const result = whatWorked([...USUAL, reel('same', 9, { views: 420 })], NOW);
    expect(result).toMatchObject({ state: 'steady', need: null, posts: [] });
  });

  it('puts watch time and saves before views, each beside the usual', () => {
    const result = whatWorked(
      [
        ...USUAL,
        reel('seen', 9, { views: 9000 }),
        reel('watched', 11, { watchMs: 9000, kept: 12, topic: 'Acne', url: 'https://www.instagram.com/reel/a/' }),
      ],
      NOW
    );
    expect(result.posts.map((post) => post.id)).toEqual(['watched', 'seen']);
    expect(result.posts[0]!.facts).toEqual([
      'People watched 9 seconds on average. Your reels usually get 6.',
      'Saved or shared 12 times. Your reels usually get 4.',
    ]);
    expect(result.posts[1]!.facts).toEqual(['Seen 9,000 times. Your reels usually get 400.']);
  });

  it('compares a photo post only with photo posts', () => {
    const photos = [10, 12, 14, 16, 18, 20].map((days) =>
      reel(`photo-${days}`, days, { format: 'post', watchMs: null, views: 5000 })
    );
    const result = whatWorked([...USUAL, reel('extra', 9), ...photos, reel('p', 9, { format: 'post', watchMs: null, views: 5100 })], NOW);
    expect(result.state).toBe('steady');
  });

  it('does not call a small difference a win', () => {
    const quiet = [10, 12, 14, 16, 18, 20].map((days) => reel(`q-${days}`, days, { kept: 0, views: 10, watchMs: null }));
    const result = whatWorked([...quiet, reel('two', 9, { kept: 2, views: 30, watchMs: null })], NOW);
    expect(result.state).toBe('steady');
  });

  it('names a topic only when the best posts share it', () => {
    const shared = whatWorked(
      [...USUAL, reel('a', 9, { kept: 20, topic: 'Acne' }), reel('b', 13, { kept: 18, topic: 'acne ' })],
      NOW
    );
    expect(shared.pattern).toBe('Both are about Acne.');
    const apart = whatWorked(
      [...USUAL, reel('a', 9, { kept: 20, topic: 'Acne' }), reel('b', 13, { kept: 18, topic: 'Sunscreen' })],
      NOW
    );
    expect(apart.pattern).toBeNull();
  });
});
