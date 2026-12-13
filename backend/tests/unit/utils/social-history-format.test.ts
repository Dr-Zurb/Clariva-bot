import { describe, expect, it } from '@jest/globals';

import { formatSocialHistoryForOutput } from '../../../src/utils/social-history-format';

describe('formatSocialHistoryForOutput', () => {
  it('leaves other social history as it is', () => {
    expect(formatSocialHistoryForOutput(' Smoking: Ex-smoker · Diet: Vegetarian ', {})).toBe(
      'Smoking: Ex-smoker · Diet: Vegetarian',
    );
    expect(formatSocialHistoryForOutput('   ', {})).toBeNull();
    expect(formatSocialHistoryForOutput(null, null)).toBeNull();
  });

  it('removes sexual history from the middle and keeps the notes after it', () => {
    expect(
      formatSocialHistoryForOutput('Smoking: Non-smoker · Sexual: active, single · Lives alone', {
        sexual: { enabled: true, active: true, partners: 'single' },
        notes: 'Lives alone',
      }),
    ).toBe('Smoking: Non-smoker · Lives alone');
  });

  it('prints nothing when sexual history is all there is', () => {
    expect(
      formatSocialHistoryForOutput('Sexual: active', { sexual: { enabled: true, active: true } }),
    ).toBeNull();
  });

  it.each(['one · two', 'a) b · c', '(a · b', 'Sexual: again · more'])(
    'removes every word typed in the sexual history notes: %s',
    (notes) => {
      for (const text of [`Sexual: ${notes}`, `Sexual: active (${notes})`]) {
        expect(
          formatSocialHistoryForOutput(`Smoking: Non-smoker · ${text} · Lives alone`, {
            sexual: { enabled: true, notes },
            notes: 'Lives alone',
          }),
        ).toBe('Smoking: Non-smoker · Lives alone');
      }
    },
  );

  it('removes it from an old visit that has only the text', () => {
    expect(
      formatSocialHistoryForOutput('Alcohol: No · Sexual: active (one · two) · Lives alone', null),
    ).toBe('Alcohol: No · Lives alone');
    expect(formatSocialHistoryForOutput('Sexual: active', null)).toBeNull();
  });

  it("keeps the doctor's own notes as typed", () => {
    expect(
      formatSocialHistoryForOutput('Smoking: Non-smoker · Sexual: not asked', {
        notes: 'Sexual: not asked',
      }),
    ).toBe('Smoking: Non-smoker · Sexual: not asked');
  });
});
