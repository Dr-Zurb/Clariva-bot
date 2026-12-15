/**
 * Page breaks on the printed slip.
 *
 * Run with ts-node (Jest cannot parse @react-pdf/renderer, which is ESM).
 * Renders real PDFs with made-up text in many lengths and reads them back. Every
 * word of the long part has a number, so that a missing one is noticed.
 */

import * as assert from 'assert';
import * as React from 'react';
import { renderToBuffer, type DocumentProps } from '@react-pdf/renderer';
import { PrescriptionDocument } from '../../../src/templates/prescription-pdf/PrescriptionDocument';
import type {
  PrescriptionPdfBodyData,
  PrescriptionPdfData,
} from '../../../src/templates/prescription-pdf/types';
import type { PrescriptionMedicine } from '../../../src/types/prescription';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfjs = require('pdfjs-dist/build/pdf.js') as typeof import('pdfjs-dist');

const numbered = (count: number, word: (n: number) => string): string[] =>
  Array.from({ length: count }, (_, i) => word(i + 1));

const lines = (count: number, from = 0): string =>
  numbered(count, (n) => `word${from + n} rest and fluids`).join('\n');

/** The frequency and the note carry the number too, and the notes differ in height. */
function medicine(n: number): PrescriptionMedicine {
  return {
    id: `med-${n}`,
    prescription_id: 'rx-breaks',
    sort_order: n,
    medicine_name: `word${n} tablet with a long name`,
    dosage: '1 tab',
    route: 'Oral',
    frequency: `three times a day, only when needed freq${n}`,
    duration: '5 days',
    instructions: n % 3 === 0 ? null : `${'after food, '.repeat(n)}note${n}`,
    created_at: '2026-12-13T00:00:00.000Z',
    drug_master_id: null,
    frequency_code: null,
    duration_value: null,
    duration_unit: null,
    route_code: null,
    dose_qty: null,
    dose_unit: null,
    form: null,
    food_timing: null,
  };
}

const LONG_PARTS: Record<string, (length: number) => Partial<PrescriptionPdfBodyData>> = {
  advice: (length) => ({ advice: lines(length) }),
  paragraph: (length) => ({
    hopi: numbered(length * 5, (n) => `word${n} and some rest`).join(' '),
  }),
  'own section': (length) => ({
    planCustomSections: [
      {
        title: 'Plan',
        body: lines(length),
        children: [{ title: 'Diet', body: lines(length, length) }],
      },
    ],
  }),
  'test package': (length) => ({
    investigations: `CBC; Package: ${numbered(length * 2, (n) => `word${n} test`).join(', ')}`,
  }),
  medicines: (length) => ({
    allergies: numbered(length % 19, (n) => `line ${n}`).join('\n'),
    medicines: numbered(Math.ceil(length / 6), String).map((n) => medicine(Number(n))),
  }),
};

const slip = (
  pageSize: 'a4' | 'a5',
  body: Partial<PrescriptionPdfBodyData>
): PrescriptionPdfData => ({
  header: { doctorName: 'Dr. Test', clinicName: 'Test Clinic', clinicAddress: '1 Test Road' },
  footer: {
    doctorName: 'Dr. Test',
    shortId: 'breaks12',
    generatedAtLabel: '13 Dec 2026',
    footerLine: 'Clinic hours: 9 am to 5 pm',
  },
  patient: {
    patientName: 'Test Patient',
    patientAge: '42',
    patientGender: 'F',
    visitDateLabel: '13 Dec 2026',
  },
  body: {
    allergies: null,
    cc: 'Fever × 3 days',
    hopi: null,
    vitals: 'BP 128/82',
    examinationFindings: null,
    socialHistory: null,
    provisionalDiagnosis: 'Viral fever',
    investigations: null,
    advice: null,
    followUp: 'After 3 days',
    patientEducation: null,
    referral: null,
    medicines: [],
    customSubsections: [],
    objectiveCustomSections: [],
    assessmentCustomSections: [],
    planCustomSections: [],
    ...body,
  },
  layout: {
    preset: 'classic',
    accentColor: '#1D4ED8',
    preprintMarginTopMm: 40,
    preprintMarginBottomMm: 20,
    pageSize,
    // The least and the most crowded page.
    bodyTextSize: pageSize === 'a5' ? 'large' : 'medium',
  },
});

interface Row {
  text: string;
  /** Counted from the bottom of the page, as PDFs do. */
  y: number;
}

/** The text of each page in rows, from top to bottom. */
async function pagesOf(data: PrescriptionPdfData): Promise<Row[][]> {
  const element = React.createElement(PrescriptionDocument, {
    data,
  }) as unknown as React.ReactElement<DocumentProps>;
  const pdf = new Uint8Array((await renderToBuffer(element)) as Buffer);
  const file = await pdfjs.getDocument({ data: pdf, verbosity: 0 }).promise;
  const pages: Row[][] = [];
  for (let n = 1; n <= file.numPages; n += 1) {
    const { items } = await (await file.getPage(n)).getTextContent();
    const rows = new Map<number, Row>();
    for (const item of items) {
      if (!('str' in item) || item.str.trim() === '') continue;
      const y = Math.round(item.transform[5] as number);
      const row = rows.get(y) ?? { text: '', y };
      row.text += ` ${item.str}`;
      rows.set(y, row);
    }
    pages.push([...rows.values()].sort((a, b) => b.y - a.y));
  }
  return pages;
}

const TITLE =
  /^ (ALLERGIES|CHIEF COMPLAINT|HISTORY.*|VITALS|.*DIAGNOSIS|INVESTIGATIONS|Package|RX|ADVICE|FOLLOW-UP|PLAN|DIET|#.*)$/;

/** The line above the clinic hours, and some air over it. */
const FOOTER_LINE = 20;

const numbersIn = (text: string, word: string): string[] =>
  [...text.matchAll(new RegExp(`${word}(\\d+)`, 'g'))].map((match) => match[1]!);

async function main(): Promise<void> {
  // The library notes each box that cannot be split. Here there must be none.
  const warnings: unknown[] = [];
  console.warn = (warning: unknown) => warnings.push(warning);

  for (const pageSize of ['a4', 'a5'] as const) {
    for (const [name, part] of Object.entries(LONG_PARTS)) {
      for (let length = 2; length <= 74; length += 4) {
        const body = part(length);
        const pages = await pagesOf(slip(pageSize, body));
        const where = `${name}, length ${length}, ${pageSize}`;

        const bodies = pages.map((rows, n) => {
          const footer = rows.findIndex((row) => row.text.includes('Clinic hours'));
          const above = rows.slice(0, footer);
          const last = above[above.length - 1];
          assert.ok(footer > 0 && last, `${where}: page ${n + 1} is empty`);
          assert.ok(
            last.y - rows[footer]!.y > FOOTER_LINE,
            `${where}: "${last.text}" runs into the footer of page ${n + 1}`
          );
          assert.ok(
            !TITLE.test(last.text),
            `${where}: "${last.text}" stands alone at the end of page ${n + 1}`
          );
          return above.map((row) => row.text).join('\n');
        });

        const typed = numbersIn(JSON.stringify(body), 'word').sort();
        const printed = bodies.flatMap((text) => numbersIn(text, 'word')).sort();
        assert.deepStrictEqual(printed, typed, `${where}: words are missing or printed twice`);

        if (name === 'medicines') {
          for (const text of bodies) {
            const names = numbersIn(text, 'word');
            const notes = names.filter((n) => Number(n) % 3 !== 0);
            assert.deepStrictEqual(
              [numbersIn(text, 'freq').sort(), numbersIn(text, 'note').sort()],
              [names.sort(), notes.sort()],
              `${where}: a medicine is split over two pages`
            );
          }
        }
      }
    }
  }

  // A section that fits on a page is not split, but moves there as a whole.
  for (let before = 1; before <= 45; before += 4) {
    const body = { hopi: numbered(before, () => 'line').join('\n'), advice: lines(15) };
    const pages = await pagesOf(slip('a4', body));
    const withAdvice = pages.filter((rows) => rows.some((row) => /word\d/.test(row.text)));
    assert.strictEqual(
      withAdvice.length,
      1,
      `15 lines of advice after ${before} others were split`
    );
  }

  // The QR code stays with its titles and its link, wherever the page ends.
  const guides = { titles: ['Guide one', 'Guide two'], url: 'https://app.test/g/Abcdefgh12345678' };
  for (let before = 1; before <= 60; before += 3) {
    const pages = await pagesOf(slip('a5', { advice: lines(before), handouts: guides }));
    const texts = pages.map((rows) => rows.map((row) => row.text).join('\n'));
    const withGuides = texts.filter((text) => /GUIDE|Guide|app\.test/.test(text));
    assert.strictEqual(withGuides.length, 1, `the guides after ${before} lines were split`);
    for (const part of ['GUIDES', 'Guide one', 'Guide two', 'app.test/g/']) {
      assert.ok(withGuides[0]!.includes(part), `"${part}" is missing after ${before} lines`);
    }
    // At the bottom of the last page, close to the footer and not over it.
    const last = pages[pages.length - 1]!;
    const link = last.find((row) => row.text.includes('app.test/g/'));
    const footer = last.find((row) => row.text.includes('Clinic hours'));
    assert.ok(link && footer, `the guides after ${before} lines are not on the last page`);
    const gap = link.y - footer.y;
    assert.ok(gap > FOOTER_LINE && gap < 45, `the guides after ${before} lines are ${gap} away`);
  }
  const many = {
    ...guides,
    titles: numbered(8, (n) => `Guide ${n} with a long name that goes on and on and on`),
  };
  const crowded = await pagesOf(slip('a5', { advice: lines(3), handouts: many }));
  assert.strictEqual(crowded.length, 1, 'eight long names pushed the QR code to a new page');
  assert.ok(
    crowded[0]!.some((row) => row.text.includes('and 5 more')),
    'the count is missing'
  );
  const without = await pagesOf(slip('a4', { advice: lines(3), handouts: null }));
  assert.ok(
    !without.flat().some((row) => row.text.includes('GUIDES')),
    'an empty QR block printed'
  );

  assert.deepStrictEqual(warnings, []);
  console.log('page breaks ok');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
