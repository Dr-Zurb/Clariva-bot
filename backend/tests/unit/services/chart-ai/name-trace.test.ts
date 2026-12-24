import { describe, expect, it } from '@jest/globals';

import { defaultNameCatalogs, type NameCatalogs } from '../../../../src/services/chart-ai/name-catalog';
import { recognizeNames } from '../../../../src/services/chart-ai/name-recognizer';
import { traceChartOperations } from '../../../../src/services/chart-ai/trace-edits';
import { medicineFromDrug } from '../../../../src/services/chart-ai/visit-catalog';

function op(section: string, value: Record<string, unknown>) {
  return { op: 'add', section, value, source: 'doctor' };
}

describe('catalog trace', () => {
  const catalogs = defaultNameCatalogs();

  it('keeps a change that came without its source, and still drops one the doctor did not say', () => {
    const azithro = {
      op: 'add',
      section: 'medicines',
      value: { name: 'Azithromycin', strengthValue: 500, durationValue: 5, durationUnit: 'days' },
    };
    const said = 'make it 5 days\nazithro 500 OD x 3 days';
    expect(traceChartOperations([azithro], said, catalogs)).toEqual([
      expect.objectContaining({ source: 'doctor', value: expect.objectContaining({ durationValue: 5 }) }),
    ]);
    expect(traceChartOperations([azithro], 'fever 2 days', catalogs)).toEqual([]);
  });

  it.each(['chest xray', 'Chest X ray', 'chest x-ray'])('writes "%s" as the listed Chest X-ray', (label) => {
    expect(traceChartOperations([op('investigations', { label })], label, catalogs)).toEqual([
      expect.objectContaining({ value: { label: 'Chest X-ray' } }),
    ]);
  });

  it('traces Dolo 650 to Paracetamol 650 mg', () => {
    const traced = traceChartOperations(
      [op('medicines', { name: 'Paracetamol', strengthValue: 650, strengthUnit: 'mg' })],
      'Dolo 650',
      catalogs
    );
    expect(traced[0]).toMatchObject({
      value: { name: 'Paracetamol', strengthValue: 650, strengthUnit: 'mg' },
    });
    expect(JSON.stringify(traced[0])).not.toContain('notInCatalog');
  });

  it('traces azithro 500 OD for 3 days on each part', () => {
    const traced = traceChartOperations(
      [
        op('medicines', {
          name: 'Azithromycin',
          strengthValue: 500,
          strengthUnit: 'mg',
          frequencyCode: 'OD',
          durationValue: 3,
          durationUnit: 'days',
        }),
      ],
      'azithro 500 OD x 3 days',
      catalogs
    );
    expect(traced[0]).toMatchObject({
      value: {
        name: 'Azithromycin',
        strengthValue: 500,
        strengthUnit: 'mg',
        frequencyCode: 'OD',
        durationValue: 3,
        durationUnit: 'days',
      },
    });
  });

  it('traces Pan 40 before breakfast', () => {
    const traced = traceChartOperations(
      [
        op('medicines', {
          name: 'Pantoprazole',
          strengthValue: 40,
          strengthUnit: 'mg',
          foodTiming: 'before_food',
          instructions: 'before breakfast',
        }),
      ],
      'Pan 40 before breakfast',
      catalogs
    );
    expect(traced[0]).toMatchObject({
      value: {
        name: 'Pantoprazole',
        strengthValue: 40,
        strengthUnit: 'mg',
        foodTiming: 'before_food',
        instructions: 'before breakfast',
      },
    });
  });

  it('traces TFT and thyroid profile to the order-catalog test', () => {
    const fromShort = traceChartOperations(
      [op('investigations', { label: 'TFT' })],
      'TFT',
      catalogs
    );
    const fromWords = traceChartOperations(
      [op('investigations', { label: 'thyroid profile' })],
      'thyroid profile',
      catalogs
    );
    expect(fromShort[0]).toMatchObject({ value: { label: 'Thyroid profile' } });
    expect(fromWords[0]).toMatchObject({ value: { label: 'Thyroid profile' } });
  });

  it('keeps a complaint in the language the doctor used', () => {
    const traced = traceChartOperations(
      [op('complaints', { name: 'Gale mein dard', duration: '3 days' })],
      'gale mein dard 3 din',
      catalogs
    );
    expect(traced[0]).toMatchObject({ value: { name: 'Gale mein dard', duration: '3 days' } });
  });

  it('clears a strength the doctor did not say', () => {
    const traced = traceChartOperations(
      [op('medicines', { name: 'Paracetamol', strengthValue: 500, strengthUnit: 'mg' })],
      'PCM only',
      catalogs
    );
    expect(traced[0]).toMatchObject({ value: { name: 'Paracetamol' } });
    expect(JSON.stringify(traced[0])).not.toContain('500');
  });

  it('traces a diagnosis the doctor said by a catalog synonym', () => {
    const withDiagnosis: NameCatalogs = {
      ...catalogs,
      diagnoses: [{ label: 'Type 2 diabetes mellitus', terms: ['type 2 diabetes mellitus', 'sugar', 'diabetes'] }],
      diagnosesLoaded: true,
    };
    const traced = traceChartOperations(
      [op('diagnoses', { label: 'sugar' })],
      'sugar',
      withDiagnosis
    );
    expect(traced[0]).toMatchObject({ value: { label: 'Type 2 diabetes mellitus' } });
  });

  it('drops a medicine, a test, and a diagnosis the doctor did not say', () => {
    const traced = traceChartOperations(
      [
        op('medicines', { name: 'Amoxicillin', strengthValue: 500, strengthUnit: 'mg' }),
        op('investigations', { label: 'HbA1c' }),
        op('diagnoses', { label: 'Dengue' }),
      ],
      'sore throat 2 days',
      catalogs
    );
    expect(traced).toEqual([]);
  });

  it('keeps an unknown drug the doctor said and marks it', () => {
    const traced = traceChartOperations(
      [op('medicines', { name: 'Zoltrix', strengthValue: 10, strengthUnit: 'mg' })],
      'Zoltrix 10',
      catalogs
    );
    expect(traced[0]).toMatchObject({
      value: { name: 'Zoltrix', strengthValue: 10, strengthUnit: 'mg', notInCatalog: true },
    });
  });

  it('traces a favourite the message did not name', () => {
    const withFavourite: NameCatalogs = { ...catalogs, favourites: ['Azithromycin'] };
    const traced = traceChartOperations(
      [op('medicines', { name: 'Azithromycin' })],
      'same as last time',
      withFavourite
    );
    expect(traced[0]).toMatchObject({ value: { name: 'Azithromycin' } });
  });

  it('keeps a brand the doctor said when the model wrote the generic', () => {
    const traced = traceChartOperations(
      [{ op: 'add', section: 'medicines', source: 'doctor', value: { name: 'Calcium', strengthValue: 500, frequencyCode: 'OD' } }],
      'Shelcal 500 OD',
      catalogs
    );
    expect(traced[0]).toMatchObject({ value: { name: 'Calcium', strengthValue: 500, frequencyCode: 'OD' } });
    const chest = traceChartOperations(
      [{ op: 'add', section: 'tests', source: 'doctor', value: { label: 'Chest X-ray' } }],
      'chest xray',
      catalogs
    );
    expect(chest[0]).toMatchObject({ section: 'investigations', value: { label: 'Chest X-ray' } });
  });

  it('keeps Pan when the timing was sent as the frequency, and maps a test section', () => {
    const pan = traceChartOperations(
      [
        {
          op: 'add',
          section: 'medicines',
          source: 'doctor',
          value: {
            name: 'Pantoprazole',
            strengthValue: 40,
            strengthUnit: null,
            frequencyCode: 'before breakfast',
            durationValue: null,
            durationUnit: null,
          },
        },
      ],
      'Pan 40 before breakfast',
      catalogs
    );
    expect(pan[0]).toMatchObject({
      value: { name: 'Pantoprazole', strengthValue: 40, foodTiming: 'before_food' },
    });
    const cbc = traceChartOperations(
      [{ op: 'add', section: 'tests', source: 'doctor', value: { label: 'CBC' } }],
      'CBC',
      catalogs
    );
    expect(cbc[0]).toMatchObject({ section: 'investigations', value: { label: 'CBC' } });
    const bd = traceChartOperations(
      [{ op: 'add', section: 'medicines', source: 'doctor', value: { name: 'Cetirizine', frequencyCode: 'HS' } }],
      'Cetirizine 10 HS',
      catalogs
    );
    expect(bd[0]).toMatchObject({ value: { name: 'Cetirizine', frequencyCode: 'QHS' } });
  });

  it('turns a nested vital, a follow-up label, advice, and a referral into chart changes', () => {
    const temp = traceChartOperations(
      [{ op: 'add', section: 'vitals', value: { name: 'temperature', value: 38.2 }, source: 'doctor' }],
      'temp 38.2',
      catalogs
    );
    expect(temp[0]).toMatchObject({ op: 'change', section: 'vitals', itemId: 'tempC', value: 38.2, expected: null });
    const pressure = traceChartOperations(
      [{ op: 'add', section: 'vitals', value: { name: 'bp', value: 140 }, source: 'doctor' }],
      'BP 140/90',
      catalogs
    );
    expect(pressure.map((item) => ('itemId' in item ? item.itemId : ''))).toEqual(['bpSystolic', 'bpDiastolic']);
    const follow = traceChartOperations(
      [{ op: 'add', section: 'followUp', value: { label: 'Review in 3 days' }, source: 'doctor' }],
      'review in 3 days',
      catalogs
    );
    expect(follow[0]).toMatchObject({ op: 'change', section: 'followUp', value: { value: 3, unit: 'days' } });
    const advice = traceChartOperations(
      [{ op: 'add', section: 'advice', value: 'Rest', source: 'doctor' }],
      'advise rest',
      catalogs
    );
    expect(advice[0]).toMatchObject({ op: 'change', section: 'advice', value: 'Rest', expected: '' });
    const referral = traceChartOperations(
      [{ op: 'add', section: 'followUp', value: { label: 'ENT' }, source: 'doctor' }],
      'refer to ENT',
      catalogs
    );
    expect(referral[0]).toMatchObject({ op: 'change', section: 'referral', value: 'ENT' });
  });

  it('recognizes a dose, a frequency, and a catalog medicine for the reply check', () => {
    const mentions = recognizeNames('azithro 500 mg OD x 3 days', catalogs);
    expect(mentions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'medicine', name: 'Azithromycin', inCatalog: true }),
        expect.objectContaining({ kind: 'dose', text: expect.stringMatching(/500\s*mg/i) }),
        expect.objectContaining({ kind: 'frequency', name: 'OD' }),
        expect.objectContaining({ kind: 'duration' }),
      ])
    );
  });
});

describe('drug master rows', () => {
  it('maps a brand and its strength onto the generic', () => {
    const medicine = medicineFromDrug({
      id: '1',
      generic_name: 'Paracetamol',
      brand_names: ['Dolo'],
      strength: '650 mg',
      form: 'tablet',
      route_default: 'oral',
      created_at: '',
      updated_at: '',
    });
    expect(medicine.name).toBe('Paracetamol');
    expect(medicine.terms).toContain('dolo');
    expect(medicine.strengths).toEqual(
      expect.arrayContaining([{ term: 'dolo 650', value: 650, unit: 'mg' }])
    );
  });
});
