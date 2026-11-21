/**
 * Editor session marker. Run before authenticateToken.
 * Does not grant a desk capability.
 */

import type { NextFunction, Request, RequestHandler, Response } from 'express';

export const allowEditorSession: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  req.editorAllowed = true;
  next();
};
