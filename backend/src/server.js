import pg from 'pg';
import { createService } from './readiness.js';
import { createScopedTicketRepository } from './scoped-ticket-repository.js';
import { createAssignmentRepository } from './assignment-repository.js';
import { createCommentRepository } from './comment-repository.js';
import { createStatusRepository } from './status-repository.js';
import { createDeletionRepository } from './deletion-repository.js';
import { createAuthRepository } from './auth-repository.js';
import { createAuthService } from './auth-service.js';
import { readConfig } from './config.js';

async function start() {
  const config = readConfig();
  const pool = new pg.Pool({ connectionString: config.connectionString, connectionTimeoutMillis: 5000, statement_timeout: 2500, query_timeout: 3000 });
  pool.on('error', (err) => console.error('Database pool error', { code: err.code }));
  const probe = () => pool.query(`SELECT t.creator_id, t.assigned_to_id, t.assigned_by_id, t.assigned_at, t.closed_by_id, t.closed_at,
    r.deleted_by_id, r.deleted_at, u.role, u.password_hash, u.active, s.token_hash, s.expires_at, s.revoked_at,
    c.id, c.ticket_id, c.author_id, c.body, c.created_at
    FROM tickets t LEFT JOIN ticket_records r ON FALSE LEFT JOIN users u ON FALSE
    LEFT JOIN user_sessions s ON FALSE LEFT JOIN ticket_comments c ON FALSE LIMIT 0`);
  try { await probe(); } catch (err) {
    await pool.end();
    console.error('Database unavailable or schema incomplete. Check connection and migrations 001 through 007.', { code: err.code });
    process.exitCode = 1;
    return;
  }
  const app = createService({
    auth: createAuthService(createAuthRepository(pool)),
    ticketsForUser: user => createScopedTicketRepository(pool, user),
    assignmentForUser: user => createAssignmentRepository(pool, user),
    commentsForUser: user => createCommentRepository(pool, user),
    statusForUser: user => createStatusRepository(pool, user),
    deletionForUser: user => createDeletionRepository(pool, user),
    checkReady: probe,
    poolStats: () => ({ total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount }),
    metricsToken: process.env.METRICS_TOKEN?.trim() || undefined,
    version: process.env.RENDER_GIT_COMMIT?.trim() || undefined
  });
  const host = process.env.HOST?.trim() || '127.0.0.1';
  const server = app.listen(config.port, host, () => console.log(`SupportDesk API listening on ${host}:${config.port}`));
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
  console.error('Startup failed. Check DATABASE_URL and PORT. Credentials are not logged.');
  process.exitCode = 1;
});
