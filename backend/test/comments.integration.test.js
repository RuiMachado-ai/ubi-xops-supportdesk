import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import pg from 'pg';
import { createAuthRepository } from '../src/auth-repository.js';
import { createCommentRepository } from '../src/comment-repository.js';
import { createService } from '../src/readiness.js';

const connectionString = process.env.TEST_DATABASE_URL;
test('PostgreSQL HTTP comments preserve authorship pagination and ticket privacy', { skip: !connectionString }, async () => {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const schema = 'comments_test_' + randomUUID().replaceAll('-', '');
  let client, server;
  let created = false;
  try {
    client = await pool.connect();
    await client.query(`CREATE SCHEMA "${schema}"`); created = true;
    await client.query(`SET search_path TO "${schema}"`);
    for (const file of ['001_create_tickets.sql', '002_auth_foundation.sql', '003_ticket_creator.sql', '004_ticket_assignment.sql', '005_ticket_comments.sql']) await client.query(await readFile(new URL('../sql/' + file, import.meta.url), 'utf8'));
    const accounts = createAuthRepository(client);
    const users = [];
    const passwordHash = `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}`;
    for (const [email, role] of [['owner@example.test', 'collaborator'], ['other@example.test', 'collaborator'], ['tech@example.test', 'technician']]) users.push(await accounts.createUser({ email, role, displayName: 'Demo', passwordHash }));
    const ticket = (await client.query(`INSERT INTO tickets(title,category,description,affected_service,priority,creator_id) VALUES ('Demo','network','Example','Network','medium',$1) RETURNING id`, [users[0].id])).rows[0];
    const tokens = ['a', 'b', 'c'].map(value => value.repeat(64));
    server = createService({ auth: { authenticate: async token => users[tokens.indexOf(token)] ?? null }, commentsForUser: actor => createCommentRepository(client, actor) }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/tickets/${ticket.id}/comments`;
    const headers = index => ({ Authorization: `Bearer ${tokens[index]}`, 'Content-Type': 'application/json' });
    const post = (index, body, url = base) => fetch(url, { method: 'POST', headers: headers(index), body: JSON.stringify(body) });
    let r = await fetch(base); assert.equal(r.status, 401); await r.text();
    r = await fetch(base, { headers: headers(0) }); assert.equal(r.status, 200); assert.deepEqual(await r.json(), []);
    const made = [];
    for (const index of [0, 2]) {
      r = await post(index, { body: '  Example comment  ' }); assert.equal(r.status, 201);
      const comment = await r.json();
      assert.equal(comment.authorId, users[index].id); assert.equal(comment.ticketId, ticket.id); assert.equal(comment.body, 'Example comment'); assert.ok(comment.createdAt); made.push(comment);
    }
    r = await fetch(base + '?limit=1&offset=1', { headers: headers(0) }); assert.equal(r.status, 200); assert.deepEqual(await r.json(), [made[1]]);
    r = await fetch(base, { headers: headers(1) }); assert.equal(r.status, 404); await r.text();
    r = await post(1, { body: 'Not authorized' }); assert.equal(r.status, 404); await r.text();
    for (const body of [{}, { body: ' ' }, { body: 'x'.repeat(5001) }, { body: 'Demo', authorId: users[2].id }]) {
      r = await post(0, body); assert.equal(r.status, 400); await r.text();
    }
    for (const query of ['limit=0', 'limit=101', 'offset=-1', 'limit=1&limit=2']) {
      r = await fetch(base + '?' + query, { headers: headers(0) }); assert.equal(r.status, 400); await r.text();
    }
    r = await post(2, { body: 'Missing' }, base.replace(String(ticket.id) + '/comments', '2147483647/comments')); assert.equal(r.status, 404); await r.text();
    const count = await client.query('SELECT count(*)::integer AS count FROM ticket_comments');
    assert.equal(count.rows[0].count, 2);
  } finally {
    try { if (server) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); }
    finally {
      try { if (client) { await client.query('ROLLBACK'); if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`); } }
      finally { if (client) client.release(); await pool.end(); }
    }
  }
});
