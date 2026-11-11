import pg from 'pg';
import { createService } from './readiness.js';
import { createTicketRepository } from './ticket-repository.js';
import { readConfig } from './config.js';

async function start() {
  const config = readConfig();
  const pool = new pg.Pool({ connectionString: config.connectionString, connectionTimeoutMillis: 5000, statement_timeout: 2500, query_timeout: 3000 });
  pool.on('error', (err) => console.error('Database pool error', { code: err.code }));
  try { await pool.query('SELECT 1'); } catch (err) {
    await pool.end();
    console.error('Database connection failed. Check DATABASE_URL, credentials and PostgreSQL availability.', { code: err.code });
    process.exitCode = 1;
    return;
  }
  const app = createService({
    tickets: createTicketRepository(pool),
    checkReady: () => pool.query('SELECT id FROM tickets LIMIT 0')
  });
  const server = app.listen(config.port, () => console.log(`SupportDesk API listening on port ${config.port}`));
  server.on('error', async (err) => {
    console.error('HTTP server failed. Check PORT and whether another server is running.', { code: err.code });
    await pool.end();
    process.exitCode = 1;
  });
  let stopping = false;
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(1), 10000).unref();
    server.close(async () => {
      try { await pool.end(); process.exit(0); } catch { process.exit(1); }
    });
  });
}
start().catch(() => {
  console.error('Startup failed. Check DATABASE_URL (PostgreSQL host and database) and PORT (1-65535). Credentials are not logged.');
  process.exitCode = 1;
});
