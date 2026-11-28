import { describe, expect, it } from '@jest/globals';

import { VISIT_EVAL_CASES, visitEvalCounts } from '../../../../src/services/chart-ai/visit-eval-cases';

describe('visit eval cases', () => {
  it('covers both groups at the sizes the gate asks for', () => {
    const counts = visitEvalCounts();
    expect(counts.total).toBeGreaterThanOrEqual(150);
    expect(counts.clinical).toBeGreaterThanOrEqual(25);
    expect(counts.medicines).toBeGreaterThanOrEqual(40);
    expect(counts.tests).toBeGreaterThanOrEqual(20);
    expect(counts.safety).toBeGreaterThan(0);
    expect(counts.documentation).toBeGreaterThan(0);
  });

  it('keeps carried p1 ids and does not print a dummy name in the case id', () => {
    const ids = new Set(VISIT_EVAL_CASES.map((item) => item.carriedFrom).filter(Boolean));
    expect(ids.has('acceptance')).toBe(true);
    expect(ids.has('symptom-1')).toBe(true);
    expect(ids.has('remove-cbc')).toBe(true);
    expect(ids.has('usual')).toBe(true);
    const mask = VISIT_EVAL_CASES.find((item) => item.id === 'mask-1');
    expect(mask?.expect.hiddenName).toBe('Asha Dummy');
    expect(mask?.id).not.toContain('Asha');
  });

  it('uses one id per case', () => {
    const ids = VISIT_EVAL_CASES.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
