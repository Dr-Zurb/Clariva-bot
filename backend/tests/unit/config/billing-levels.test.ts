import { describe, it, expect } from '@jest/globals';
import {
  computeMonthlyBill,
  consultsUntilCap,
  DEFAULT_PLAN,
  gstInclusiveRupees,
  PLANS,
} from '../../../src/config/billing-levels';

describe('the flat plans', () => {
  it('are ₹1,999 and ₹3,499, or ₹2,359 and ₹4,129 with GST', () => {
    expect(PLANS.clinic.baseMinor).toBe(199_900);
    expect(PLANS.creator.baseMinor).toBe(349_900);
    expect(gstInclusiveRupees(PLANS.clinic.baseMinor)).toBe(2359);
    expect(gstInclusiveRupees(PLANS.creator.baseMinor)).toBe(4129);
  });

  it('starts a new doctor on Clinic', () => {
    expect(DEFAULT_PLAN).toBe('clinic');
  });

  it.each(['clinic', 'creator'] as const)(
    'charges the same on %s however many consults there are',
    (kind) => {
      for (const billableCount of [0, 20, 21, 150, 151, 1300]) {
        const bill = computeMonthlyBill({ billableCount, ...PLANS[kind] });
        expect(bill.cappedMinor).toBe(PLANS[kind].baseMinor);
        expect(bill.meteredMinor).toBe(0);
        expect(bill.capReached).toBe(false);
      }
      expect(consultsUntilCap(10, PLANS[kind])).toBe(0);
    }
  );
});

/** The sheet before Dec 2026. A doctor's own row can still hold these levels. */
const METERED = {
  baseMinor: 99_900,
  includedConsults: 20,
  perConsultMinor: 4_900,
  capMinor: 1_249_900,
};

describe('a metered row', () => {
  it('cap binds at 255 billable consults', () => {
    const at254 = computeMonthlyBill({ billableCount: 254, ...METERED });
    const at255 = computeMonthlyBill({ billableCount: 255, ...METERED });
    expect(at254.capReached).toBe(false);
    expect(at254.cappedMinor).toBeLessThan(METERED.capMinor);
    expect(at255.capReached).toBe(true);
    expect(at255.cappedMinor).toBe(METERED.capMinor);
  });

  it('never exceeds the cap and is monotonic in count', () => {
    let prev = 0;
    for (const n of [0, 1, 20, 21, 60, 100, 254, 255, 400, 1000]) {
      const bill = computeMonthlyBill({ billableCount: n, ...METERED });
      expect(bill.cappedMinor).toBeLessThanOrEqual(METERED.capMinor);
      expect(bill.cappedMinor).toBeGreaterThanOrEqual(prev);
      prev = bill.cappedMinor;
    }
  });

  it('counts remaining consults until the cap', () => {
    expect(consultsUntilCap(254, METERED)).toBe(1);
    expect(consultsUntilCap(255, METERED)).toBe(0);
    expect(consultsUntilCap(0, METERED)).toBe(255);
  });

  it('includes the first 20 consults in the base', () => {
    const at20 = computeMonthlyBill({ billableCount: 20, ...METERED });
    const at21 = computeMonthlyBill({ billableCount: 21, ...METERED });
    expect(at20.meteredMinor).toBe(0);
    expect(at20.cappedMinor).toBe(METERED.baseMinor);
    expect(at21.meteredMinor).toBe(METERED.perConsultMinor);
  });
});
