import { describe, expect, it } from '@jest/globals';

import { GUIDE, GUIDE_SLICE_LIMIT, guideSlice } from '../../../../src/services/liora/guide/guide';
import { LIORA_PAGES } from '../../../../src/services/liora/pages';

describe('Halo Sense app guide', () => {
  it('has one entry for every server page and no extra page', () => {
    const guideKeys = GUIDE.map((entry) => entry.pageKey).sort();
    const pageKeys = LIORA_PAGES.map((page) => page.pageKey).sort();
    expect(guideKeys).toEqual(pageKeys);
  });

  it('keeps one page, plus the index, inside the slice sent with an ask', () => {
    for (const page of LIORA_PAGES) {
      const slice = guideSlice(page.pageKey);
      expect(slice.length).toBeLessThanOrEqual(GUIDE_SLICE_LIMIT);
      expect(slice).toContain(page.name);
    }
  });

  it('sends the current page and not every setting on every page', () => {
    const social = guideSlice('/dashboard/social');
    expect(social).toContain('Ideas');
    expect(social).toContain('Instagram');
    expect(social).toContain('length of a slot');
    expect(social).toContain('timezone');
    expect(social).not.toContain('Webhook secret');
    const making = guideSlice('/dashboard/social/making');
    expect(making).toContain('Making card');
    expect(making).toContain('Hook');
    const payments = guideSlice('/dashboard/settings/payments');
    expect(payments).toContain('Webhook secret');
  });

  it('says which pages are not offered today', () => {
    const inbox = GUIDE.find((entry) => entry.pageKey === '/dashboard/inbox');
    const notes = GUIDE.find((entry) => entry.pageKey === '/dashboard/settings/practice-setup/bot-messages');
    const recording = GUIDE.find((entry) => entry.pageKey === '/dashboard/recording-attestation');
    expect(inbox?.offered).toBe(false);
    expect(guideSlice('/dashboard/inbox')).toContain('not offered today');
    expect(notes?.note).toMatch(/message bot/i);
    expect(recording?.note).toMatch(/not offered today/i);
  });
});
