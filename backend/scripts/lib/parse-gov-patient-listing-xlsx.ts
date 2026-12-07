/**
 * Parse a Punjab gov "Patient Listing Report" exported as .xlsx into visit rows.
 *
 * The xlsx export masks mobiles (e.g. 9*7*5*8*5*), so `mobile` is always ''.
 * CR No. arrives as a number cell (3.11532400024923E+14); 15 digits are exact
 * in a double, so we rebuild the integer string and require 15 digits.
 *
 * Never logs names, CR numbers or mobiles. Returns counts of skipped rows only.
 */
import { unzipSync, strFromU8 } from 'fflate';
import { mapGender, parseVisitDate, type GovOpdVisit } from './parse-gov-patient-listing';

export type XlsxSkipReason =
  | 'bad_cr'
  | 'no_name'
  | 'bad_gender'
  | 'bad_age'
  | 'bad_date'
  | 'bad_visit_type';

export interface XlsxParseResult {
  visits: GovOpdVisit[];
  skipped: Record<XlsxSkipReason, number>;
}

const REQUIRED_HEADERS = {
  cr: 'CR No.',
  name: 'Patient Name',
  father: 'Father Name',
  gender: 'Gender',
  age: 'Age',
  date: 'Visit Date',
  visit: 'Visit Type',
} as const;

type HeaderKey = keyof typeof REQUIRED_HEADERS;

const CR15 = /^\d{15}$/;
const AGE_YR = /^(\d+)\s*Yr$/i;

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&');
}

function textRuns(xml: string): string {
  const out: string[] = [];
  const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) out.push(decodeXml(m[1]));
  return out.join('');
}

function sharedStrings(files: Record<string, Uint8Array>): string[] {
  const raw = files['xl/sharedStrings.xml'];
  if (!raw) return [];
  const xml = strFromU8(raw);
  const out: string[] = [];
  const re = /<si>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) out.push(textRuns(m[1]));
  return out;
}

function colIndex(ref: string): number {
  const letters = (ref.match(/^[A-Z]+/) ?? [''])[0];
  let v = 0;
  for (const ch of letters) v = v * 26 + (ch.charCodeAt(0) - 64);
  return v - 1;
}

/** Rows of the first worksheet as sparse column → string maps. */
export function readFirstSheetRows(xlsx: Uint8Array): Array<Map<number, string>> {
  const files = unzipSync(xlsx);
  const sheetName = Object.keys(files)
    .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort()[0];
  if (!sheetName) throw new Error('No worksheet found in xlsx');
  const strings = sharedStrings(files);
  const xml = strFromU8(files[sheetName]);
  const rows: Array<Map<number, string>> = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(xml)) !== null) {
    const row = new Map<number, string>();
    let cm: RegExpExecArray | null;
    cellRe.lastIndex = 0;
    while ((cm = cellRe.exec(rm[1])) !== null) {
      const attrs = cm[1];
      const body = cm[2] ?? '';
      const ref = (attrs.match(/\br="([A-Z]+\d+)"/) ?? [])[1];
      if (!ref) continue;
      const type = (attrs.match(/\bt="([^"]+)"/) ?? [])[1];
      let value: string;
      if (type === 'inlineStr') {
        value = textRuns(body);
      } else {
        const v = (body.match(/<v>([\s\S]*?)<\/v>/) ?? [])[1];
        if (v === undefined) continue;
        value = type === 's' ? (strings[Number(v)] ?? '') : decodeXml(v);
      }
      value = value.trim();
      if (value !== '') row.set(colIndex(ref), value);
    }
    rows.push(row);
  }
  return rows;
}

/** 15-digit CR from a string or numeric cell (`3.11532400024923E+14`). */
export function normalizeCr(raw: string): string | null {
  const t = raw.trim();
  if (CR15.test(t)) return t;
  if (!/^[\d.]+(E\+?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n > Number.MAX_SAFE_INTEGER) return null;
  const s = BigInt(n).toString();
  return CR15.test(s) ? s : null;
}

export function parseGovPatientListingXlsx(xlsx: Uint8Array): XlsxParseResult {
  const rows = readFirstSheetRows(xlsx);
  const skipped: Record<XlsxSkipReason, number> = {
    bad_cr: 0,
    no_name: 0,
    bad_gender: 0,
    bad_age: 0,
    bad_date: 0,
    bad_visit_type: 0,
  };

  const headerAt = rows.findIndex((r) => [...r.values()].includes(REQUIRED_HEADERS.cr));
  if (headerAt < 0) throw new Error('Header row with "CR No." not found');
  const header = rows[headerAt];
  const col = {} as Record<HeaderKey, number>;
  for (const key of Object.keys(REQUIRED_HEADERS) as HeaderKey[]) {
    const label = REQUIRED_HEADERS[key];
    const idx = [...header.entries()].find(([, v]) => v === label)?.[0];
    if (idx === undefined) throw new Error(`Missing column: ${label}`);
    col[key] = idx;
  }

  const visits: GovOpdVisit[] = [];
  for (const row of rows.slice(headerAt + 1)) {
    if (row.size === 0) continue;
    const cr = normalizeCr(row.get(col.cr) ?? '');
    if (!cr) {
      skipped.bad_cr += 1;
      continue;
    }
    const name = (row.get(col.name) ?? '').replace(/\s+/g, ' ').trim();
    if (!name) {
      skipped.no_name += 1;
      continue;
    }
    const gender = mapGender((row.get(col.gender) ?? '').trim().toUpperCase());
    if (!gender) {
      skipped.bad_gender += 1;
      continue;
    }
    const ageMatch = (row.get(col.age) ?? '').match(AGE_YR);
    if (!ageMatch) {
      skipped.bad_age += 1;
      continue;
    }
    const visitDate = parseVisitDate((row.get(col.date) ?? '').trim());
    if (!visitDate) {
      skipped.bad_date += 1;
      continue;
    }
    const visitType = (row.get(col.visit) ?? '').trim();
    if (visitType !== 'New' && visitType !== 'Revisit') {
      skipped.bad_visit_type += 1;
      continue;
    }
    const fatherRaw = (row.get(col.father) ?? '').replace(/\s+/g, ' ').trim();
    visits.push({
      cr,
      name,
      fatherName: fatherRaw && fatherRaw !== '-' ? fatherRaw : null,
      gender,
      ageYears: Number(ageMatch[1]),
      mobile: '',
      visitDate,
      visitType,
    });
  }
  return { visits, skipped };
}

/** Age today from the age recorded at the last visit (whole years elapsed). */
export function ageNowFromVisit(ageAtVisit: number, visitDate: Date, now: Date): number {
  let years = now.getUTCFullYear() - visitDate.getUTCFullYear();
  const beforeAnniversary =
    now.getUTCMonth() < visitDate.getUTCMonth() ||
    (now.getUTCMonth() === visitDate.getUTCMonth() && now.getUTCDate() < visitDate.getUTCDate());
  if (beforeAnniversary) years -= 1;
  return ageAtVisit + Math.max(0, years);
}
