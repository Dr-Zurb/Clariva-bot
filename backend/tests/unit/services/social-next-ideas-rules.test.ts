import { describe, expect, it } from '@jest/globals';
import { ideasPerWeek, pickIdeaSlots, weekOf } from '../../../src/services/social-next-ideas-rules';
import type { PostingPlan } from '../../../src/types/social-check-up';
import type { WhatWorked } from '../../../src/types/social-next-ideas';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const PLAN: PostingPlan = {
  topics: ['Acne', 'Hair fall', 'Sunscreen'],
  audience: 'Young adults',
  language: 'English',
  postsPerWeek: 2,
  series: 'Myth Monday',
  weeklyIdeas: true,
  paceSince: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};
const NOTHING: WhatWorked = { state: 'early', need: null, posts: [], pattern: null };
const POSTED = [
  { title: 'Three acne mistakes', topic: 'Acne', postedAt: '2026-12-20T00:00:00.000Z' },
  { title: 'Sunscreen indoors', topic: null, postedAt: '2026-11-20T00:00:00.000Z' },
];

function pick(over: Partial<Parameters<typeof pickIdeaSlots>[0]> = {}): ReturnType<typeof pickIdeaSlots> {
  return pickIdeaSlots({
    plan: PLAN,
    worked: NOTHING,
    posted: POSTED,
    sawInstagram: true,
    month: 'December',
    count: 3,
    now: NOW,
    ...over,
  });
}

describe('pickIdeaSlots', () => {
  it('asks for one more than the doctor posts, and never more than six', () => {
    expect([1, 2, 5, 7].map(ideasPerWeek)).toEqual([2, 3, 6, 6]);
  });

  it('starts with the topic left alone the longest, then the series', () => {
    expect(pick().map((slot) => slot.reason)).toEqual([
      'None of your recent posts are about Hair fall.',
      'The next part of your series, “Myth Monday”.',
      'Your last post about Sunscreen was 4 weeks ago.',
    ]);
  });

  it('claims nothing about Instagram when it could not be read', () => {
    expect(pick({ sawInstagram: false }).map((slot) => slot.reason)).toEqual([
      'Hair fall is one of the topics in your plan.',
      'The next part of your series, “Myth Monday”.',
      'Your last post about Sunscreen from the board was 4 weeks ago.',
    ]);
  });

  it('counts a caption from Instagram as a post on its topic', () => {
    const caption = { title: 'Losing hair?\nHair fall has many causes.', topic: null, postedAt: '2026-12-22T00:00:00.000Z' };
    expect(pick({ posted: [...POSTED, caption] })[0]!.topic).toBe('Sunscreen');
  });

  it('keeps no word from Instagram in a reason', () => {
    const slots = pick({
      worked: {
        state: 'ready',
        need: null,
        pattern: null,
        posts: [
          {
            id: 'm1',
            title: 'Secret caption line',
            format: 'reel',
            topic: 'Acne',
            postedAt: '2026-12-10T00:00:00.000Z',
            url: null,
            onBoard: false,
            facts: ['Seen 900 times. Your reels usually get 300.'],
          },
        ],
      },
    });
    expect(slots[0]!.reason).toBe('One of your reels on Acne did better than usual. This is more on it.');
    expect(JSON.stringify(slots)).not.toContain('Secret');
  });

  it('puts more of what worked first, and does not repeat its topic', () => {
    const worked: WhatWorked = {
      state: 'ready',
      need: null,
      pattern: null,
      posts: [
        {
          id: 'a',
          title: 'Three acne mistakes',
          format: 'reel',
          topic: 'Acne',
          postedAt: '2026-12-10T00:00:00.000Z',
          url: null,
          onBoard: true,
          facts: ['Saved or shared 12 times. Your reels usually get 4.'],
        },
      ],
    };
    const slots = pick({ worked, count: 6 });
    expect(slots[0]).toEqual({
      ask: 'About Acne',
      topic: 'Acne',
      format: 'reel',
      reason: '“Three acne mistakes” did better than usual. This is more on Acne.',
    });
    expect(slots.slice(1, 5).filter((slot) => slot.topic === 'Acne')).toEqual([]);
    // The AI is asked for a topic. It is not told how a post did.
    expect(slots.map((slot) => slot.ask).join('\n')).not.toMatch(/better|saved|12|mistakes/i);
  });

  it('fills every place when the plan is short', () => {
    const slots = pick({ plan: { ...PLAN, topics: ['Acne'], series: '' }, count: 6 });
    expect(slots).toHaveLength(6);
    expect(slots.every((slot) => slot.reason.length > 0 && slot.reason.length <= 200)).toBe(true);
    expect(slots.some((slot) => slot.reason === 'Picked for December.')).toBe(true);
  });
});

describe('weekOf', () => {
  it('starts on Monday', () => {
    expect(weekOf('2026-12-24')).toEqual({ start: '2026-12-21', next: '2026-12-28' });
    expect(weekOf('2026-12-21')).toEqual({ start: '2026-12-21', next: '2026-12-28' });
    expect(weekOf('2026-12-27')).toEqual({ start: '2026-12-21', next: '2026-12-28' });
  });
});
