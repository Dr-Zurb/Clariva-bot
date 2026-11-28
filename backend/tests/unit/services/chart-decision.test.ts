/**
 * Chart decisions are counts only (cai-54).
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const seen: Record<string, unknown>[] = [];

jest.mock('../../../src/utils/audit-logger', () => ({
  logAuditEvent: async (row: Record<string, unknown>): Promise<void> => {
    seen.push(row);
  },
}));

import { recordChartDecision } from '../../../src/services/chart-ai/chart-decision';

describe('chart decision audit', () => {
  beforeEach(() => {
    seen.length = 0;
  });

  it('stores the section, the action, and the count', async () => {
    await recordChartDecision({
      correlationId: 'corr-1',
      userId: 'doctor-1',
      action: 'accept',
      section: 'medicines',
      count: 2,
      model: 'gpt-test',
    });
    expect(seen).toHaveLength(1);
    const metadata = seen[0]?.metadata as Record<string, unknown>;
    expect(metadata).toMatchObject({
      decision: 'accept',
      section: 'medicines',
      count: 2,
      model: 'gpt-test',
    });
    expect(JSON.stringify(metadata)).not.toMatch(/paracetamol|500|fever/i);
  });
});
