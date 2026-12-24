/**
 * The line a doctor's post ends with. Made-up doctors only.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

jest.mock('../../../src/config/logger', () => ({
  logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn() },
}));
jest.mock('../../../src/config/database', () => ({ getSupabaseAdminClient: jest.fn() }));

import * as database from '../../../src/config/database';
import {
  getRegistrationLine,
  withRegistrationLine,
} from '../../../src/services/social-registration-line-service';

const mockedDb = database as jest.Mocked<typeof database>;
const doctorId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

const verified = {
  status: 'verified',
  full_name: 'Asha Verma',
  registration_number: '00000',
  council_state: 'Punjab Medical Council',
};

function serve(verification: unknown, qualifications: string | null, error: unknown = null): jest.Mock {
  const eq = jest.fn();
  const from = jest.fn((table: unknown) => {
    const chain = {
      select: jest.fn(),
      eq,
      maybeSingle: jest.fn(async () =>
        table === 'doctor_verification'
          ? { data: verification, error }
          : { data: { qualifications }, error: null }
      ),
    };
    chain.select.mockReturnValue(chain);
    eq.mockReturnValue(chain);
    return chain;
  });
  mockedDb.getSupabaseAdminClient.mockReturnValue({ from } as never);
  return eq;
}

describe('the registration line', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('has the name, the qualification, the council, and the number', async () => {
    const eq = serve(verified, 'MD Dermatology');
    await expect(getRegistrationLine(doctorId, 'c')).resolves.toEqual({
      line: 'Dr Asha Verma, MD Dermatology\nRegistered with Punjab Medical Council, Reg. No. 00000',
      status: 'ready',
    });
    expect(eq.mock.calls).toEqual([
      ['doctor_id', doctorId],
      ['doctor_id', doctorId],
    ]);
  });

  it.each([
    ['Dr. Asha Verma', 'Dr Asha Verma'],
    ['dr asha verma', 'Dr asha verma'],
    ['Drishti Rao', 'Dr Drishti Rao'],
  ])('writes %s as %s', async (full_name, shown) => {
    serve({ ...verified, full_name }, 'MBBS');
    expect((await getRegistrationLine(doctorId, 'c')).line).toContain(`${shown}, MBBS\n`);
  });

  it('does not make up a council when only a state was typed', async () => {
    serve({ ...verified, council_state: 'Punjab' }, 'MBBS');
    expect((await getRegistrationLine(doctorId, 'c')).line).toBe(
      'Dr Asha Verma, MBBS\nRegistered medical practitioner, Reg. No. 00000 (Punjab)'
    );
  });

  it('keeps the line and says so when the qualification is missing', async () => {
    serve(verified, '  ');
    await expect(getRegistrationLine(doctorId, 'c')).resolves.toEqual({
      line: 'Dr Asha Verma\nRegistered with Punjab Medical Council, Reg. No. 00000',
      status: 'no_qualification',
    });
  });

  it.each([
    [null, 'not_verified'],
    [{ ...verified, status: 'pending_review' }, 'in_review'],
    [{ ...verified, status: 'rejected' }, 'not_verified'],
    [{ ...verified, status: 'changes_requested' }, 'not_verified'],
    [{ ...verified, registration_number: ' ' }, 'not_verified'],
  ])('has no line before the registration is verified', async (row, status) => {
    serve(row, 'MBBS');
    await expect(getRegistrationLine(doctorId, 'c')).resolves.toEqual({ line: null, status });
  });

  it('fails when the record cannot be read, so a post can wait', async () => {
    serve(null, null, { code: '57014', message: 'timeout' });
    await expect(getRegistrationLine(doctorId, 'c')).rejects.toThrow();
  });
});

describe('the caption with the line', () => {
  const line = 'Dr Asha Verma, MBBS\nRegistered with Punjab Medical Council, Reg. No. 00000';

  it('goes at the end, after a gap', () => {
    expect(withRegistrationLine('Drink water', line)).toBe(`Drink water\n\n${line}`);
  });

  it('stands alone when there is no caption', () => {
    expect(withRegistrationLine(undefined, line)).toBe(line);
  });

  it('is not added twice', () => {
    const pasted = `Drink water\n\n${line}\n#skin`;
    expect(withRegistrationLine(pasted, line)).toBe(pasted);
  });

  it('never cuts the doctor’s words to make room', () => {
    const fits = 'a'.repeat(2200 - line.length - 2);
    expect(withRegistrationLine(fits, line)).toHaveLength(2200);
    expect(withRegistrationLine(`${fits}a`, line)).toBe(`${fits}a`);
  });

  it('changes nothing without a line', () => {
    expect(withRegistrationLine('Drink water', null)).toBe('Drink water');
    expect(withRegistrationLine(undefined, null)).toBeUndefined();
  });
});
