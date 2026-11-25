/**
 * Skip compression when the client asked for an event stream.
 * The filter runs before the handler sets Content-Type, so Accept is the signal.
 * A compressed stream holds the first kilobyte, and the words arrive late.
 */

import compression from 'compression';
import type { Request, Response } from 'express';

export function acceptsEventStream(header: string | string[] | undefined): boolean {
  const value = Array.isArray(header) ? header.join(',') : header;
  return typeof value === 'string' && value.includes('text/event-stream');
}

export function compressionFilter(req: Request, res: Response): boolean {
  if (acceptsEventStream(req.headers.accept)) return false;
  return compression.filter(req, res);
}
