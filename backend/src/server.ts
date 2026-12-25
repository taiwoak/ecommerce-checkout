import { env } from './config/env.js';
import { prisma } from './database/prisma.js';
import { app } from './app.js';
const server = app.listen(env.PORT, () => console.info('Checkout listening on port ' + env.PORT));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => void prisma.$disconnect()));
}
