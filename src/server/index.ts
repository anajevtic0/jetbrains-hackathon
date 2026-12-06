import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';

const development = process.argv.includes('--development');
const host = process.env['HOST'] ?? '127.0.0.1';
const port = development ? 3000 : Number(process.env['PORT'] ?? 3000);
const browserDir = fileURLToPath(new URL('../../dist/air-slingshot/browser/', import.meta.url));
const indexFile = join(browserDir, 'index.html');

if (!development && !existsSync(indexFile)) {
  throw new Error('Angular build is missing. Run npm run build first.');
}

const dbPath = process.env['DB_PATH'] ?? fileURLToPath(new URL('../../.local/scores.sqlite', import.meta.url));
if (dbPath !== ':memory:') {
  mkdirSync(dirname(dbPath), { recursive: true });
}
const database = new DatabaseSync(dbPath);
const app = createApp({ database, development, browserDir });

const server = app.listen(port, host, (error) => {
  if (error) {
    database.close();
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  console.log(`Express listening at http://${host}:${port}`);
});

function shutdown() {
  server.close(() => database.close());
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
