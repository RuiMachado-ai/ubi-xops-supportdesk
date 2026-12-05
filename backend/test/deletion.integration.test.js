import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import pg from 'pg';
import { createAuthRepository } from '../src/auth-repository.js';
import { createScopedTicketRepository } from '../src/scoped-ticket-repository.js';
import { createAssignmentRepository } from '../src/assignment-repository.js';
import { createCommentRepository } from '../src/comment-repository.js';
import { createStatusRepository } from '../src/status-repository.js';
import { createDeletionRepository } from '../src/deletion-repository.js';
import { createService } from '../src/readiness.js';

const connectionString = process.env.TEST_DATABASE_URL;
test('PostgreSQL HTTP soft deletion preserves records and hides every normal ticket route', { skip: !connectionString }, async () => {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const schema = 'deletion_test_' + randomUUID().replaceAll('-', '');
  let client, server;
  let created = false;
  try {
    client = await pool.connect();
    await client.query(`CREATE SCHEMA "${schema}"`); created = true;
    await client.query(`SET search_path TO "${schema}"`);
    for (const file of ['001_create_tickets.sql', '002_auth_foundation.sql', '003_ticket_creator.sql', '004_ticket_assignment.sql', '005_ticket_comments.sql', '006_ticket_closure.sql']) await client.query(await readFile(new URL('../sql/' + file, import.meta.url), 'utf8'));
    const accounts = createAuthRepository(client);
    const users = [];
    const passwordHash = `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}`;
    for (const [email, role] of [['owner@example.test', 'collaborator'], ['other@example.test', 'collaborator'], ['tech@example.test', 'technician']]) users.push(await accounts.createUser({ email, role, displayName: 'Demo', passwordHash }));
    const legacy = (await client.query(`INSERT INTO tickets(title,category,description,affected_service,priority,creator_id) VALUES ('Existing','network','Example','Network','medium',$1) RETURNING id`, [users[0].id])).rows[0];
    await client.query('INSERT INTO ticket_comments(ticket_id,author_id,body) VALUES ($1,$2,$3)', [legacy.id, users[0].id, 'Preserve this comment']);
    await client.query(await readFile(new URL('../sql/007_ticket_soft_delete.sql', import.meta.url), 'utf8'));
    assert.equal((await client.query('SELECT count(*)::integer AS n FROM tickets')).rows[0].n, 1);
    const tokens = ['a', 'b', 'c'].map(value => value.repeat(64));
    server = createService({
      auth: { authenticate: async token => users[tokens.indexOf(token)] ?? null },
      ticketsForUser: actor => createScopedTicketRepository(client, actor),
      assignmentForUser: actor => createAssignmentRepository(client, actor),
      commentsForUser: actor => createCommentRepository(client, actor),
      statusForUser: actor => createStatusRepository(client, actor),
      deletionForUser: actor => createDeletionRepository(client, actor)
    }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const headers = index => ({ Authorization: `Bearer ${tokens[index]}`, 'Content-Type': 'application/json' });
    const remove = (index, id) => fetch(`${base}/tickets/${id}`, { method: 'DELETE', headers: headers(index) });
    let r = await fetch(`${base}/tickets/${legacy.id}`, { method: 'DELETE' }); assert.equal(r.status, 401); await r.text();
    r = await remove(1, legacy.id); assert.equal(r.status, 404); await r.text();
    r = await remove(0, legacy.id); assert.equal(r.status, 204);
    const saved = (await client.query('SELECT deleted_by_id, deleted_at FROM ticket_records WHERE id = $1', [legacy.id])).rows[0];
    assert.equal(saved.deleted_by_id, users[0].id); assert.ok(saved.deleted_at);
    assert.equal((await client.query('SELECT count(*)::integer AS n FROM ticket_comments')).rows[0].n, 1);
    for (const index of [0, 2]) {
      for (const suffix of ['', '/assignment', '/comments', '/status']) {
        r = await fetch(`${base}/tickets/${legacy.id}${suffix}`, { headers: headers(index) }); assert.equal(r.status, 404); await r.text();
      }
      r = await fetch(base + '/tickets', { headers: headers(index) }); assert.equal(r.status, 200); assert.deepEqual(await r.json(), []);
    }
    for (const [suffix, method, body] of [['/comments', 'POST', { body: 'Hidden' }], ['/assignment', 'PATCH', { assignedToId: users[2].id }], ['/status', 'PATCH', { status: 'in_progress' }]]) {
      r = await fetch(`${base}/tickets/${legacy.id}${suffix}`, { method, headers: headers(2), body: JSON.stringify(body) }); assert.equal(r.status, 404); await r.text();
    }
    r = await remove(2, legacy.id); assert.equal(r.status, 404); await r.text();
    assert.deepEqual((await client.query('SELECT deleted_by_id, deleted_at FROM ticket_records WHERE id = $1', [legacy.id])).rows[0], saved);
    r = await fetch(base + '/tickets', { method: 'POST', headers: headers(0), body: JSON.stringify({ title: 'New', category: 'network', description: 'Example', affectedService: 'Network', priority: 'medium' }) });
    assert.equal(r.status, 201);
    const ticket = await r.json(); assert.equal(ticket.creatorId, users[0].id); assert.equal(ticket.status, 'open');
    r = await fetch(`${base}/tickets/${ticket.id}/assignment`, { method: 'PATCH', headers: headers(2), body: JSON.stringify({ assignedToId: users[2].id }) }); assert.equal(r.status, 200); await r.text();
    r = await remove(0, ticket.id); assert.equal(r.status, 409); await r.text();
    for (const status of ['in_progress', 'closed']) {
      r = await fetch(`${base}/tickets/${ticket.id}/status`, { method: 'PATCH', headers: headers(2), body: JSON.stringify({ status }) }); assert.equal(r.status, 200); await r.text();
    }
    r = await remove(0, ticket.id); assert.equal(r.status, 409); await r.text();
    r = await remove(2, ticket.id); assert.equal(r.status, 204);
    assert.equal((await client.query('SELECT deleted_by_id FROM ticket_records WHERE id = $1', [ticket.id])).rows[0].deleted_by_id, users[2].id);
    assert.equal((await client.query('SELECT count(*)::integer AS n FROM ticket_records')).rows[0].n, 2);
    assert.equal((await client.query('SELECT count(*)::integer AS n FROM tickets')).rows[0].n, 0);
  } finally {
    try { if (server) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); }
    finally {
      try { if (client) { await client.query('ROLLBACK'); if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`); } }
      finally { if (client) client.release(); await pool.end(); }
    }
  }
});
