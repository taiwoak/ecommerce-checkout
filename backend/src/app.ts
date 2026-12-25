import express from 'express';
import cookieParser from 'cookie-parser';
import { mountDocs } from './docs/swagger.js';
import { AppError } from './errors/AppError.js';
import { errorHandler } from './middleware/error-handler.js';
import { router } from './routes/index.js';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }), cookieParser());
app.use(
  '/api/v1',
  (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.on('finish', () => {
      if (process.env.NODE_ENV !== 'test')
        console.info(req.method, req.originalUrl.split('?')[0], res.statusCode);
    });
    next();
  },
  router,
);
mountDocs(app);
app.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Route not found.')));
app.use(errorHandler);
