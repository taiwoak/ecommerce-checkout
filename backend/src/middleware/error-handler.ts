import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  let failure: AppError;
  if (error instanceof AppError) failure = error;
  else if (error instanceof ZodError)
    failure = new AppError(
      400,
      'INVALID_INPUT',
      'Please check the submitted values.',
      error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
    );
  else if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large')
    failure = new AppError(400, 'INVALID_JSON', 'Expected a valid JSON request of up to 16 KB.');
  else {
    console.error('Unhandled request error', error.name, error.code);
    failure = new AppError(500, 'INTERNAL_ERROR', 'Unable to complete the request. Please retry.');
  }
  const { status, code, message, details } = failure;
  res.status(status).json({ error: { code, message, details } });
};
