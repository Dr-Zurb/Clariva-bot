/**
 * What the visit chat sends after the mask.
 * A clinical line keeps every word. A person or a town is still hidden.
 * Dummy names only.
 */

import { describe, expect, it } from '@jest/globals';

import {
  defaultNameCatalogs,
  runWithNameCatalogs,
  type NameCatalogs,
} from '../../../../src/services/chart-ai/name-catalog';
import { maskChartModelInput } from '../../../../src/services/chart-ai/mask-input';
import { CHART_RECORD_PAGE } from '../../../../src/services/liora/pages';
import { prepareLioraAsk } from '../../../../src/services/liora/rules';
import { chartAgentSkill } from '../../../../src/services/liora/skills/chart-agent';

const base = defaultNameCatalogs();
/** Arpit is a real brand and a common first name. */
const catalogs: NameCatalogs = {
  ...base,
  medicines: [
    ...base.medicines,
    { name: 'Aripiprazole', terms: ['aripiprazole', 'arpit'], strengths: [] },
    { name: 'Amitriptyline', terms: ['amitriptyline', 'eliwel'], strengths: [] },
  ],
};
const BOOK = ['meera', 'sunil', 'pan', 'gala'];

function sent(question: string, names: readonly string[] = BOOK): string {
  return runWithNameCatalogs(catalogs, () => {
    const prepared = prepareLioraAsk({
      skills: [chartAgentSkill],
      pageKey: CHART_RECORD_PAGE,
      question,
      earlier: [],
      pageSummary: 'Writable: yes',
      providers: {},
      mask: { patientNames: names, cueNames: ['asha'], doctorCity: 'Pune', namesAvailable: true },
    });
    if (!prepared.ok) throw new Error(prepared.message);
    return prepared.turns[prepared.turns.length - 1]?.content ?? '';
  });
}

async function box(text: string): Promise<string> {
  const patientNames = async () => ({ names: BOOK, cueNames: ['asha'], available: true });
  return (await maskChartModelInput(text, 'doctor-1', 'cid', { patientNames })).text;
}

const KEPT = [
  'pain in left leg 2 days',
  'weakness in right arm',
  'pain in both knees',
  'pain in lower back',
  'burning in urine 2 days',
  'blood in stool',
  'pain in parotid',
  'worse at night',
  'cough from three days',
  'cough in winter',
  'Fever, Headache 3 days',
  'fever, Vomiting, Loose motions',
  'Fever, Avoid oily food',
  'Drink Plenty of fluids',
  'Joint Swelling 2 days',
  'Burning Micturition',
  'Urine Routine',
  'PCM 650 SOS, Azithromycin 500 OD',
  'Dolo 650, Pantoprazole 40 OD, Cetirizine 10 HS',
  'Dolo 650, Rosuvas 10 HS',
  'Dolo 650, Zoltrix 10 OD',
  'Tab Zoltrix 10 OD, Syp Ambrox 5 ml TDS',
  'Start Telma 40 OD',
  'Pan 40 OD',
  'gala dard 2 din',
];

describe('a clinical line reaches the model as said', () => {
  it.each(KEPT)('visit chat: %s', (line) => {
    expect(sent(line)).toBe(line);
  });

  it.each(KEPT)('complaint and medicine boxes: %s', async (line) => {
    expect(await box(line)).toBe(line);
  });

  it('keeps a brand from the loaded list', () => {
    expect(sent('Eliwel 10 HS')).toBe('Eliwel 10 HS');
    expect(sent('fever, Eliwel at night')).toBe('fever, Eliwel at night');
  });
});

describe('a person or a town is still hidden on a visit', () => {
  it.each([
    ['Ramesh Patil has fever', /Ramesh|Patil/],
    ['Meera ko fever', /Meera/],
    ['Asha has cough', /Asha/],
    ['Sunil 500 mg BD dena', /Sunil/],
    ['Mr Joshi pain in left leg', /Joshi/],
    ['Mr Wilson has cough', /Wilson/],
    ['Gala has fever', /Gala/],
    ['Pan has fever', /Pan\b/],
    ['fever, Ramesh 45 M', /Ramesh/],
    ['pain, Baner', /Baner/],
    ['fever, Kharadi 2 days', /Kharadi/],
    ['came from hadapsar with fever', /hadapsar/],
    ['mail pain.riya@clinic.test', /riya|clinic/],
    ['call 9876543210 pain in left ear', /98765/],
  ])('%s', (line, hidden) => {
    expect(sent(line)).not.toMatch(hidden);
  });

  it('hides a first name that is also a brand', () => {
    expect(sent('Arpit has fever 2 days')).toBe('Patient A has fever 2 days');
    expect(sent('Arpit Sharma, fever')).not.toMatch(/Arpit|Sharma/);
    expect(sent('fever for Arpit', [...BOOK, 'arpit'])).not.toMatch(/Arpit/);
    expect(sent('Arpit 10 OD')).toBe('Arpit 10 OD');
  });

  it('still blurs the age and the town for a rare condition', () => {
    expect(sent("A 34-year-old in Wai with Wilson's disease")).toBe(
      "Someone in their 30s in Pune with Wilson's disease"
    );
  });

  it('keeps two items apart when a town between them is hidden', () => {
    expect(sent('Dolo 650, Baner, 10 days')).toBe('Dolo 650, 10 days');
  });
});
