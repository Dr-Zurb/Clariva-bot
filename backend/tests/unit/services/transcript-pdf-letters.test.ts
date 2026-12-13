/**
 * Hindi letters and symbols on the transcript PDF. Makes real PDFs with made-up
 * text and reads them back: which text stands where.
 */

import { PassThrough } from 'stream';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf';
import { logger } from '../../../src/config/logger';
import type { ComposeTranscriptInput } from '../../../src/services/transcript-pdf-composer';

const LEFT = 48;
const RIGHT = 595.28 - 48;
const ABOVE_FOOTER = 48 + 72;

interface Line {
  text: string;
  from: number;
  to: number;
  /** Counted from the bottom of the page, as PDFs do. */
  y: number;
}

async function print(
  context: Partial<ComposeTranscriptInput['context']>,
  bodies: string[],
  compose = composer()
): Promise<{ pdf: Buffer; pages: Line[][] }> {
  const output = new PassThrough();
  const chunks: Buffer[] = [];
  output.on('data', (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise((resolve) => output.on('end', resolve));
  await compose({
    context: {
      sessionId: '11111111-2222-3333-4444-555555555555',
      doctorDisplayName: 'Test',
      practiceName: 'Test Clinic',
      patientDisplayName: 'Test Patient',
      consultEndedAtIso: '2026-12-13T09:45:00.000Z',
      modality: 'text',
      voiceTranscriptionPending: false,
      ...context,
    },
    messages: bodies.map((body, i) => ({
      kind: 'text',
      createdAtIso: new Date(Date.UTC(2026, 11, 13, 9, i)).toISOString(),
      senderRole: 'patient',
      body,
    })),
    voiceSegments: [],
    output,
    generatedAt: new Date('2026-12-13T10:00:00.000Z'),
  });
  await finished;
  const pdf = Buffer.concat(chunks);
  return { pdf, pages: await read(pdf) };
}

const composer =
  (): typeof import('../../../src/services/transcript-pdf-composer').composeTranscriptPdfStream =>
    jest.requireActual('../../../src/services/transcript-pdf-composer').composeTranscriptPdfStream;

async function read(pdf: Buffer): Promise<Line[][]> {
  const file = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise;
  const pages: Line[][] = [];
  for (let n = 1; n <= file.numPages; n += 1) {
    const { items } = await (await file.getPage(n)).getTextContent();
    const lines = new Map<number, Line>();
    for (const item of items) {
      if (!('str' in item) || item.str === '') continue;
      const [from, y] = [item.transform[4] as number, item.transform[5] as number];
      const line = lines.get(Math.round(y * 10)) ?? { text: '', from, to: from, y };
      line.text += item.str;
      line.to = Math.max(line.to, from + item.width);
      lines.set(Math.round(y * 10), line);
    }
    pages.push([...lines.values()]);
  }
  return pages;
}

const textOf = (pages: Line[][]): string[] =>
  pages.flat().map((line) => line.text.trim().replace(/ +/g, ' '));

describe('letters on the transcript PDF', () => {
  it('prints Hindi and symbols, also in names', async () => {
    const { pages } = await print(
      { practiceName: 'टेस्ट क्लब', doctorDisplayName: 'शर', patientDisplayName: 'कमला ≤5' },
      ['बुखार 3\u20115 days, SpO₂ ≤94% → दवा (खाना) ₹500, 50 \u03bcg', 'Temp ≥101 °F\nβ-hCG']
    );
    const text = textOf(pages);
    expect(text).toContain('Patient: कमला ≤5');
    expect(text).toContain('Dr. शर');
    // Helvetica's micro sign reads back as the Greek letter.
    expect(text).toContain(
      '14:30 Patient: बुखार 3-5 days, SpO2 ≤94% → दवा (खाना) ₹500, 50 \u03bcg'
    );
    expect(text).toContain('14:31 Patient: Temp ≥101 °F');
    expect(text).toContain('β-hCG');
  });

  it('prints a box for a letter that no font has', async () => {
    const { pages } = await print({}, ['Thank you 🙏 ਬੁ ok']);
    expect(textOf(pages)).toContain('14:30 Patient: Thank you □ □ ok');
  });

  it('adds no font to a transcript without such letters', async () => {
    const { pdf } = await print({}, ['Fever of 101 °F since 3 days – no cough.']);
    expect(pdf.toString('latin1')).not.toContain('/FontFile2');
  });

  it('loses nothing of a long message, and keeps it above the footer', async () => {
    const words = Array.from({ length: 900 }, (_, i) =>
      i % 3 === 0 ? `बुखार${i}` : i % 3 === 1 ? `w${i}` : `≥${i}`
    );
    const { pages } = await print({}, [words.join('    ')]);
    expect(pages.length).toBeGreaterThan(1);

    const body = pages.map((lines) => lines.filter(({ y }) => y > ABOVE_FOOTER));
    const printed = textOf(body).join(' ').split(/ +/);
    expect(printed.slice(printed.indexOf('बुखार0'))).toEqual(words);
    for (const lines of body) {
      lines.sort((a, b) => b.y - a.y);
      lines.forEach((line, i) => {
        expect(line.from).toBeCloseTo(LEFT, 1);
        expect(line.to).toBeLessThanOrEqual(RIGHT + 0.5);
        if (i > 0) expect(lines[i - 1]!.y - line.y).toBeGreaterThan(10);
      });
    }
  });

  it('breaks a word that is wider than the page', async () => {
    const link = `https://example.com/${'long/'.repeat(60)}`;
    const { pages } = await print({}, [`देख ${link} अब`]);
    const lines = pages[0]!.filter(({ y }) => y > ABOVE_FOOTER);
    expect(textOf([lines]).join('')).toContain(`देख ${link} अब`);
    lines.forEach((line) => expect(line.to).toBeLessThanOrEqual(RIGHT + 0.5));
  });

  it('keeps the footer on the page when the clinic has a long name', async () => {
    for (const practiceName of [
      'Test Multi-Speciality Hospital, Diagnostic Centre and Research Institute',
      'टेस्ट क्लब एवं सर्व रोग उपचार तथा जाँच घर, कमला नगर',
    ]) {
      const { pages } = await print({ practiceName, hasRecording: true }, ['Hello']);
      expect(pages).toHaveLength(1);
      const footer = pages[0]!.filter(({ y }) => y < ABOVE_FOOTER);
      expect(footer).toHaveLength(4);
      footer.forEach((line, i) => {
        expect(line.from).toBeGreaterThanOrEqual(LEFT - 0.5);
        expect(line.to).toBeLessThanOrEqual(RIGHT + 0.5);
        if (i > 0) expect(footer[i - 1]!.y - line.y).toBeGreaterThan(8);
      });
    }
  });

  it('still prints when the font files are missing', async () => {
    const error = jest.spyOn(logger, 'error').mockImplementation(() => undefined as never);
    let compose!: ReturnType<typeof composer>;
    jest.isolateModules(() => {
      jest.doMock('../../../src/config/logger', () => ({ logger }));
      jest.doMock('../../../src/templates/prescription-pdf/fonts/font-files', () => {
        const actual = jest.requireActual(
          '../../../src/templates/prescription-pdf/fonts/font-files'
        );
        const missing = (): Array<{ src: string }> => [{ src: '/no/such/font.ttf' }];
        return {
          ...actual,
          FONT_FILES: { [actual.HINDI_FONT]: missing, [actual.SYMBOL_FONT]: missing },
        };
      });
      compose = composer();
    });

    const { pages } = await print({}, ['दवा 3\u20115 days, ≤94%'], compose);
    expect(textOf(pages)).toContain('14:30 Patient: ?? 3-5 days, ?94%');
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});
