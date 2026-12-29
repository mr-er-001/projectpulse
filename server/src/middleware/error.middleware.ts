import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import multer from 'multer';
import ApiError from '../utils/apiError';
import env from '../config/env';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: unknown;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    details = error.flatten();
  } else if (error instanceof multer.MulterError) {
    statusCode = 400;
    message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'File is too large'
        : `Upload failed: ${error.message}`;
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      statusCode = 409;
      message = 'A record with these details already exists';
      details = error.meta;
    } else if (error.code === 'P2025') {
      statusCode = 404;
      message = 'Record not found';
    } else if (error.code === 'P2003') {
      statusCode = 400;
      message = 'Related record does not exist';
    }
  } else if (error instanceof Error) {
    message = error.message;
  }

  if (statusCode >= 500) {
    console.error('[server:error]', error);
  }

  res.status(statusCode).json({
    error: message,
    ...(details ? { details } : {}),
    ...(!env.isProduction && error instanceof Error ? { stack: error.stack } : {}),
  });
}
