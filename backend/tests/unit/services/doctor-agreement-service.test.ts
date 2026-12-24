import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

jest.mock('../../../src/config/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));
jest.mock('../../../src/utils/audit-logger', () => ({ logDataModification: jest.fn() }));

import * as database from '../../../src/config/database';
import { LEGAL_DOCUMENTS, LEGAL_DOCUMENT_SET } from '../../../src/constants/legal-documents';
import {
  agreeToLegalDocuments,
  chooseAgreementLater,
  getDoctorAgreementStatus,
} from '../../../src/services/doctor-agreement-service';
import { logDataModification } from '../../../src/utils/audit-logger';
import { ConflictError } from '../../../src/utils/errors';

const mockedDb = database as jest.Mocked<typeof database>;
const DOCTOR = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const DAY = 24 * 60 * 60 * 1000;

type Row = Record<string, string>;

/** Two small tables that keep the first row for a key, as the real ones do. */
function mountTables(seed: { agreements?: Row[]; later?: Row[] } = {}) {
  const tables: Record<string, Row[]> = {
    doctor_agreements: [...(seed.agreements ?? [])],
    doctor_agreement_later: [...(seed.later ?? [])],
  };
  const from = (name: string) => {
    const filters: Array<[string, string]> = [];
    const found = () =>
      (tables[name] ?? []).filter((row) => filters.every(([key, value]) => row[key] === value));
    const query = {
      select: () => query,
      eq: (key: string, value: string) => {
        filters.push([key, value]);
        return query;
      },
      maybeSingle: async () => ({ data: found()[0] ?? null, error: null }),
      then: (done: (result: unknown) => unknown) => done({ data: found(), error: null }),
      upsert: async (
        input: Row | Row[],
        options: { onConflict: string; ignoreDuplicates: boolean }
      ) => {
        expect(options.ignoreDuplicates).toBe(true);
        const keys = options.onConflict.split(',');
        for (const row of Array.isArray(input) ? input : [input]) {
          const known = tables[name].some((old) => keys.every((key) => old[key] === row[key]));
          if (!known) {
            const now = new Date().toISOString();
            tables[name].push({ agreed_at: now, first_at: now, ...row });
          }
        }
        return { error: null };
      },
    };
    return query;
  };
  mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);
  return tables;
}

describe('doctor agreement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks a doctor with no record, and offers Later', async () => {
    mountTables();
    const status = await getDoctorAgreementStatus(DOCTOR, 'c');
    expect(status).toMatchObject({ agreed: false, laterUntil: null, canChooseLater: true });
    expect(status.documents.map((row) => row.document)).toEqual(['terms', 'privacy']);
  });

  it('saves one row for each document, and a second time changes nothing', async () => {
    const tables = mountTables();
    const first = await agreeToLegalDocuments(DOCTOR, LEGAL_DOCUMENTS, 'c');
    expect(first.agreed).toBe(true);
    const saved = JSON.stringify(tables.doctor_agreements);
    expect(tables.doctor_agreements).toHaveLength(LEGAL_DOCUMENTS.length);

    await agreeToLegalDocuments(DOCTOR, LEGAL_DOCUMENTS, 'c');
    expect(JSON.stringify(tables.doctor_agreements)).toBe(saved);
    expect(logDataModification).toHaveBeenCalledWith(
      'c',
      DOCTOR,
      'create',
      'doctor_agreement',
      DOCTOR
    );
  });

  it('refuses a version the doctor did not see, or only some of the documents', async () => {
    const tables = mountTables();
    const old = LEGAL_DOCUMENTS.map((row) => ({ ...row, version: '2026-10-01' }));
    await expect(agreeToLegalDocuments(DOCTOR, old, 'c')).rejects.toBeInstanceOf(ConflictError);
    await expect(
      agreeToLegalDocuments(DOCTOR, LEGAL_DOCUMENTS.slice(0, 1), 'c')
    ).rejects.toBeInstanceOf(ConflictError);
    expect(tables.doctor_agreements).toHaveLength(0);
  });

  it('asks again after a new version, and keeps the old agreement', async () => {
    const tables = mountTables({
      agreements: LEGAL_DOCUMENTS.map(({ document }) => ({
        doctor_id: DOCTOR,
        document,
        version: '2026-10-01',
        agreed_at: '2026-10-02T00:00:00.000Z',
      })),
    });
    expect((await getDoctorAgreementStatus(DOCTOR, 'c')).agreed).toBe(false);
    await agreeToLegalDocuments(DOCTOR, LEGAL_DOCUMENTS, 'c');
    expect(tables.doctor_agreements).toHaveLength(2 * LEGAL_DOCUMENTS.length);
  });

  it('does not count another doctor', async () => {
    mountTables();
    await agreeToLegalDocuments(OTHER, LEGAL_DOCUMENTS, 'c');
    expect((await getDoctorAgreementStatus(DOCTOR, 'c')).agreed).toBe(false);
  });

  it('lets Later work for 14 days from the first time', async () => {
    const firstAt = '2026-12-24T06:00:00.000Z';
    const start = new Date(firstAt).getTime();
    mountTables({
      later: [{ doctor_id: DOCTOR, document_set: LEGAL_DOCUMENT_SET, first_at: firstAt }],
    });
    const at = (days: number) =>
      getDoctorAgreementStatus(DOCTOR, 'c', new Date(start + days * DAY));
    expect((await at(13.9)).canChooseLater).toBe(true);
    expect((await at(14)).canChooseLater).toBe(false);
    expect((await at(1)).laterUntil).toBe('2027-01-07T06:00:00.000Z');
  });

  it('does not add days when Later is chosen again', async () => {
    const firstAt = '2026-12-24T06:00:00.000Z';
    const tables = mountTables({
      later: [{ doctor_id: DOCTOR, document_set: LEGAL_DOCUMENT_SET, first_at: firstAt }],
    });
    await chooseAgreementLater(DOCTOR, 'c');
    expect(tables.doctor_agreement_later).toEqual([
      { doctor_id: DOCTOR, document_set: LEGAL_DOCUMENT_SET, first_at: firstAt },
    ]);
  });
});

describe('versions', () => {
  it('are the dates the website shows', () => {
    const website = readFileSync(
      resolve(__dirname, '../../../../frontend/lib/legal/versions.ts'),
      'utf8'
    );
    for (const { document, version } of LEGAL_DOCUMENTS) {
      expect(website).toContain(`${document.toUpperCase()}_VERSION = "${version}"`);
    }
  });
});

describe('311_doctor_agreements.sql', () => {
  const sql = readFileSync(
    resolve(__dirname, '../../../migrations/311_doctor_agreements.sql'),
    'utf8'
  ).replace(/--.*$/gm, '');

  it('turns row security on for both tables and adds no policy', () => {
    expect(sql).toMatch(/ALTER TABLE doctor_agreements ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/ALTER TABLE doctor_agreement_later ENABLE ROW LEVEL SECURITY/);
    expect(sql).not.toMatch(/CREATE POLICY/i);
  });

  it('only adds: nothing is dropped, changed or seeded', () => {
    expect(sql).not.toMatch(/\b(DROP|UPDATE|INSERT|TRUNCATE)\b/i);
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
  });
});
