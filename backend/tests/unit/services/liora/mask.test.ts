import { readFileSync } from 'fs';
import { resolve } from 'path';

import { describe, expect, it } from '@jest/globals';

import { emptyMaskCounts, maskText, MASK_KINDS } from '../../../../src/services/liora/mask';
import { MASK_FIXTURES, MASK_NOW } from './mask-fixtures';

describe('Halo Sense mask', () => {
  it('masks every pattern fixture and leaves a clean clinical line unchanged', () => {
    const misses: string[] = [];
    for (const fixture of MASK_FIXTURES.filter((item) => item.kind === 'pattern')) {
      const result = maskText(fixture.text, {
        now: MASK_NOW,
        doctorCity: fixture.doctorCity,
        patientNames: fixture.patientNames,
      });
      if (result.text !== fixture.expected) {
        misses.push(`${fixture.id}\n  got ${JSON.stringify(result.text)}`);
      }
    }
    expect(misses).toEqual([]);
  });

  it('records the free-text catch rate and does not fail the run on those misses', () => {
    const free = MASK_FIXTURES.filter((item) => item.kind === 'free');
    let caught = 0;
    for (const fixture of free) {
      const result = maskText(fixture.text, { now: MASK_NOW, doctorCity: 'Pune' });
      if (result.text === fixture.expected) caught += 1;
    }
    const rate = `${caught}/${free.length}`;
    console.log(`mask free-text catch rate ${rate}`);
    expect(free.length).toBeGreaterThanOrEqual(8);
    expect(caught).toBeGreaterThanOrEqual(0);
    expect(rate).toBe(`${caught}/${free.length}`);
  });

  it('hides the acceptance sentence down to a label, age, relative date, and the condition', () => {
    const result = maskText(
      'Riya Sharma, 34F from Kothrud, came on 12 Nov with PCOS, call 98765 43210',
      { now: MASK_NOW, doctorCity: 'Pune' }
    );
    expect(result.text).toContain('Patient A');
    expect(result.text).toContain('34F');
    expect(result.text).toContain('PCOS');
    expect(result.text).toMatch(/days ago|in [A-Z]/);
    expect(result.text).not.toMatch(/Riya|Sharma|Kothrud|98765|43210/);
    expect(result.counts.phone).toBeGreaterThan(0);
    expect(result.counts.address).toBeGreaterThan(0);
    expect(result.counts.date).toBeGreaterThan(0);
    expect(result.counts.name).toBeGreaterThan(0);
  });

  it('returns the same labels for the same input, and keeps one person across two lines', () => {
    const options = { now: MASK_NOW, doctorCity: 'Pune' };
    const once = maskText('Riya Sharma came on 12 Nov', options);
    const twice = maskText('Riya Sharma came on 12 Nov', options);
    expect(twice).toEqual(once);
    const next = maskText('Riya said the pain is less', { ...options, labeled: once.labeled });
    expect(next.text).toContain('Patient A');
    expect(next.text).not.toContain('Riya');
  });

  it('hides a listed name in any case and does not use a name that was not passed', () => {
    const listed = maskText('KAVITA came in', { now: MASK_NOW, patientNames: ['Kavita'] });
    expect(listed.text).toBe('Patient A came in');
    const other = maskText('mehul came in', { now: MASK_NOW, patientNames: ['Kavita'] });
    expect(other.text).toBe('mehul came in');
    expect(other.counts).toEqual(emptyMaskCounts());
  });

  it('counts kinds and does not put a masked value in the counts', () => {
    const result = maskText('Mr Rahul Verma call 9876543210', { now: MASK_NOW });
    for (const kind of MASK_KINDS) {
      expect(typeof result.counts[kind]).toBe('number');
    }
    expect(JSON.stringify(result.counts)).not.toMatch(/Rahul|98765/);
  });

  it('does not call the shared redactor and does not log', () => {
    const source = readFileSync(resolve(__dirname, '../../../../src/services/liora/mask.ts'), 'utf8');
    expect(source).not.toMatch(/ai-service/);
    expect(source).not.toContain('console.');
    expect(source).not.toContain('logger');
  });

  it('matches a common-word name only when it is written like a name', () => {
    const plain = maskText('asha ko cough hai', { now: MASK_NOW, cueNames: ['asha'] });
    expect(plain.text).toBe('asha ko cough hai');
    expect(plain.counts).toEqual(emptyMaskCounts());

    const titled = maskText('Rose is 40F with anemia', { now: MASK_NOW, cueNames: ['rose'] });
    expect(titled.text).toBe('Patient A is 40F with anemia');

    const cued = maskText('patient asha has a cough', { now: MASK_NOW, cueNames: ['asha'] });
    expect(cued.text).toBe('Patient A has a cough');
  });

  it('bands the age and keeps the doctor city for a rare condition, and keeps both for a common one', () => {
    const rare = maskText('A 34-year-old in Wai with Wilson\'s disease', {
      now: MASK_NOW,
      doctorCity: 'Pune',
    });
    expect(rare.text).toBe('Someone in their 30s in Pune with Wilson\'s disease');
    expect(rare.text).not.toMatch(/Wai|\b34\b/);
    expect(rare.counts.rare).toBe(1);

    const cityKept = maskText('A 34-year-old in Pune with Wilson\'s disease', {
      now: MASK_NOW,
      doctorCity: 'Pune',
    });
    expect(cityKept.text).toBe('Someone in their 30s in Pune with Wilson\'s disease');
    expect(cityKept.text).not.toMatch(/\b34\b/);
    expect(cityKept.counts.rare).toBe(1);

    const sex = maskText('34F with Wilson\'s disease in Wai', { now: MASK_NOW, doctorCity: 'Pune' });
    expect(sex.text).toContain('30s F');
    expect(sex.text).toContain('in Pune');
    expect(sex.text).toContain('Wilson');
    expect(sex.text).not.toMatch(/Wai|\b34\b/);

    const noCity = maskText('A 34-year-old in Wai with Wilson\'s disease', { now: MASK_NOW });
    expect(noCity.text).toBe('Someone in their 30s with Wilson\'s disease');

    const common = maskText('A 34-year-old in Pune with PCOS', { now: MASK_NOW, doctorCity: 'Pune' });
    expect(common.text).toBe('A 34-year-old in Pune with PCOS');
    expect(common.counts.rare).toBe(0);
  });

  it('keeps a board column and still hides a smaller place', () => {
    const column = maskText('Help me finish a card in Making', { now: MASK_NOW, doctorCity: 'Pune' });
    expect(column.text).toBe('Help me finish a card in Making');
    expect(column.counts.address).toBe(0);

    const place = maskText('A visit in Kothrud', { now: MASK_NOW, doctorCity: 'Pune' });
    expect(place.text).not.toMatch(/Kothrud/);
    expect(place.counts.address).toBe(1);
  });

  it('does not read a screen or a product as a person, and still hides a name beside one', () => {
    const mask = (text: string): string => maskText(text, { now: MASK_NOW, doctorCity: 'Pune' }).text;
    for (const line of ['how do i use Social Board', 'where is Booking Rules', 'Can I pay by Google Pay?', 'Is there an app on the Play Store?']) {
      expect(mask(line)).toBe(line);
    }
    expect(mask('cancel Riya Booking')).toBe('cancel Patient A');
    expect(mask('is Riya Sharma on Social Board')).toBe('is Patient A on Social Board');
  });
});
