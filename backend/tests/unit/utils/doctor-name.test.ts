import { describe, expect, it } from '@jest/globals';
import { formatDoctorDisplayName, stripDoctorPrefix } from '../../../src/utils/doctor-name';

describe('formatDoctorDisplayName', () => {
  it.each([
    ['Asha Verma', 'Dr. Asha Verma'],
    ['Dr. Asha Verma', 'Dr. Asha Verma'],
    ['dr asha', 'Dr. asha'],
    ['Dr.Asha', 'Dr. Asha'],
    ['Drishti Rao', 'Dr. Drishti Rao'],
    ['Dr Drona Singh', 'Dr. Drona Singh'],
    ['  Drishti  ', 'Dr. Drishti'],
  ])('writes %s as %s', (raw, shown) => {
    expect(formatDoctorDisplayName(raw)).toBe(shown);
  });

  it.each(['', '   ', 'Dr', 'Dr.', 'dr. '])('has no name in "%s"', (raw) => {
    expect(formatDoctorDisplayName(raw)).toBe('');
  });
});

it('takes one prefix off', () => {
  expect(stripDoctorPrefix('Dr. Asha')).toBe('Asha');
  expect(stripDoctorPrefix('Drishti')).toBe('Drishti');
});
