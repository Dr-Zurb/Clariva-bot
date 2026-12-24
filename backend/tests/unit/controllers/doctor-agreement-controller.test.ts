import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextFunction, Request, Response } from 'express';

jest.mock('../../../src/services/doctor-agreement-service', () => ({
  getDoctorAgreementStatus: jest.fn(),
  agreeToLegalDocuments: jest.fn(),
  chooseAgreementLater: jest.fn(),
}));

import {
  agreeHandler,
  agreeLaterHandler,
  getAgreementsHandler,
} from '../../../src/controllers/doctor-agreement-controller';
import { LEGAL_DOCUMENTS } from '../../../src/constants/legal-documents';
import * as service from '../../../src/services/doctor-agreement-service';
import { ForbiddenError, UnauthorizedError, ValidationError } from '../../../src/utils/errors';

const mocked = service as jest.Mocked<typeof service>;
const handlers = [getAgreementsHandler, agreeHandler, agreeLaterHandler];

async function run(
  handler: (req: Request, res: Response, next: NextFunction) => unknown,
  user: unknown,
  body: unknown = {}
) {
  let error: unknown;
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), set: jest.fn() };
  await handler(
    { user, body, correlationId: 'c' } as unknown as Request,
    res as unknown as Response,
    (err?: unknown) => {
      error = err;
    }
  );
  await Promise.resolve();
  return { error, res };
}

const doctor = { id: 'doctor-from-token', app_metadata: {} };
const documents = LEGAL_DOCUMENTS.map((row) => ({ ...row }));

describe('doctor agreement controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('refuses a person who is not signed in', async () => {
    for (const handler of handlers) {
      expect((await run(handler, undefined)).error).toBeInstanceOf(UnauthorizedError);
    }
  });

  it('refuses staff: they cannot agree for the clinic', async () => {
    for (const role of ['receptionist', 'editor']) {
      for (const handler of handlers) {
        const { error } = await run(
          handler,
          { id: 'staff', app_metadata: { role } },
          { documents }
        );
        expect(error).toBeInstanceOf(ForbiddenError);
      }
    }
    expect(mocked.agreeToLegalDocuments).not.toHaveBeenCalled();
  });

  it('takes the doctor from the token', async () => {
    const { error, res } = await run(agreeHandler, doctor, { documents });
    expect(error).toBeUndefined();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(mocked.agreeToLegalDocuments).toHaveBeenCalledWith('doctor-from-token', documents, 'c');
  });

  it('refuses a bad body', async () => {
    const bad = [
      undefined,
      {},
      { documents: [] },
      { documents: [{ document: 'other', version: '2026-12-23' }] },
      { documents: [{ document: 'terms', version: 'latest' }] },
      { documents, doctorId: 'someone-else' },
    ];
    for (const body of bad) {
      const { error } = await run(agreeHandler, doctor, body ?? null);
      expect(error).toBeInstanceOf(ValidationError);
    }
    expect(mocked.agreeToLegalDocuments).not.toHaveBeenCalled();
  });
});
