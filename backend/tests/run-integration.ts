import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
const require = createRequire(import.meta.url);
const url = process.env.TEST_DATABASE_URL;
if (!url || new URL(url).pathname !== '/checkout_test' || url === process.env.DATABASE_URL) {
  throw new Error('Set TEST_DATABASE_URL to a dedicated checkout_test database.');
}
const env = {
  ...process.env,
  DATABASE_URL: url,
  NODE_ENV: 'test',
  OPERATIONS_TOKEN: randomBytes(32).toString('hex'),
  METRICS_TOKEN: randomBytes(32).toString('hex'),
};
for (const args of [
  [
    require.resolve('prisma/package.json').replace(/package\.json$/, 'build/index.js'),
    'migrate',
    'deploy',
  ],
  [
    require.resolve('vitest/package.json').replace(/package\.json$/, 'vitest.mjs'),
    'run',
    'tests/integration',
    '--no-file-parallelism',
  ],
]) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
