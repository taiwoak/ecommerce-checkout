import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const path = 'backend/.env.ops';
const scrape = 'monitoring/.env.token';
if (!existsSync(path)) {
  const key = () => randomBytes(32).toString('hex');
  writeFileSync(path, 'OPERATIONS_TOKEN=' + key() + '\nMETRICS_TOKEN=' + key() + '\n', {
    flag: 'wx',
    mode: 0o600,
  });
}
const token = readFileSync(path, 'utf8').match(/^METRICS_TOKEN=([a-f0-9]{64})$/m)?.[1];
if (!token) throw Error('Expected a 64-character hexadecimal METRICS_TOKEN in ' + path);
if (!existsSync(scrape)) writeFileSync(scrape, token, { flag: 'wx', mode: 0o644 });
if (readFileSync(scrape, 'utf8').trim() !== token)
  throw Error('The Prometheus scrape token differs from METRICS_TOKEN.');
console.info(
  'Local keys ready. Use OPERATIONS_TOKEN from backend/.env.ops for operator requests. Restart the API to load keys.',
);
