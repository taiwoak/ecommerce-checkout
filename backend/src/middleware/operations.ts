import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../errors/AppError.js';

function matches(token: string, expected?: string) {
  if (!expected) return false;
  const provided = Buffer.from(token);
  const secret = Buffer.from(expected);
  return provided.length === secret.length && timingSafeEqual(provided, secret);
}

export function authorize(scope: 'metrics' | 'orders'): RequestHandler {
  return (req, res, next) => {
    const token = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') ?? '')?.[1] ?? '';
    if (matches(token, env.OPERATIONS_TOKEN)) return next();
    if (matches(token, env.METRICS_TOKEN)) {
      if (scope === 'metrics') return next();
      throw new AppError(403, 'FORBIDDEN', 'This token is read-only.');
    }
    res.set('WWW-Authenticate', 'Bearer realm="checkout"');
    throw new AppError(401, 'UNAUTHORIZED', 'A valid bearer token is required.');
  };
}
