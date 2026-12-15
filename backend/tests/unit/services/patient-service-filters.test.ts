/**
 * Filtered patients list service tests (pr-02).
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import {
  bulkTagPatientsForDoctor,
  listPatientsForDoctor,
  listPatientsForDoctorFiltered,
} from '../../../src/services/patient-service';
import {
  __resetKpisCacheForTests,
  computePatientsKpis,
} from '../../../src/services/patient-overview-service';
import * as database from '../../../src/config/database';
import * as auditLogger from '../../../src/utils/audit-logger';
import { createFakePatientDb } from '../../fixtures/fake-patient-db';

jest.mock('../../../src/config/database');
jest.mock('../../../src/utils/audit-logger');
// The tile counts import this indirectly; its PDF library does not load in Jest.
jest.mock('../../../src/services/prescription-pdf-service', () => ({
  generatePrescriptionPdf: jest.fn(async () => Buffer.from([])),
  buildPrescriptionPdfContext: jest.fn(async () => ({})),
}));

const mockedDb = database as jest.Mocked<typeof database>;
const mockedAudit = auditLogger as jest.Mocked<typeof auditLogger>;

const doctorId = '550e8400-e29b-41d4-a716-446655440000';
const correlationId = 'corr-filtered-list';

const pidA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const pidB = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

function createSequentialSupabase(
  responses: Array<{ data: unknown; error: unknown }>
) {
  let idx = 0;
  const getNext = () => responses[idx++] ?? { data: null, error: null };

  const makeChain = () => {
    const chain: Record<string, unknown> = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      not: jest.fn().mockReturnThis(),
      in: jest.fn().mockReturnThis(),
      is: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockReturnThis(),
      or: jest.fn().mockReturnThis(),
      ilike: jest.fn().mockReturnThis(),
    };
    (chain as { then?: unknown }).then = (resolve: (v: unknown) => void) =>
      Promise.resolve(getNext()).then(resolve);
    return chain;
  };

  return { from: jest.fn().mockImplementation(() => makeChain()) };
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function baseListResponses() {
  const createdRecent = isoDaysAgo(10);
  const createdOld = isoDaysAgo(120);
  return [
    { data: [{ patient_id: pidA }, { patient_id: pidB }], error: null },
    { data: [], error: null },
    { data: [], error: null },
    {
      data: [
        {
          id: pidA,
          name: 'Alice Smith',
          phone: '+15550001111',
          medical_record_number: 'P-00001',
          patient_tag: 'VIP',
          platform_external_id: 'ig_alice',
          created_at: createdRecent,
        },
        {
          id: pidB,
          name: 'Bob Jones',
          phone: '+15550002222',
          medical_record_number: 'P-00002',
          patient_tag: null,
          platform_external_id: null,
          created_at: createdOld,
        },
      ],
      error: null,
    },
    {
      data: [
        { patient_id: pidA, appointment_date: isoDaysAgo(14) },
        { patient_id: pidB, appointment_date: isoDaysAgo(200) },
      ],
      error: null,
    },
  ];
}

describe('listPatientsForDoctorFiltered', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    (mockedAudit.logDataAccess as jest.Mock) = jest
      .fn()
      .mockImplementation(() => Promise.resolve());
  });

  it('applies q filter and pagination metadata', async () => {
    mockedDb.getSupabaseAdminClient.mockReturnValue(
      createSequentialSupabase(baseListResponses()) as never
    );

    const result = await listPatientsForDoctorFiltered(
      doctorId,
      { q: 'alice', page: 1, pageSize: 20 },
      correlationId
    );

    expect(result.patients).toHaveLength(1);
    expect(result.patients[0].name).toBe('Alice Smith');
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
  });

  it('filters untagged segment', async () => {
    mockedDb.getSupabaseAdminClient.mockReturnValue(
      createSequentialSupabase(baseListResponses()) as never
    );

    const result = await listPatientsForDoctorFiltered(
      doctorId,
      { segment: 'untagged', page: 1, pageSize: 50 },
      correlationId
    );

    expect(result.patients).toHaveLength(1);
    expect(result.patients[0].id).toBe(pidB);
  });

  it('filters active-90d by last appointment', async () => {
    mockedDb.getSupabaseAdminClient.mockReturnValue(
      createSequentialSupabase(baseListResponses()) as never
    );

    const result = await listPatientsForDoctorFiltered(
      doctorId,
      { segment: 'active-90d', page: 1, pageSize: 50 },
      correlationId
    );

    expect(result.patients.map((p) => p.id)).toEqual([pidA]);
  });

  it('ranks name matches ahead of relative-name matches for q', async () => {
    const created = isoDaysAgo(10);
    const responses = [
      { data: [{ patient_id: pidA }, { patient_id: pidB }], error: null },
      { data: [], error: null },
      { data: [], error: null },
      {
        data: [
          {
            id: pidB,
            name: 'Manjot Kaur',
            phone: '+15550002222',
            medical_record_number: 'P-00002',
            guardian_name: 'Jasbir Singh',
            created_at: created,
          },
          {
            id: pidA,
            name: 'Jasbir Kaur',
            phone: '+15550001111',
            medical_record_number: 'P-00001',
            guardian_name: 'Kewal Singh',
            created_at: created,
          },
        ],
        error: null,
      },
      { data: [], error: null },
    ];
    mockedDb.getSupabaseAdminClient.mockReturnValue(
      createSequentialSupabase(responses) as never
    );

    const result = await listPatientsForDoctorFiltered(
      doctorId,
      { q: 'jasbir', page: 1, pageSize: 20, sort: 'last-visit-desc' },
      correlationId
    );

    expect(result.patients.map((p) => p.name)).toEqual(['Jasbir Kaur', 'Manjot Kaur']);
  });

  it('sorts by name ascending', async () => {
    mockedDb.getSupabaseAdminClient.mockReturnValue(
      createSequentialSupabase(baseListResponses()) as never
    );

    const result = await listPatientsForDoctorFiltered(
      doctorId,
      { sort: 'name-asc', page: 1, pageSize: 50 },
      correlationId
    );

    expect(result.patients.map((p) => p.name)).toEqual(['Alice Smith', 'Bob Jones']);
  });

  it('drops archived rows unless includeArchived is set', async () => {
    const responses = [
      ...baseListResponses().slice(0, 3),
      {
        data: [
          ...(baseListResponses()[3].data as Array<Record<string, unknown>>),
          {
            id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
            name: 'Archived Patel',
            phone: '+15550003333',
            medical_record_number: 'P-00003',
            patient_tag: null,
            platform_external_id: null,
            created_at: isoDaysAgo(5),
            archived_at: '2026-08-23T10:00:00.000Z',
          },
        ],
        error: null,
      },
      baseListResponses()[4],
    ];

    mockedDb.getSupabaseAdminClient.mockReturnValue(
      createSequentialSupabase(responses) as never
    );

    const hidden = await listPatientsForDoctorFiltered(
      doctorId,
      { page: 1, pageSize: 50 },
      correlationId
    );
    expect(hidden.patients.map((p) => p.name)).toEqual(['Alice Smith', 'Bob Jones']);

    mockedDb.getSupabaseAdminClient.mockReturnValue(
      createSequentialSupabase(responses) as never
    );
    const shown = await listPatientsForDoctorFiltered(
      doctorId,
      { includeArchived: true, page: 1, pageSize: 50 },
      correlationId
    );
    expect(shown.patients.map((p) => p.name)).toEqual(
      expect.arrayContaining(['Alice Smith', 'Bob Jones', 'Archived Patel'])
    );
    expect(shown.patients.find((p) => p.name === 'Archived Patel')?.archived_at).toBeTruthy();
  });

  it('lean list sets last and next visit from the appointments pass', async () => {
    const future = new Date();
    future.setUTCDate(future.getUTCDate() + 7);
    const futureIso = future.toISOString();
    const lastIso = isoDaysAgo(14);
    const responses = [
      ...baseListResponses().slice(0, 4),
      {
        data: [
          { patient_id: pidA, appointment_date: futureIso, status: 'scheduled' },
          { patient_id: pidA, appointment_date: lastIso, status: 'completed' },
          { patient_id: pidB, appointment_date: isoDaysAgo(200), status: 'completed' },
        ],
        error: null,
      },
    ];

    mockedDb.getSupabaseAdminClient.mockReturnValue(
      createSequentialSupabase(responses) as never
    );

    const result = await listPatientsForDoctorFiltered(
      doctorId,
      { lean: true, page: 1, pageSize: 50 },
      correlationId
    );

    const alice = result.patients.find((p) => p.id === pidA);
    expect(alice?.last_appointment_date).toBe(lastIso);
    expect(alice?.next_appointment_date).toBe(futureIso);
  });

  it('lean q search queries owned patients instead of the full linked roster', async () => {
    const created = isoDaysAgo(10);
    const lastIso = isoDaysAgo(14);
    const client = createSequentialSupabase([
      {
        data: [
          {
            id: pidA,
            name: 'Jasbir Kaur',
            phone: '+15550001111',
            medical_record_number: 'P-00001',
            guardian_name: 'Kewal Singh',
            created_at: created,
          },
          {
            id: pidB,
            name: 'Manjot Kaur',
            phone: '+15550002222',
            medical_record_number: 'P-00002',
            guardian_name: 'Jasbir Singh',
            created_at: created,
          },
        ],
        error: null,
      },
      {
        data: [{ patient_id: pidA, appointment_date: lastIso, status: 'completed' }],
        error: null,
      },
    ]);
    mockedDb.getSupabaseAdminClient.mockReturnValue(client as never);

    const result = await listPatientsForDoctorFiltered(
      doctorId,
      { q: 'jasbir', lean: true, page: 1, pageSize: 20 },
      correlationId
    );

    expect(result.total).toBe(2);
    expect(result.patients[0]?.name).toBe('Jasbir Kaur');
    expect(result.patients[0]?.last_appointment_date).toBe(lastIso);
    expect(client.from).toHaveBeenCalledTimes(2);
    expect(client.from).toHaveBeenNthCalledWith(1, 'patients');
    expect(client.from).toHaveBeenNthCalledWith(2, 'appointments');
  });
});

describe('a doctor with thousands of patients (made-up rows)', () => {
  const otherDoctorId = '660e8400-e29b-41d4-a716-446655440000';
  const ACTIVE = 6500;
  const ARCHIVED = 4200;
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  function patient(n: number, extra: Record<string, unknown> = {}) {
    return {
      id: uuid(n),
      doctor_id: doctorId,
      name: `Test Patient ${n}`,
      phone: `90000${String(n).padStart(5, '0')}`,
      medical_record_number: `P-${String(n).padStart(5, '0')}`,
      // Imports share a timestamp, so most rows tie on it.
      created_at: '2026-01-01T00:00:00.000Z',
      archived_at: null,
      ...extra,
    };
  }

  const visitedBefore = uuid(90001);
  const wroteIn = uuid(90002);
  const strangers = uuid(90003);

  function bigClinic() {
    const patients = [
      ...Array.from({ length: ACTIVE }, (_, n) => patient(n)),
      ...Array.from({ length: ARCHIVED }, (_, n) =>
        patient(20000 + n, { archived_at: '2026-08-01T00:00:00.000Z' })
      ),
      // Seen by this doctor, but not registered under them.
      patient(90001, { doctor_id: null, name: 'Visited Before' }),
      patient(90002, { doctor_id: null, name: 'Wrote In' }),
      // Another clinic's patient: must never show up.
      patient(90003, { doctor_id: otherDoctorId, name: 'Test Stranger' }),
      patient(90004, { name: '[Merged]', phone: 'merged-x' }),
      patient(90005, { name: 'Not Registered', medical_record_number: null }),
    ];
    const visit = (n: number, patientId: string, days: number, status = 'completed') => ({
      id: uuid(500000 + n),
      doctor_id: doctorId,
      patient_id: patientId,
      appointment_date: isoDaysAgo(days),
      consultation_type: 'in_clinic',
      status,
    });
    const appointments = [
      ...Array.from({ length: 2400 }, (_, n) => visit(n, uuid(n % 1200), 40 + (n % 300))),
      ...Array.from({ length: 300 }, (_, n) => visit(3000 + n, uuid(20000 + n), 400)),
      visit(4000, visitedBefore, 2),
      visit(4001, uuid(7), 1),
      visit(4002, uuid(6400), 3, 'no_show'),
      visit(4003, uuid(6400), 4, 'no_show'),
      // First visits this month: one listed, one archived since.
      visit(4005, uuid(6410), 6),
      visit(4006, uuid(24100), 6),
      // Comes back after the follow-up date. Sorts past the first 1,000 rows.
      visit(4007, uuid(6421), 12, 'confirmed'),
      // Cancelled the follow-up visit, so still overdue.
      visit(4010, uuid(6423), 11, 'cancelled'),
      // Started consults that were never completed: one listed, one archived.
      visit(4008, uuid(6430), 5, 'confirmed'),
      visit(4009, uuid(24101), 5, 'confirmed'),
      { ...visit(4004, strangers, 1), doctor_id: otherDoctorId },
    ];
    const followUp = (n: number, patientId: string, daysAgo: number, value: number) => ({
      id: uuid(900000 + n),
      doctor_id: doctorId,
      patient_id: patientId,
      created_at: isoDaysAgo(daysAgo),
      follow_up_value: value,
      follow_up_unit: 'days',
    });
    const startedConsult = (n: number, patientId: string, appointmentNumber: number) => ({
      id: uuid(950000 + n),
      doctor_id: doctorId,
      patient_id: patientId,
      appointment_id: uuid(500000 + appointmentNumber),
      status: 'live',
      actual_started_at: isoDaysAgo(5),
      doctor_joined_at: isoDaysAgo(5),
      patient_joined_at: isoDaysAgo(5),
      scheduled_start_at: isoDaysAgo(5),
    });
    return createFakePatientDb({
      patients,
      appointments,
      conversations: [{ id: uuid(700001), doctor_id: doctorId, patient_id: wroteIn }],
      patient_allergies: [
        { id: uuid(800001), doctor_id: doctorId, patient_id: uuid(6499), archived_at: null },
      ],
      patient_problem_list_v: [],
      prescriptions: [
        followUp(1, uuid(6420), 20, 7), // due 13 days ago, never came back
        followUp(2, uuid(6421), 20, 7), // came back
        followUp(3, uuid(6422), 20, 60), // not due yet
        followUp(4, uuid(24102), 20, 7), // overdue, but archived
        followUp(6, uuid(6423), 20, 7), // cancelled the visit
        followUp(5, strangers, 20, 7), // not linked to this doctor
      ],
      consultation_sessions: [
        // Booked, never started. Fills the first 1,000 rows.
        ...Array.from({ length: 1100 }, (_, i) => ({
          id: uuid(920000 + i),
          doctor_id: doctorId,
          patient_id: uuid(i),
          appointment_id: uuid(500000 + i),
          status: 'scheduled',
          scheduled_start_at: isoDaysAgo(5),
        })),
        startedConsult(1, uuid(6430), 4008),
        startedConsult(2, uuid(24101), 4009),
      ],
    });
  }

  let db: ReturnType<typeof bigClinic>;

  beforeEach(() => {
    jest.resetAllMocks();
    (mockedAudit.logDataAccess as jest.Mock) = jest
      .fn()
      .mockImplementation(() => Promise.resolve());
    db = bigClinic();
    mockedDb.getSupabaseAdminClient.mockReturnValue(db as never);
  });

  const list = (filters: Parameters<typeof listPatientsForDoctorFiltered>[1]) =>
    listPatientsForDoctorFiltered(doctorId, filters, correlationId);

  it('loads the list in a few round trips, not one per 100 patients', async () => {
    const result = await list({ page: 1, pageSize: 200 });

    expect(result.total).toBe(ACTIVE + 2);
    expect(result.patients).toHaveLength(200);
    expect(result.patients[0].id).toBe(uuid(7));
    expect(result.patients[1].id).toBe(visitedBefore);

    // Was about 230 requests, nearly all one after another.
    expect(db.stats.rounds).toBeLessThanOrEqual(6);
    expect(db.stats.calls).toBeLessThanOrEqual(30);
    // Three table reads start together, each with its own cap of 10.
    expect(db.stats.maxInFlight).toBeLessThanOrEqual(30);
    expect(mockedAudit.logDataAccess).toHaveBeenCalledTimes(1);
  });

  it('returns each patient once, with linked patients and without other clinics', async () => {
    const all = await listPatientsForDoctor(doctorId, correlationId);
    const ids = new Set(all.map((p) => p.id));

    expect(all).toHaveLength(ACTIVE + 2);
    expect(ids.size).toBe(ACTIVE + 2);
    expect(ids.has(visitedBefore)).toBe(true);
    expect(ids.has(wroteIn)).toBe(true);
    expect(ids.has(strangers)).toBe(false);
    expect(all.some((p) => p.name === '[Merged]' || p.name === 'Not Registered')).toBe(false);
    expect(all.some((p) => p.archived_at)).toBe(false);
  });

  it('pages through the whole list without repeats or gaps', async () => {
    const seen = new Set<string>();
    const pages = Math.ceil((ACTIVE + 2) / 200);
    for (let page = 1; page <= pages; page += 1) {
      for (const p of (await list({ page, pageSize: 200 })).patients) seen.add(p.id);
    }
    expect(seen.size).toBe(ACTIVE + 2);
  }, 30_000);

  it('includes archived patients only when asked', async () => {
    const result = await list({ includeArchived: true, page: 1, pageSize: 50 });
    expect(result.total).toBe(ACTIVE + ARCHIVED + 2);
  });

  it('search reads only matching patients and still finds linked ones', async () => {
    const byPhone = await list({ q: '9000006499', page: 1, pageSize: 8 });
    expect(byPhone.patients.map((p) => p.id)).toEqual([uuid(6499)]);
    expect(db.stats.rounds).toBeLessThanOrEqual(6);
    expect(db.stats.rowsRead).toBeLessThan(ACTIVE);

    expect((await list({ q: 'visited before' })).patients.map((p) => p.id)).toEqual([visitedBefore]);
    expect((await list({ q: 'wrote' })).patients.map((p) => p.id)).toEqual([wroteIn]);
    expect((await list({ q: 'stranger' })).total).toBe(0);
  });

  it.each([
    ['St. John', 'st. john'],
    ["Rosy D'Souza", "d'souza"],
    ['Asha (Sector 7), Test', '(sector 7), t'],
    ['100% Test_Name', '0% test_n'],
  ])('search finds %s by %s, punctuation and all', async (name, q) => {
    db = createFakePatientDb({ patients: [patient(1, { name }), patient(2)] });
    mockedDb.getSupabaseAdminClient.mockReturnValue(db as never);
    const result = await list({ q });
    expect(result.patients.map((p) => p.name)).toEqual([name]);
  });

  it('segment filters work when there are too many ids for one request', async () => {
    const ids = async (segment: Parameters<typeof list>[0]['segment']) =>
      (await list({ segment, page: 1, pageSize: 50 })).patients.map((p) => p.id);

    expect(await ids('no-show-prone')).toEqual([uuid(6400)]);
    expect(await ids('has-allergies')).toEqual([uuid(6499)]);
    expect(await ids('new-30d')).toEqual([visitedBefore, uuid(6410)]);
    expect((await ids('at-risk-followup')).sort()).toEqual([uuid(6420), uuid(6423)]);
  });

  it('marks the same patient overdue on the row as in the filter', async () => {
    const { patients } = await list({ segment: 'at-risk-followup' });
    expect(patients.map((p) => p.overdue_followup)).toEqual([true, true]);
    const cameBack = await list({ q: 'Test Patient 6421' });
    expect(cameBack.patients.map((p) => p.overdue_followup)).toEqual([false]);
  });

  it('each tile shows the number of patients its filter lists', async () => {
    __resetKpisCacheForTests();
    const { data } = await computePatientsKpis(doctorId, correlationId);
    const total = async (segment: Parameters<typeof list>[0]['segment']) =>
      (await list({ segment })).total;

    expect(data.followup_overdue).toEqual({ count: 2, delta_7d: 0 });
    expect(data.new_30d).toEqual({ count: 2, delta_7d: 2 });
    expect(data.incomplete_consults).toEqual({ count: 1, delta_7d: 1 });

    expect(await total('at-risk-followup')).toBe(data.followup_overdue.count);
    expect(await total('new-30d')).toBe(data.new_30d.count);
    expect(await total('revisit-30d')).toBe(data.revisits_30d.count);
    expect(await total('incomplete-consult')).toBe(data.incomplete_consults.count);
  });

  it('desk search stays on owned patients and batches its visit dates', async () => {
    const result = await list({ q: 'test patient', lean: true, page: 1, pageSize: 50 });
    expect(result.total).toBe(ACTIVE);
    expect(result.patients.some((p) => p.id === visitedBefore)).toBe(false);
    expect(db.stats.rounds).toBeLessThanOrEqual(4);
  });

  it('a database error fails the request instead of returning part of the list', async () => {
    db.failRead('patients', 4);
    await expect(list({ page: 1, pageSize: 50 })).rejects.toThrow();
    expect(mockedAudit.logDataAccess).not.toHaveBeenCalled();
  });

  it("bulk tag refuses another clinic's patient", async () => {
    await expect(
      bulkTagPatientsForDoctor(doctorId, [strangers], { op: 'add', tags: ['VIP'] }, correlationId)
    ).rejects.toThrow('Access denied');
  });
});
