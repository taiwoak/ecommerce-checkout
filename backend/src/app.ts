import express from 'express';
import cookieParser from 'cookie-parser';
import { mountDocs } from './docs/swagger.js';
import { AppError } from './errors/AppError.js';
import { errorHandler } from './middleware/error-handler.js';
import { router } from './routes/index.js';
import { monitor } from './middleware/monitoring.js';

export const app = express();
app.disable('x-powered-by');
app.use('/api/v1', monitor, express.json({ limit: '16kb', strict: false }), cookieParser(), router);
mountDocs(app);
app.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Route not found.')));
app.use(errorHandler);
