/**
 * Gov OPD "Patient Listing Report" xlsx parser. Placeholder data only.
 */
import { describe, it, expect } from '@jest/globals';
import { strToU8, zipSync } from 'fflate';
import {
  ageNowFromVisit,
  normalizeCr,
  parseGovPatientListingXlsx,
} from '../../../scripts/lib/parse-gov-patient-listing-xlsx';
import { uniquePatientsFromVisits } from '../../../scripts/lib/parse-gov-patient-listing';

function cellXml(ref: string, value: string | number): string {
  if (typeof value === 'number') return `<c r="${ref}"><v>${value}</v></c>`;
  return `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;
}

function buildXlsx(rows: Array<Array<string | number | null>>): Uint8Array {
  const cols = 'ABCDEFGHI';
  const body = rows
    .map((r, i) => {
      const cells = r
        .map((v, c) => (v === null ? '' : cellXml(`${cols[c]}${i + 1}`, v)))
        .join('');
      return `<row r="${i + 1}">${cells}</row>`;
    })
    .join('');
  const sheet = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
  return zipSync({ 'xl/worksheets/sheet1.xml': strToU8(sheet) });
}

const HEADER = ['S.No', 'CR No.', 'Patient Name', 'Father Name', 'Gender', 'Age', 'Mobile NO', 'Visit Date', 'Visit Type'];

describe('parseGovPatientListingXlsx', () => {
  it('reads title rows, numeric CR cells, and drops masked mobiles', () => {
    const xlsx = buildXlsx([
      ['Patient Listing Report'],
      [],
      [],
      HEADER,
      [1, '1.00000000000001E+14', 'Test Patient', 'Test Father', 'F', '40Yr', '9*0*0*0*0*', '01-Jan-2026', 'New'],
      [2, '1.00000000000001E+14', 'Test Patient', 'Test Father', 'F', '41Yr', '9*0*0*0*0*', '05-Jun-2026', 'Revisit'],
      [3, '200000000000002', 'Other Patient', '-', 'M', '7Yr', '8*0*0*0*0*', '10-Feb-2026', 'New'],
      [4, 'not-a-cr', 'Bad Row', '-', 'M', '7Yr', '', '10-Feb-2026', 'New'],
      [5, '300000000000003', 'Bad Age', '-', 'M', '7 months', '', '10-Feb-2026', 'New'],
    ]);

    const { visits, skipped } = parseGovPatientListingXlsx(xlsx);
    expect(visits).toHaveLength(3);
    expect(skipped.bad_cr).toBe(1);
    expect(skipped.bad_age).toBe(1);
    expect(visits.every((v) => v.mobile === '')).toBe(true);

    const patients = uniquePatientsFromVisits(visits);
    expect(patients).toHaveLength(2);
    const first = patients.find((p) => p.cr === '100000000000001');
    expect(first?.ageYears).toBe(41);
    expect(first?.gender).toBe('female');
    expect(first?.fatherName).toBe('Test Father');
    const second = patients.find((p) => p.cr === '200000000000002');
    expect(second?.fatherName).toBeNull();
  });

  it('throws when the CR No. header is missing', () => {
    expect(() => parseGovPatientListingXlsx(buildXlsx([['S.No', 'Name']]))).toThrow(/CR No\./);
  });
});

describe('normalizeCr', () => {
  it('rebuilds a 15-digit CR from a scientific-notation cell', () => {
    expect(normalizeCr('1.23456789012345E+14')).toBe('123456789012345');
    expect(normalizeCr('123456789012345')).toBe('123456789012345');
  });

  it('rejects anything that is not exactly 15 digits', () => {
    expect(normalizeCr('12345')).toBeNull();
    expect(normalizeCr('1.5E+3')).toBeNull();
    expect(normalizeCr('abc')).toBeNull();
  });
});

describe('ageNowFromVisit', () => {
  it('adds whole years since the visit', () => {
    const visit = new Date(Date.UTC(2025, 11, 10));
    expect(ageNowFromVisit(40, visit, new Date(Date.UTC(2026, 11, 9)))).toBe(40);
    expect(ageNowFromVisit(40, visit, new Date(Date.UTC(2026, 11, 10)))).toBe(41);
  });
});
