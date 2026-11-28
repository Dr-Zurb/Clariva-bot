/**
 * Chart edit operation schema (cai-53). Values that do not fit are refused.
 * The parser does not echo the rejected value.
 */

import { describe, it, expect } from '@jest/globals';
import { parseChartEditOperations } from '../../../src/services/chart-ai/edit-operations';

const addComplaint = {
  op: 'add',
  section: 'complaints',
  value: { name: 'Fever', duration: '3 days' },
  source: 'doctor',
};

describe('parseChartEditOperations', () => {
  it('accepts an add, a change, and a remove', () => {
    const parsed = parseChartEditOperations([
      addComplaint,
      {
        op: 'change',
        section: 'medicines',
        itemId: 'medicine:0',
        value: { name: 'Metformin', strengthValue: 500, strengthUnit: 'mg', frequencyCode: 'BID' },
        expected: { name: 'Metformin', strengthValue: 1000, strengthUnit: 'mg' },
        source: 'doctor',
      },
      {
        op: 'remove',
        section: 'investigations',
        itemId: 'cbc',
        expected: { label: 'CBC' },
        source: 'draft',
      },
      {
        op: 'change',
        section: 'vitals',
        itemId: 'hr',
        value: 88,
        expected: null,
        source: 'doctor',
      },
      {
        op: 'change',
        section: 'followUp',
        value: { value: 3, unit: 'days' },
        expected: { value: null, unit: null },
        source: 'doctor',
      },
    ]);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.operations).toHaveLength(5);
  });

  it('refuses a dose the field cannot hold, and does not echo it', () => {
    const parsed = parseChartEditOperations([
      {
        op: 'add',
        section: 'medicines',
        value: { name: 'Crocin', strengthValue: 999999999, strengthUnit: 'mg' },
        source: 'doctor',
      },
    ]);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.paths.join(' ')).not.toContain('999999999');
      expect(JSON.stringify(parsed)).not.toContain('Crocin');
    }
  });

  it('refuses a vital outside its range and an add on a single text field', () => {
    expect(
      parseChartEditOperations([
        { op: 'change', section: 'vitals', itemId: 'spo2', value: 10, expected: null, source: 'doctor' },
      ]).ok,
    ).toBe(false);
    expect(
      parseChartEditOperations([
        { op: 'add', section: 'advice', value: 'rest', source: 'doctor' },
      ]).ok,
    ).toBe(false);
  });
});
