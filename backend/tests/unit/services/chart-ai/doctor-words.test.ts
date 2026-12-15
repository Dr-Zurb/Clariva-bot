import { describe, expect, it } from '@jest/globals';

import { inDoctorsWords } from '../../../../src/services/chart-ai/doctor-words';

describe('inDoctorsWords', () => {
  it.each([
    // The model tidied the order, or lost the side.
    ['pain in left leg 3 days', 'Left leg pain', 'pain in left leg'],
    ['pain in left leg 3 days', 'pain leg', 'pain in left leg'],
    ['c/o pain in the lower back since 2 weeks, fever', 'Lower back pain', 'pain in the lower back'],
    ['pain since 3 days in left leg', 'Leg pain', 'pain since 3 days in left leg'],
    ['baye ghutne me bahut dard hai', 'Ghutne me dard', 'ghutne me bahut dard'],
    ['loose motion 2 days', 'Loose motions', 'loose motion'],
    ['बाएं पैर में दर्द 3 दिन से', 'पैर दर्द', 'पैर में दर्द'],
    // The closest words win, not the first ones.
    ['leg swelling, back ache and leg pain', 'Leg pain', 'leg pain'],
    ['pain in right knee, pain in left knee', 'Left knee pain', 'pain in left knee'],
  ])('%s: %s is written as %s', (line, name, expected) => {
    const result = inDoctorsWords(name, line);
    expect(result.toLowerCase()).toBe(expected.toLowerCase());
  });

  it.each([
    // Not in the line, so there is nothing to copy.
    ['bukhar 3 din', 'Fever'],
    // The words are there, but in two different complaints.
    ['pain in back, swelling of knee', 'Knee pain'],
    ['knee swelling and back pain', 'Knee pain'],
    ['fever since morning. cough at night', 'Fever at night'],
    // Same words already: the model's capitals stay.
    ['fever 2 days', 'Fever'],
    ['', 'Fever'],
  ])('%s: %s is left alone', (line, name) => {
    expect(inDoctorsWords(name, line)).toBe(name);
  });

  it('does not turn a long note into a name', () => {
    const line = 'burning exceptionally uncomfortable intermittent postprandial retrosternal epigastric discomfort';
    expect(inDoctorsWords('Burning discomfort', line)).toBe('Burning discomfort');
  });
});
