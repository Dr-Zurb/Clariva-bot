import { describe, expect, it } from '@jest/globals';
import { checkUpQuerySchema, postingPlanSchema } from '../../../src/controllers/social-check-up-controller';

const PLAN = {
  topics: [' Acne ', '', 'acne', 'Hair   fall'].slice(0, 3),
  audience: ' Young  adults ',
  language: '',
  postsPerWeek: 2,
  series: '',
};

describe('postingPlanSchema', () => {
  it('tidies the words, and drops blank and repeated topics', () => {
    expect(postingPlanSchema.parse(PLAN)).toEqual({ ...PLAN, topics: ['Acne'], audience: 'Young adults' });
  });

  it('takes the weekly ideas switch', () => {
    expect(postingPlanSchema.parse({ ...PLAN, weeklyIdeas: false }).weeklyIdeas).toBe(false);
  });

  it.each([
    ['no topic', { ...PLAN, topics: ['  '] }],
    ['four topics', { ...PLAN, topics: ['a', 'b', 'c', 'd'] }],
    ['a long topic', { ...PLAN, topics: ['a'.repeat(41)] }],
    ['no posts', { ...PLAN, postsPerWeek: 0 }],
    ['eight posts', { ...PLAN, postsPerWeek: 8 }],
    ['half a post', { ...PLAN, postsPerWeek: 1.5 }],
    ['another doctor', { ...PLAN, doctorId: 'doctor-b' }],
  ])('refuses %s', (_what, body) => {
    expect(postingPlanSchema.safeParse(body).success).toBe(false);
  });
});

it('takes only again=1 on the check-up', () => {
  expect(checkUpQuerySchema.parse({})).toEqual({});
  expect(checkUpQuerySchema.parse({ again: '1' })).toEqual({ again: '1' });
  expect(checkUpQuerySchema.safeParse({ doctorId: 'doctor-b' }).success).toBe(false);
});
