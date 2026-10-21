import pg from 'pg';
import { createApp } from './app.js';
import { createTicketRepository } from './ticket-repository.js';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
pool.on('error', (err) => console.error('Database pool error', { code: err.code }));
await pool.query('SELECT 1');
const port = Number(process.env.PORT || 3000);
const server = createApp({ tickets: createTicketRepository(pool) }).listen(port, () => console.log(`SupportDesk API listening on port ${port}`));
let stopping = false;
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {
  if (stopping) return;
  stopping = true;
  setTimeout(() => process.exit(1), 10000).unref();
  server.close(async () => {
    try { await pool.end(); process.exit(0); } catch { process.exit(1); }
  });
});
