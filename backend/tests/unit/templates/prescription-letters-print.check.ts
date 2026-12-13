/**
 * Hindi letters and symbols on the printed slip.
 *
 * Run with ts-node (Jest cannot parse @react-pdf/renderer, which is ESM).
 * Renders real PDFs with made-up text and checks what was laid out: that every
 * letter comes from a font that has it, and where each line ends.
 *
 * With the argument "missing-fonts" it checks that a slip still prints without
 * the font files.
 */

import * as assert from 'assert';
import * as React from 'react';
import { Document, Font, Page, View, renderToBuffer } from '@react-pdf/renderer';
import { canPrint, HINDI_FONT } from '../../../src/templates/prescription-pdf/fonts/font-files';
import { loadPrintFonts } from '../../../src/templates/prescription-pdf/fonts/print-fonts';
import { PrescriptionDocument } from '../../../src/templates/prescription-pdf/PrescriptionDocument';
import { NOT_IN_HELVETICA, printable } from '../../../src/templates/prescription-pdf/printable';
import { styles } from '../../../src/templates/prescription-pdf/styles';
import { Text } from '../../../src/templates/prescription-pdf/Text';
import type { PrescriptionPdfData } from '../../../src/templates/prescription-pdf/types';

/**
 * Each word with the shapes the font has for it, from HarfBuzz, the reference
 * for shaping Hindi:
 *   hb-shape --no-glyph-names --no-clusters --no-positions FONT WORD
 *
 * Only ई and ऐ differ on purpose. HarfBuzz draws them in two pieces (7 506 and
 * 15 40), and we take the font's one-piece shapes (8 and 16).
 *
 * Keep the order: the library used to mix up words that share a shape, so each
 * word also tests the ones after it.
 */
const SHAPES: Array<[word: string, shapes: string]> = [
  ['में', '80 512'],
  ['ऐंठन', '15 512 67 75'],
  ['ऐ', '16'],
  ['में', '80 512'],
  ['ई', '8'],
  ['विटामिन', '545 84 66 31 546 80 75'],
  ['ईसीजी', '8 87 33 63 33'],
  ['दवाई', '73 84 31 8'],
  ['उँगली', '9 101 58 83 33'],
  ['ज़्यादा', '273 81 31 73 31'],
  ['सर्दी', '87 73 643'],
  ['क्षय', '90 81'],
  ['ज्ञान', '91 31 75'],
  ['श्रीमती', '317 33 80 71 33'],
  ['हड्डी', '88 436 33'],
  ['ट्रॉमा', '66 508 45 80 31'],
  ['कँपकँपी', '56 101 76 56 101 76 33'],
  ['विशेषज्ञ', '545 84 85 40 86 91'],
  ['हृदय', '500 73 81'],
  ['गुर्दे', '58 34 73 514'],
  ['पिएँ।', '546 76 15 101 128'],
  ['(सीबीसी),', '796 87 33 78 33 87 33 797 800'],
];

/** Typed or pasted, and how it must look on paper. What looks the same is a code. */
const PRINTED: Array<[typed: string, printed: string]> = [
  ['for 3\u20115 days, 1\u20110\u20111, 7\u201010 days', 'for 3-5 days, 1-0-1, 7-10 days'],
  ['RE \u22122.50 D', 'RE \u22122.50 D'],
  ['50 \u03bcg, 5\u202fmg', '50 \u00b5g, 5 mg'],
  ['SpO₂ ≤94%, TLC ↑ → β-hCG, ≈ 12', 'SpO2 ≤94%, TLC ↑ → β-hCG, ≈ 12'],
  ['10⁹/L, 10¹⁰, 10⁻³, Ca²⁺, 38⁰C, cm²', '10^9/L, 10^10, 10^-3, Ca2+, 38°C, cm²'],
  ['CD4⁺, reflexes 3⁺, HCO₃⁻', 'CD4+, reflexes 3+, HCO3-'],
  ['1⅓ tab, ⅔ tab, ½ tab, 101℉', '1 1/3 tab, 2/3 tab, ½ tab, 101°F'],
  ['height 5′ 6″, ♀, Śrī', 'height 5′ 6″, ♀, Śrī'],
  // "Not more than" must never print as "more than".
  ['\u226f 5, >\u0338 5, =\u0338 5', '□ 5, □ 5, ≠ 5'],
  ['✓ Rest, ✗ Salt, BP ⬆\ufe0f, 1\ufe0f\u20e3', '√ Rest, × Salt, BP ↑, 1'],
  ['①5 mg, 🙏, ਬੁਖਾਰ', '□5 mg, □, □□□'],
  ['zero\u200bwidth\ufeff, BP\t120/80\r\nnext\u2028line', 'zerowidth, BP 120/80\nnext\nline'],
];

const ADVICE = [
  'बुखार, खाँसी, सिर दर्द, ऐंठन और कमज़ोरी (3 दिन से), रात में ज़्यादा।',
  'ज़्यादा पानी पिएँ; नमक कम लें। उल्टी-दस्त हो तो ओआरएस लें, बार-बार थोड़ा-थोड़ा।',
  'ऐसे में तुरंत अस्पताल आएँ: साँस फूलना, तेज़ बुखार (102 °F से ऊपर), बेहोशी, दौरा पड़ना।',
  'Tab. Paracetamol 500 mg बुखार होने पर लें, दिन में 3 बार से ज़्यादा नहीं (max 3 g/day)।',
  'BP/शुगर रोज़ जाँचें, CBC/ईसीजी करवाएँ; B12की कमी, विटामिन ई रोज़, दही-चावल, मिर्च-मसाला नहीं।',
  'बुखार,खाँसी,सिर दर्द,कमज़ोरी,चक्कर,उल्टी,दस्त,भूख न लगना; पैरासिटामोल+क्लोरफेनिरामाइन, ₹500',
  'SpO₂ ≤94% या बुखार ≥101 °F → तुरंत अस्पताल आएँ, 50 \u03bcg गोली रोज़।',
  'Temp ≥101 °F, TSH ≤4.5 \u03bcIU/mL, β-hCG, TNF-α, RE \u22122.50 DS, platelets 250 × 10⁹/L.',
];

const HINDI_SLIP: PrescriptionPdfData = {
  header: { doctorName: 'डॉ. टेस्ट', clinicName: 'टेस्ट क्लिनिक', clinicAddress: '1, टेस्ट रोड' },
  footer: {
    doctorName: 'डॉ. टेस्ट',
    shortId: 'hindi123',
    generatedAtLabel: '13 Dec 2026',
    footerLine: 'सोमवार से शनिवार',
  },
  patient: {
    patientName: 'श्रीमती टेस्ट मरीज़',
    patientAge: '42',
    patientGender: 'F',
    visitDateLabel: '13 Dec 2026',
    address: '2, नमूना गली',
  },
  body: {
    allergies: 'पेनिसिलिन',
    cc: 'बुखार × 3 days, बाएँ पैर में दर्द × 1 week',
    hopi: 'बुखार — कँपकँपी के साथ',
    vitals: 'BP 128/82 · SpO₂ 98%',
    examinationFindings: 'गला लाल; nodes ≤1 cm',
    socialHistory: 'धूम्रपान: ≈ 12 pack-yrs',
    provisionalDiagnosis: 'वायरल बुखार',
    investigations: 'β-hCG; ईसीजी',
    advice: ADVICE.join('\n'),
    followUp: '3\u20115 दिन बाद',
    referral: 'हड्डी रोग विशेषज्ञ',
    medicines: [
      {
        id: 'med-0',
        prescription_id: 'rx-hindi',
        sort_order: 0,
        medicine_name: 'सिरप डेक्सट्रोमेथॉर्फन',
        dosage: '⅓ गोली',
        route: null,
        frequency: 'सुबह-दोपहर-शाम',
        duration: '7\u201110 days',
        instructions: 'खाने के बाद, बुखार ≥101 °F होने पर',
        created_at: '2026-12-13T00:00:00.000Z',
        drug_master_id: null,
        frequency_code: null,
        duration_value: null,
        duration_unit: null,
        route_code: 'oral',
        dose_qty: null,
        dose_unit: null,
        form: null,
        food_timing: null,
      },
    ],
    customSubsections: [
      {
        title: 'परहेज़',
        body: 'तीखा खाना न लें',
        children: [{ title: 'ठंडी चीज़ें', body: 'आइसक्रीम' }],
      },
    ],
    objectiveCustomSections: [],
    assessmentCustomSections: [],
    planCustomSections: [],
  },
};

const ENGLISH_SLIP: PrescriptionPdfData = {
  ...HINDI_SLIP,
  header: { doctorName: 'Dr. Test', clinicName: 'Test Clinic' },
  footer: { doctorName: 'Dr. Test', shortId: 'engl1234', generatedAtLabel: '13 Dec 2026' },
  patient: { ...HINDI_SLIP.patient, patientName: 'Test Patient', address: '2 Sample Street' },
  body: {
    ...HINDI_SLIP.body,
    allergies: null,
    cc: 'Fever × 3 days',
    hopi: null,
    examinationFindings: null,
    socialHistory: null,
    provisionalDiagnosis: 'Viral fever – 100.4 °F',
    investigations: 'CBC; ECG',
    advice: 'Plenty of fluids.',
    followUp: null,
    referral: null,
    medicines: [],
    customSubsections: [],
  },
};

interface PrintFont {
  layout(text: string): { glyphs: Array<{ id: number }> };
  hasGlyphForCodePoint(letter: number): boolean;
}
interface Line {
  string: string;
  runs: Array<{
    start: number;
    end: number;
    attributes: { font: PrintFont[] };
    glyphs: Array<{ id: number }>;
  }>;
}
interface LayoutNode {
  lines?: Line[];
  children?: LayoutNode[];
}

const fontOf = (fontFamily: string): PrintFont =>
  Font.getFont({ fontFamily }).data as unknown as PrintFont;

const ids = (glyphs: Array<{ id: number }>): string => glyphs.map((g) => g.id).join(' ');

/** Some letters can be stored in two ways, and the library changes one to the other. */
const letters = (text: string): string => text.normalize('NFC').replace(/\s+/g, '');

function textsIn(node: LayoutNode): Line[][] {
  return [
    ...(node.lines ? [node.lines] : []),
    ...(node.children ?? []).flatMap((child) => textsIn(child)),
  ];
}

/** Renders the PDF. Returns its bytes and, for each text on it, the lines. */
async function print(document: React.ReactElement): Promise<{ bytes: Buffer; texts: Line[][] }> {
  let layout: LayoutNode = {};
  const bytes = await renderToBuffer(
    React.cloneElement(document as React.ReactElement<Record<string, unknown>>, {
      onRender: (result: { _INTERNAL__LAYOUT__DATA_: LayoutNode }) => {
        layout = result._INTERNAL__LAYOUT__DATA_;
      },
    }) as Parameters<typeof renderToBuffer>[0]
  );
  assert.strictEqual(bytes.subarray(0, 5).toString('utf8'), '%PDF-');
  return { bytes, texts: textsIn(layout) };
}

const printPage = (...children: React.ReactNode[]): ReturnType<typeof print> =>
  print(
    React.createElement(
      Document,
      null,
      React.createElement(Page, { size: 'A4', style: styles.page }, ...children)
    )
  );

const printSlip = (data: PrescriptionPdfData): ReturnType<typeof print> =>
  print(PrescriptionDocument({ data }) as React.ReactElement);

const textOf = (lines: Line[]): string => letters(lines.map((line) => line.string).join(''));

/** Every letter comes from a font that has it, and a Hindi word has all its shapes. */
function checkLettersOn(line: Line): void {
  for (const run of line.runs) {
    const text = line.string.slice(run.start, run.end);
    const font = run.attributes.font[0]!;
    for (const letter of text) {
      assert.ok(
        letter === '\n' || font.hasGlyphForCodePoint(letter.codePointAt(0)!),
        `"${letter}" in "${line.string}" prints as another letter`
      );
    }
    if (font === fontOf(HINDI_FONT)) {
      assert.strictEqual(ids(run.glyphs), ids(font.layout(text).glyphs), `shapes of ${text}`);
    }
  }
}

function checkHindiWords(): void {
  for (const [word, shapes] of SHAPES) {
    assert.strictEqual(ids(fontOf(HINDI_FONT).layout(word).glyphs), shapes, `shapes of ${word}`);
  }
}

/**
 * Whatever is typed, some font has what is printed, and no number comes from
 * nowhere. Returns the letters that print as they are, but not in Helvetica.
 */
function checkEveryLetter(): string[] {
  const helvetica = fontOf('Helvetica');
  const inOtherFonts: string[] = [];
  assert.ok(canPrint('≤') && canPrint('ब') && !canPrint('ਬ'), 'canPrint is wrong');
  for (let code = 0x20; code < 0x20000; code += 1) {
    // No letters: control codes, and halves of a letter.
    if ((code > 0x7e && code < 0xa0) || (code >= 0xd800 && code <= 0xdfff)) continue;
    const letter = String.fromCodePoint(code);
    const name = `U+${code.toString(16)}`;
    const isHelvetica = !NOT_IN_HELVETICA.test(letter);
    assert.strictEqual(isHelvetica, helvetica.hasGlyphForCodePoint(code), name);

    const printed = printable(letter);
    if (isHelvetica) assert.strictEqual(printed, letter, name);
    assert.ok(
      [...printed].every((l) => !NOT_IN_HELVETICA.test(l) || canPrint(l)),
      `${name} prints as "${printed}", which no font has`
    );
    assert.ok(
      /\p{N}/u.test(letter) || !/\p{N}/u.test(printed),
      `${name} is not a number but prints as ${printed}`
    );
    if (printed === letter && !isHelvetica && !/\p{M}/u.test(letter)) inOtherFonts.push(letter);
  }
  return inOtherFonts;
}

/** Symbols in a text of normal size, and in bold, slanted and large text. */
async function checkSymbols(inOtherFonts: string[]): Promise<void> {
  for (const [typed, printed] of PRINTED) {
    // Here every space counts: "1 1/3 tab" is not "11/3 tab".
    assert.strictEqual(printable(typed), printed);
  }
  const all = inOtherFonts.join(' ');
  const examples = [...PRINTED, [all, all], ['बुखार→दवा', 'बुखार→दवा']] as typeof PRINTED;
  for (const style of [
    {},
    { fontFamily: 'Helvetica-Bold' },
    { fontStyle: 'italic' as const },
    { fontSize: 16 },
  ]) {
    const { texts } = await printPage(
      ...examples.map(([typed]) => React.createElement(Text, { style }, typed))
    );
    texts.flat().forEach(checkLettersOn);
    assert.deepStrictEqual(
      texts.map(textOf),
      examples.map(([, printed]) => letters(printed))
    );
  }
}

async function checkLineEnds(): Promise<void> {
  for (let width = 110; width <= 520; width += 10) {
    const { texts } = await printPage(
      ...ADVICE.map((advice) =>
        React.createElement(View, { style: { width } }, React.createElement(Text, null, advice))
      )
    );
    const lines = texts.flat();
    lines.forEach(checkLettersOn);
    for (const { string } of lines) {
      assert.ok(!/^[,;:.!?)\]।]/.test(string.trim()), `at ${width}: a line starts "${string}"`);
    }
    // Also fails when a dash was added at the end of a line.
    assert.strictEqual(textOf(lines), letters(printable(ADVICE.join('\n'))), `at ${width}`);
  }
}

async function checkHindiSlip(): Promise<void> {
  const { bytes, texts } = await printSlip(HINDI_SLIP);
  texts.flat().forEach(checkLettersOn);
  const printed = texts.map(textOf).join('\n');
  const { header, footer, patient, body } = HINDI_SLIP;
  const [medicine] = body.medicines;
  const [section] = body.customSubsections!;
  for (const typed of [
    header.clinicName,
    header.clinicAddress,
    footer.footerLine,
    patient.patientName,
    patient.address,
    body.allergies,
    body.cc,
    body.hopi,
    body.vitals,
    body.examinationFindings,
    body.socialHistory,
    body.provisionalDiagnosis,
    'ईसीजी',
    ...ADVICE,
    body.followUp,
    body.referral,
    medicine!.medicine_name,
    medicine!.dosage,
    medicine!.frequency,
    medicine!.duration,
    medicine!.instructions,
    section!.title,
    section!.body,
    section!.children[0]!.title,
    section!.children[0]!.body,
  ]) {
    assert.ok(printed.includes(letters(printable(typed!))), `the slip is missing: ${typed}`);
  }
  assert.ok(bytes.includes('NotoSansDevanagari'), 'the Hindi font is not in the PDF');
}

async function checkEnglishSlip(): Promise<void> {
  const { bytes, texts } = await printSlip(ENGLISH_SLIP);
  texts.flat().forEach(checkLettersOn);
  for (const font of ['NotoSansDevanagari', 'LiberationSans']) {
    assert.ok(!bytes.includes(font), `an English slip carries the font ${font}`);
  }
}

async function checkMissingFonts(): Promise<void> {
  const register = Font.register;
  Font.register = ((family: { fonts: Array<{ src: string }> }) => {
    const fonts = family.fonts.map((f) =>
      f.src.endsWith('.ttf') ? { ...f, src: '/no/font.ttf' } : f
    );
    register({ ...family, fonts } as never);
  }) as typeof Font.register;

  const problems: unknown[] = [];
  await loadPrintFonts((error) => problems.push(error));
  assert.strictEqual(problems.length, 2, 'both missing fonts must be reported');

  for (const data of [ENGLISH_SLIP, HINDI_SLIP]) {
    const { texts } = await printSlip(data);
    const printed = texts.map(textOf).join('\n');
    assert.ok(printed.includes('×3days'), 'a slip without the fonts lost its English text');
    assert.ok(printed.includes('SpO298%'), 'a slip without the fonts lost SpO2');
  }
}

async function checkAll(): Promise<void> {
  await loadPrintFonts((error) => {
    throw error;
  });
  checkHindiWords();
  await checkSymbols(checkEveryLetter());
  await checkLineEnds();
  await checkHindiSlip();
  await checkEnglishSlip();
  // Once more: printing must not spoil the shapes for the next slip.
  checkHindiWords();
}

(process.argv[2] === 'missing-fonts' ? checkMissingFonts() : checkAll())
  .then(() => console.log('letters print ok'))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
