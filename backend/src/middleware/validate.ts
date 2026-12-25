import { z } from 'zod';
import { AppError } from '../errors/AppError.js';

// Missing request parts belong to the HTTP contract. A complete JSON
// document whose values fail validation is a semantic error.
export function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  const missing = parsed.error.issues.some(({ path, code }) => {
    if (code !== 'invalid_type') return false;
    let value = body;
    for (const key of path) {
      if (value === null || typeof value !== 'object') return false;
      if (!Object.hasOwn(value, key)) return true;
      value = Reflect.get(value, key);
    }
    return value === undefined;
  });
  const details = parsed.error.issues.map(({ path, message }) => ({
    field: path.join('.'),
    message,
  }));
  if (body === undefined || missing)
    throw new AppError(400, 'INCOMPLETE_REQUEST', 'A required body or field is missing.', details);
  throw new AppError(422, 'INVALID_INPUT', 'Please check the submitted values.', details);
}
