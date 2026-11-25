import { readFileSync } from 'fs';
import { resolve } from 'path';

import { beforeEach, describe, expect, it } from '@jest/globals';

import { maskText } from '../../../../src/services/liora/mask';
import {
  classifyPatientNames,
  clearPatientNameCache,
  PATIENT_NAME_CAP,
  readDoctorPatientNames,
} from '../../../../src/services/liora/patient-names';

describe('Halo Sense patient names', () => {
  beforeEach(() => {
    clearPatientNameCache();
  });

  it('hides a listed first name in any case, and leaves another doctor out', async () => {
    const load = async (doctorId: string) => {
      if (doctorId === 'doctor-a') return { patients: ['Kavita Sharma'], appointments: ['Kavita'] };
      if (doctorId === 'doctor-b') return { patients: ['Mehul'], appointments: [] };
      return null;
    };
    const own = await readDoctorPatientNames('doctor-a', 'c1', { load });
    const other = await readDoctorPatientNames('doctor-b', 'c1', { load });
    expect(own.available).toBe(true);
    expect(own.names).toEqual(expect.arrayContaining(['kavita sharma', 'kavita']));
    expect(own.names.join(' ')).not.toContain('mehul');
    expect(other.names.join(' ')).not.toContain('kavita');

    const hidden = maskText('kavita came in', { patientNames: own.names, cueNames: own.cueNames });
    expect(hidden.text).toBe('Patient A came in');
    expect(hidden.text.toLowerCase()).not.toContain('kavita');

    const left = maskText('mehul came in', { patientNames: own.names, cueNames: own.cueNames });
    expect(left.text).toBe('mehul came in');
  });

  it('keeps a common word and a very short name for the cue rule', () => {
    const book = classifyPatientNames(['Asha', 'Sunny', 'Rose', 'Om', 'Al', 'A', 'Kavita']);
    expect(book.names).toContain('kavita');
    expect(book.names).not.toEqual(expect.arrayContaining(['asha', 'sunny', 'rose', 'om', 'al']));
    expect(book.cueNames).toEqual(expect.arrayContaining(['asha', 'sunny', 'rose', 'om', 'al']));
    expect(book.cueNames).not.toContain('a');

    const lower = maskText('asha ko cough hai', { cueNames: book.cueNames, patientNames: book.names });
    expect(lower.text).toBe('asha ko cough hai');
    const titled = maskText('Asha came in', { cueNames: book.cueNames });
    expect(titled.text).toContain('Patient A');
    expect(titled.text.toLowerCase()).not.toContain('asha');
  });

  it('returns an empty book when the read fails, and does not keep that failure', async () => {
    const failed = await readDoctorPatientNames('doctor-c', 'c1', {
      load: async () => {
        throw new Error('down');
      },
    });
    expect(failed).toEqual({ names: [], cueNames: [], available: false });
    const later = await readDoctorPatientNames('doctor-c', 'c1', {
      load: async () => ({ patients: ['Riya'], appointments: [] }),
    });
    expect(later.available).toBe(true);
    expect(later.names).toContain('riya');
  });

  it('stops at the cap and stays fast for a few thousand names', () => {
    const label = (index: number): string => {
      const alphabet = 'abcdefghijklmnopqrstuvwxyz';
      let n = index;
      let out = 'p';
      for (let step = 0; step < 4; step += 1) {
        out += alphabet[n % 26] ?? 'a';
        n = Math.floor(n / 26);
      }
      return out;
    };
    const target = label(10);
    const raw = Array.from({ length: 3000 }, (_item, index) => label(index));
    const started = Date.now();
    const book = classifyPatientNames(raw);
    const masked = maskText(`${target} came in`, { patientNames: book.names });
    const elapsed = Date.now() - started;
    expect(book.names.length + book.cueNames.length).toBeLessThanOrEqual(PATIENT_NAME_CAP);
    expect(masked.text.toLowerCase()).not.toContain(target);
    expect(elapsed).toBeLessThan(100);
  });

  it('reads only that doctor and does not log the names', () => {
    const source = readFileSync(resolve(__dirname, '../../../../src/services/liora/patient-names.ts'), 'utf8');
    expect(source).toContain(".eq('doctor_id', doctorId)");
    expect(source).toContain(".order('created_at', { ascending: false })");
    expect(source).toContain('patients');
    expect(source).toContain('patient_name');
    expect(source).not.toContain('console.');
    expect(source).not.toContain('logger');
  });
});
