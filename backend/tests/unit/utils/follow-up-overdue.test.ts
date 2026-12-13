import { describe, it, expect } from '@jest/globals';
import { followUpUnitToDays, overdueFollowUps } from '../../../src/utils/follow-up-overdue';

const NOW = Date.parse('2026-12-13T10:00:00.000Z');
const plan = (
  patient_id: string | null,
  created_at: string,
  follow_up_value: number | null,
  follow_up_unit: string | null
) => ({ patient_id, created_at, follow_up_value, follow_up_unit });
const visit = (patient_id: string, appointment_date: string, status = 'completed') => ({
  patient_id,
  appointment_date,
  status,
});

describe('follow-up overdue', () => {
  it('turns units into days', () => {
    expect(followUpUnitToDays('days', 5)).toBe(5);
    expect(followUpUnitToDays('weeks', 2)).toBe(14);
    expect(followUpUnitToDays('months', 1)).toBe(30);
    expect(followUpUnitToDays('as_needed', null)).toBeNull();
  });

  it('is overdue once the date passes with no appointment on or after it', () => {
    const plans = [plan('a', '2026-12-01T10:00:00.000Z', 1, 'weeks')];
    const due = Date.parse('2026-12-08T10:00:00.000Z');

    expect(overdueFollowUps(plans, [], NOW)).toEqual(new Map([['a', due]]));
    // Came before the date only: still overdue.
    expect(overdueFollowUps(plans, [visit('a', '2026-12-05T10:00:00.000Z')], NOW).size).toBe(1);
    // Came on the date, or is booked ahead: not overdue.
    expect(overdueFollowUps(plans, [visit('a', '2026-12-08T10:00:00.000Z')], NOW).size).toBe(0);
    expect(overdueFollowUps(plans, [visit('a', '2026-12-20T10:00:00.000Z')], NOW).size).toBe(0);
    // Someone else's visit does not clear it.
    expect(overdueFollowUps(plans, [visit('b', '2026-12-09T10:00:00.000Z')], NOW).size).toBe(1);
  });

  it('stays overdue when the later appointment was cancelled or missed', () => {
    const plans = [plan('a', '2026-12-01T10:00:00.000Z', 1, 'weeks')];
    const later = (status: string) => visit('a', '2026-12-09T10:00:00.000Z', status);

    expect(overdueFollowUps(plans, [later('cancelled')], NOW).size).toBe(1);
    expect(overdueFollowUps(plans, [later('no_show')], NOW).size).toBe(1);
    for (const status of ['pending', 'confirmed', 'completed']) {
      expect(overdueFollowUps(plans, [later(status)], NOW).size).toBe(0);
    }
    // Cancelled once, then came.
    expect(overdueFollowUps(plans, [later('completed'), later('cancelled')], NOW).size).toBe(0);
  });

  it('skips follow-ups that are not due, as needed, zero days, or unreadable', () => {
    const plans = [
      plan('a', '2026-12-10T10:00:00.000Z', 1, 'months'),
      plan('b', '2026-01-01T10:00:00.000Z', null, 'as_needed'),
      plan('c', '2026-01-01T10:00:00.000Z', 0, 'days'),
      plan('d', 'not a date', 1, 'days'),
      plan(null, '2026-01-01T10:00:00.000Z', 1, 'days'),
    ];
    expect(overdueFollowUps(plans, [visit('a', 'not a date')], NOW).size).toBe(0);
  });

  it('keeps the latest missed date when a patient missed more than one', () => {
    const plans = [
      plan('a', '2026-12-01T10:00:00.000Z', 1, 'weeks'),
      plan('a', '2026-10-01T10:00:00.000Z', 1, 'weeks'),
    ];
    expect(overdueFollowUps(plans, [], NOW).get('a')).toBe(
      Date.parse('2026-12-08T10:00:00.000Z')
    );
  });
});
