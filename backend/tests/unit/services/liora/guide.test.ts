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
      // A guide that has grown too long drops pages from the end of this list.
      for (const other of GUIDE) expect(slice).toContain(` — ${other.pageKey} — `);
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

  it('tells every page where a visit is written, in both modes (prescribe-pad pad-14)', () => {
    for (const page of GUIDE) {
      const slice = guideSlice(page.pageKey);
      expect(slice).toContain('Rx pad | SOAP');
      expect(slice).toMatch(/Rx pad is one page/);
      // The switch is not called a "Layout" switch: the Layouts menu is a different thing.
      expect(slice).not.toMatch(/Layout switch/);
      expect(slice).toMatch(/Layouts menu on the same row only arranges the panels/);
      expect(slice).toMatch(/Medications/);
      expect(slice).toMatch(/medicines under Plan/);
      expect(slice).toMatch(/the diagnosis under Assessment/);
      expect(slice).toMatch(/vitals and examination under Objective/);
    }
    const visit = guideSlice('/dashboard/appointments/:id');
    expect(visit).toContain('Manage sections');
    expect(visit).toContain('Custom section');
  });
});
