import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './openapi.js';
export function mountDocs(app: Express) {
  app.get('/api/openapi.json', (_req, res) => {
    res.json(openapi);
  });
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openapi, { swaggerOptions: { withCredentials: true } }),
  );
}
