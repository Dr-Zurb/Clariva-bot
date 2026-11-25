import { describe, expect, it } from '@jest/globals';

import { RATINGS_MIN_DOCTORS, ratingReadout, ratingWeek } from '../../../../src/services/liora/rating-readout';

describe('Halo Sense rating readout', () => {
  it('counts up and down per skill and week, and hides a small cell', () => {
    expect(RATINGS_MIN_DOCTORS).toBe(3);
    expect(ratingWeek('2026-01-01T00:00:00.000Z')).toBe('2026-W01');
    const week = ratingWeek('2026-11-25T12:00:00.000Z');
    const rows = [
      { skill: 'coach', rating: 'up' as const, model: 'gpt-4o-mini', doctorId: 'doc-1', ratedAt: '2026-11-25T12:00:00.000Z' },
      { skill: 'coach', rating: 'up' as const, model: 'gpt-4o-mini', doctorId: 'doc-2', ratedAt: '2026-11-25T13:00:00.000Z' },
      { skill: 'coach', rating: 'down' as const, model: 'gpt-4o-mini', doctorId: 'doc-3', ratedAt: '2026-11-26T12:00:00.000Z' },
      { skill: 'writing', rating: 'down' as const, model: 'gpt-4o-mini', doctorId: 'doc-1', ratedAt: '2026-11-25T12:00:00.000Z' },
      { skill: 'coach', rating: 'up' as const, model: 'other-model', doctorId: 'doc-9', ratedAt: '2026-11-25T12:00:00.000Z' },
    ];
    const table = ratingReadout(rows, 'gpt-4o-mini');
    expect(table).toEqual([
      { skill: 'coach', week, up: 2, down: 1, shareUp: '67%' },
      { skill: 'writing', week, up: 'too few', down: 'too few', shareUp: 'too few' },
    ]);
    expect(JSON.stringify(table)).not.toContain('doc-1');
    expect(JSON.stringify(table)).not.toContain('doc-9');
  });
});
