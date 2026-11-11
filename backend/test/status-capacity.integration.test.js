import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createAuthRepository } from '../src/auth-repository.js';
import { createStatusRepository } from '../src/status-repository.js';

const connectionString = process.env.TEST_DATABASE_URL;
test('PostgreSQL upgrades legacy status capacity without losing tickets comments or deletion filtering', { skip: !connectionString }, async () => {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const schema = 'status_capacity_test_' + randomUUID().replaceAll('-', '');
  let client;
  let created = false;
  try {
    client = await pool.connect();
    await client.query(`CREATE SCHEMA "${schema}"`); created = true;
    await client.query(`SET search_path TO "${schema}"`);
    const initial = await readFile(new URL('../sql/001_create_tickets.sql', import.meta.url), 'utf8');
    assert.ok(initial.includes('status VARCHAR(20)'));
    await client.query(initial.replace('status VARCHAR(20)', 'status VARCHAR(10)'));
    for (const file of ['002_auth_foundation.sql', '003_ticket_creator.sql', '004_ticket_assignment.sql', '005_ticket_comments.sql', '006_ticket_closure.sql']) await client.query(await readFile(new URL('../sql/' + file, import.meta.url), 'utf8'));
    const passwordHash = `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}`;
    const technician = await createAuthRepository(client).createUser({ email: 'tech@example.test', displayName: 'Demo', role: 'technician', passwordHash });
    const ticket = (await client.query(`INSERT INTO tickets(title,category,description,affected_service,priority) VALUES ('Preserve','network','Example','Network','medium') RETURNING id`)).rows[0];
    await client.query('INSERT INTO ticket_comments(ticket_id,author_id,body) VALUES ($1,$2,$3)', [ticket.id, technician.id, 'Preserve comment']);
    await client.query(await readFile(new URL('../sql/007_ticket_soft_delete.sql', import.meta.url), 'utf8'));
    const before = await client.query(`SELECT character_maximum_length FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'ticket_records' AND column_name = 'status'`, [schema]);
    assert.equal(before.rows[0].character_maximum_length, 10);
    await client.query(await readFile(new URL('../sql/008_status_capacity.sql', import.meta.url), 'utf8'));
    const after = await client.query(`SELECT character_maximum_length FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'ticket_records' AND column_name = 'status'`, [schema]);
    assert.equal(after.rows[0].character_maximum_length, 20);
    const repository = createStatusRepository(client, technician);
    const progress = await repository.transition(ticket.id, 'in_progress');
    assert.equal(progress.kind, 'ok'); assert.equal(progress.ticket.status, 'in_progress');
    const closed = await repository.transition(ticket.id, 'closed');
    assert.equal(closed.kind, 'ok'); assert.equal(closed.ticket.closedById, technician.id);
    assert.equal((await client.query('SELECT count(*)::integer AS n FROM ticket_comments WHERE ticket_id = $1', [ticket.id])).rows[0].n, 1);
    await client.query('UPDATE ticket_records SET deleted_at = CURRENT_TIMESTAMP, deleted_by_id = $2 WHERE id = $1', [ticket.id, technician.id]);
    assert.equal(await repository.find(ticket.id), null);
    assert.equal((await client.query('SELECT count(*)::integer AS n FROM ticket_records WHERE id = $1', [ticket.id])).rows[0].n, 1);
  } finally {
    try { if (client) { await client.query('ROLLBACK'); if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`); } }
    finally { if (client) client.release(); await pool.end(); }
  }
});
