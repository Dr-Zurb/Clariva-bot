/** What the global clean-up does to typed text, and the places it leaves alone. */

import { describe, expect, it, jest } from '@jest/globals';
import type { Request, Response } from 'express';

// The real one needs a browser page that jest cannot load.
jest.mock('isomorphic-dompurify', () => ({
  __esModule: true,
  default: { sanitize: (text: string) => text.replace(/<.*/, '') },
}));

import { sanitizeInput } from '../../../src/middleware/sanitize-input';

const TYPED = 'if Na<k & BP < 90 then stop';

function clean(path: string): unknown {
  const req = { path, body: { lines: [{ text: TYPED }] } } as unknown as Request;
  const next = jest.fn();
  sanitizeInput(req, {} as Response, next);
  expect(next).toHaveBeenCalledTimes(1);
  return req.body.lines[0].text;
}

describe('sanitizeInput', () => {
  it('keeps My notes exactly as typed', () => {
    expect(clean('/api/v1/doctors/me/own-notes/pages/p1')).toBe(TYPED);
  });

  it('keeps help requests and their answers exactly as typed', () => {
    expect(clean('/api/v1/support/requests')).toBe(TYPED);
    expect(clean('/api/v1/admin/support/requests/r1/messages')).toBe(TYPED);
  });

  it('still cleans every other path', () => {
    expect(clean('/api/v1/doctors/me/settings')).not.toBe(TYPED);
    expect(clean('/api/v1/doctors/me/own-notes-other')).not.toBe(TYPED);
    expect(clean('/api/v1/support-other')).not.toBe(TYPED);
    expect(clean('/api/v1/admin/doctors')).not.toBe(TYPED);
  });
});
