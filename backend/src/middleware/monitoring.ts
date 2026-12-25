import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from '@prometheus-io/client';

export const registry = new Registry();
collectDefaultMetrics({ register: registry });
const requests = new Counter({
  name: 'checkout_http_requests_total',
  help: 'HTTP responses by method, route template and status.',
  labelNames: ['method', 'route', 'status'],
  registers: [registry],
});
const duration = new Histogram({
  name: 'checkout_http_duration_seconds',
  help: 'Time to complete a request in seconds.',
  labelNames: ['method', 'route'],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10],
  registers: [registry],
});
export const databaseReady = new Gauge({
  name: 'checkout_database_ready',
  help: 'One if the most recent database readiness check passed.',
  registers: [registry],
});
export const orderEvents = new Counter({
  name: 'checkout_order_events_total',
  help: 'Committed order changes and successful replay or recovery responses.',
  labelNames: ['event'],
  registers: [registry],
});

export const monitor: RequestHandler = (req, res, next) => {
  const requestId = randomUUID();
  res.set({ 'X-Request-Id': requestId, 'Cache-Control': 'no-store' });
  const started = performance.now();
  res.once('finish', () => {
    // Use route templates only. Identifiers, addresses, credentials and request bodies
    // must never become labels or appear in access logs.
    const route = req.route?.path ? (res.locals.prefix ?? '') + req.route.path : 'unmatched';
    const method = ['GET', 'POST', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(req.method)
      ? req.method
      : 'OTHER';
    const status = res.statusCode;
    const elapsed = performance.now() - started;
    requests.inc({ method, route, status: String(status) });
    duration.observe({ method, route }, elapsed / 1000);
    if (process.env.NODE_ENV !== 'test')
      console.info(
        JSON.stringify({
          time: new Date().toISOString(),
          level: status >= 500 ? 'error' : 'info',
          requestId,
          method,
          route,
          status,
          durationMs: Math.round(elapsed),
          code: res.locals.code,
        }),
      );
  });
  next();
};

export const prefix =
  (name: string): RequestHandler =>
  (_req, res, next) => {
    res.locals.prefix = name;
    next();
  };
