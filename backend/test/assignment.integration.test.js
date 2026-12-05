import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import pg from 'pg';
import { createAuthRepository } from '../src/auth-repository.js';
import { createAssignmentRepository } from '../src/assignment-repository.js';
import { createService } from '../src/readiness.js';

const connectionString = process.env.TEST_DATABASE_URL;
test('PostgreSQL HTTP assignment enforces technician role target and owner visibility', { skip: !connectionString }, async () => {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const schema = 'assignment_test_' + randomUUID().replaceAll('-', '');
  let client, server;
  let created = false;
  try {
    client = await pool.connect();
    await client.query(`CREATE SCHEMA "${schema}"`); created = true;
    await client.query(`SET search_path TO "${schema}"`);
    for (const file of ['001_create_tickets.sql', '002_auth_foundation.sql', '003_ticket_creator.sql', '004_ticket_assignment.sql']) await client.query(await readFile(new URL('../sql/' + file, import.meta.url), 'utf8'));
    const repository = createAuthRepository(client);
    const passwordHash = `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}`;
    const users = [];
    for (const [email, role] of [['owner@example.test', 'collaborator'], ['other@example.test', 'collaborator'], ['tech@example.test', 'technician'], ['inactive@example.test', 'technician']]) users.push(await repository.createUser({ email, role, displayName: 'Demo', passwordHash }));
    await client.query('UPDATE users SET active = FALSE WHERE id = $1', [users[3].id]);
    const ticket = (await client.query(`INSERT INTO tickets(title,category,description,affected_service,priority,creator_id) VALUES ('Demo','network','Example','Network','medium',$1) RETURNING id`, [users[0].id])).rows[0];
    const tokens = ['a', 'b', 'c'].map(value => value.repeat(64));
    server = createService({ auth: { authenticate: async token => users[tokens.indexOf(token)] ?? null }, assignmentForUser: actor => createAssignmentRepository(client, actor) }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/tickets/${ticket.id}/assignment`;
    const headers = i => ({ Authorization: `Bearer ${tokens[i]}`, 'Content-Type': 'application/json' });
    const patch = (i, body, url = base) => fetch(url, { method: 'PATCH', headers: headers(i), body: JSON.stringify(body) });
    let r = await fetch(base); assert.equal(r.status, 401); await r.text();
    r = await patch(0, { assignedToId: users[2].id }); assert.equal(r.status, 403); await r.text();
    for (const target of [users[0].id, users[3].id, 2147483647]) {
      r = await patch(2, { assignedToId: target }); assert.equal(r.status, 422); await r.text();
    }
    for (const body of [{}, { assignedToId: '3' }, { assignedToId: -1 }, { assignedToId: users[2].id, assignedById: 1 }]) {
      r = await patch(2, body); assert.equal(r.status, 400); await r.text();
    }
    r = await patch(2, { assignedToId: users[2].id }); assert.equal(r.status, 200);
    const assigned = await r.json();
    assert.equal(assigned.assignedToId, users[2].id); assert.equal(assigned.assignedById, users[2].id); assert.ok(assigned.assignedAt);
    for (const [index, status] of [[0, 200], [1, 404], [2, 200]]) {
      r = await fetch(base, { headers: headers(index) }); assert.equal(r.status, status); await r.text();
    }
    r = await patch(2, { assignedToId: users[2].id }, base.replace(String(ticket.id) + '/assignment', '2147483647/assignment'));
    assert.equal(r.status, 404); await r.text();
    await client.query(`UPDATE tickets SET status = 'closed' WHERE id = $1`, [ticket.id]);
    r = await patch(2, { assignedToId: users[2].id }); assert.equal(r.status, 409); await r.text();
  } finally {
    try { if (server) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); }
    finally {
      try { if (client) { await client.query('ROLLBACK'); if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`); } }
      finally { if (client) client.release(); await pool.end(); }
    }
  }
});
