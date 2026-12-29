import csrf from 'csurf';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import env from '../config/env';

const csrfProtection: RequestHandler = csrf({
  cookie: {
    key: '_csrf',
    httpOnly: true,
    sameSite: env.isProduction ? 'strict' : 'lax',
    secure: env.isProduction,
  },
}) as unknown as RequestHandler;

export function issueCsrfToken(req: Request, res: Response) {
  res.json({ csrfToken: req.csrfToken() });
}

export function csrfErrorHandler(
  err: { code?: string; message?: string },
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (err.code === 'EBADCSRFTOKEN') {
    res.status(403).json({
      error: 'Invalid or missing CSRF token. Refresh the page and try again.',
      code: 'CSRF_INVALID',
    });
    return;
  }
  next(err);
}

export default csrfProtection;
