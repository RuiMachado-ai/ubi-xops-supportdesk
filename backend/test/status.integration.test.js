import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import pg from 'pg';
import { createAuthRepository } from '../src/auth-repository.js';
import { createStatusRepository } from '../src/status-repository.js';
import { createService } from '../src/readiness.js';

const connectionString = process.env.TEST_DATABASE_URL;
test('PostgreSQL HTTP status enforces sequence permissions and immutable closure', { skip: !connectionString }, async () => {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const schema = 'status_test_' + randomUUID().replaceAll('-', '');
  let client, server;
  let created = false;
  try {
    client = await pool.connect();
    await client.query(`CREATE SCHEMA "${schema}"`); created = true;
    await client.query(`SET search_path TO "${schema}"`);
    for (const file of ['001_create_tickets.sql', '002_auth_foundation.sql', '003_ticket_creator.sql', '004_ticket_assignment.sql', '005_ticket_comments.sql']) await client.query(await readFile(new URL('../sql/' + file, import.meta.url), 'utf8'));
    await client.query(`INSERT INTO tickets(title,category,description,affected_service,priority,status) VALUES ('Legacy','network','Example','Network','medium','closed')`);
    await client.query(await readFile(new URL('../sql/006_ticket_closure.sql', import.meta.url), 'utf8'));
    const accounts = createAuthRepository(client);
    const users = [];
    const passwordHash = `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}`;
    for (const [email, role] of [['owner@example.test', 'collaborator'], ['other@example.test', 'collaborator'], ['tech@example.test', 'technician']]) users.push(await accounts.createUser({ email, role, displayName: 'Demo', passwordHash }));
    const ticket = (await client.query(`INSERT INTO tickets(title,category,description,affected_service,priority,creator_id) VALUES ('Demo','network','Example','Network','medium',$1) RETURNING id`, [users[0].id])).rows[0];
    const tokens = ['a', 'b', 'c'].map(value => value.repeat(64));
    server = createService({ auth: { authenticate: async token => users[tokens.indexOf(token)] ?? null }, statusForUser: actor => createStatusRepository(client, actor) }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/tickets/${ticket.id}/status`;
    const headers = index => ({ Authorization: `Bearer ${tokens[index]}`, 'Content-Type': 'application/json' });
    const patch = (index, body, url = base) => fetch(url, { method: 'PATCH', headers: headers(index), body: JSON.stringify(body) });
    let r = await fetch(base); assert.equal(r.status, 401); await r.text();
    r = await patch(0, { status: 'in_progress' }); assert.equal(r.status, 403); await r.text();
    r = await patch(2, { status: 'closed' }); assert.equal(r.status, 409); await r.text();
    for (const body of [{}, { status: 'open' }, { status: 'unknown' }, { status: 'closed', closedById: 1 }]) {
      r = await patch(2, body); assert.equal(r.status, 400); await r.text();
    }
    r = await patch(2, { status: 'in_progress' }); assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ticketId: ticket.id, status: 'in_progress', closedById: null, closedAt: null });
    r = await patch(2, { status: 'in_progress' }); assert.equal(r.status, 409); await r.text();
    const closings = await Promise.all([patch(2, { status: 'closed' }), patch(2, { status: 'closed' })]);
    assert.deepEqual(closings.map(response => response.status).sort(), [200, 409]);
    const closed = await closings.find(response => response.status === 200).json();
    await closings.find(response => response.status === 409).text();
    assert.equal(closed.closedById, users[2].id); assert.ok(closed.closedAt);
    r = await fetch(base, { headers: headers(0) }); assert.equal(r.status, 200); assert.deepEqual(await r.json(), closed);
    r = await fetch(base, { headers: headers(1) }); assert.equal(r.status, 404); await r.text();
    r = await patch(2, { status: 'in_progress' }); assert.equal(r.status, 409); await r.text();
    r = await patch(2, { status: 'in_progress' }, base.replace(String(ticket.id) + '/status', '2147483647/status')); assert.equal(r.status, 404); await r.text();
    r = await fetch(base, { headers: headers(2) }); assert.deepEqual(await r.json(), closed);
  } finally {
    try { if (server) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); }
    finally {
      try { if (client) { await client.query('ROLLBACK'); if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`); } }
      finally { if (client) client.release(); await pool.end(); }
    }
  }
});
