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
      'INVALID_REQUEST',
      'Check the request path and required headers.',
      error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
    );
  else if (error.type === 'entity.parse.failed')
    failure = new AppError(400, 'INVALID_JSON', 'Expected valid JSON.');
  else if (error instanceof URIError)
    failure = new AppError(400, 'INVALID_URI', 'Invalid URL encoding.');
  else if (error.type === 'entity.too.large')
    failure = new AppError(413, 'BODY_TOO_LARGE', 'The maximum request size is 16 KB.');
  else if (error.type === 'encoding.unsupported' || error.type === 'charset.unsupported')
    failure = new AppError(415, 'UNSUPPORTED_ENCODING', 'Unsupported request encoding.');
  else if (error.code === 'P2002')
    failure = new AppError(
      409,
      'DUPLICATE_RECORD',
      'A record with this unique identifier already exists.',
    );
  else if (
    ['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2037'].includes(error.code ?? error.errorCode)
  )
    failure = new AppError(
      503,
      'DATABASE_UNAVAILABLE',
      'Database temporarily unavailable. Please retry.',
    );
  else {
    failure = new AppError(500, 'INTERNAL_ERROR', 'Unable to complete the request. Please retry.');
  }
  const { status, code, message, details } = failure;
  if (status === 503) res.set('Retry-After', '5');
  res.locals.code = code;
  res.status(status).json({ error: { code, message, details } });
};
