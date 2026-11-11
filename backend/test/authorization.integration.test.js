import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import pg from 'pg';
import { hashPassword } from '../src/passwords.js';
import { createAuthRepository } from '../src/auth-repository.js';
import { createAuthService } from '../src/auth-service.js';
import { createScopedTicketRepository } from '../src/scoped-ticket-repository.js';
import { createService } from '../src/readiness.js';

const connectionString = process.env.TEST_DATABASE_URL;
test('PostgreSQL HTTP login creator isolation technician access and logout', { skip: !connectionString }, async () => {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const schema = 'authorization_test_' + randomUUID().replaceAll('-', '');
  let client, server;
  let created = false;
  try {
    client = await pool.connect();
    await client.query(`CREATE SCHEMA "${schema}"`); created = true;
    await client.query(`SET search_path TO "${schema}"`);
    for (const file of ['001_create_tickets.sql', '002_auth_foundation.sql', '003_ticket_creator.sql']) await client.query(await readFile(new URL('../sql/' + file, import.meta.url), 'utf8'));
    const accounts = createAuthRepository(client);
    const password = 'Integration example password 123';
    const passwordHash = await hashPassword(password);
    const users = [];
    for (const [email, role] of [['a@example.test', 'collaborator'], ['b@example.test', 'collaborator'], ['tech@example.test', 'technician']]) users.push(await accounts.createUser({ email, displayName: 'Demo', passwordHash, role }));
    await client.query(`INSERT INTO tickets(title,category,description,affected_service,priority) VALUES ('Legacy','network','Existing request','Network','medium')`);
    server = createService({ auth: createAuthService(accounts), ticketsForUser: actor => createScopedTicketRepository(client, actor), checkReady: () => client.query('SELECT 1') }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const tokens = [];
    for (const account of users) {
      const r = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: account.email, password }) });
      assert.equal(r.status, 200); tokens.push((await r.json()).token);
    }
    const headers = index => ({ Authorization: `Bearer ${tokens[index]}`, 'Content-Type': 'application/json' });
    const input = { title: 'Owned', category: 'network', description: 'Demo', affectedService: 'Network', priority: 'medium', creatorId: users[1].id };
    const made = await fetch(base + '/tickets', { method: 'POST', headers: headers(0), body: JSON.stringify(input) });
    assert.equal(made.status, 201);
    const ticket = await made.json(); assert.equal(ticket.creatorId, users[0].id);
    for (const [index, status] of [[0, 200], [1, 404], [2, 200]]) {
      const r = await fetch(`${base}/tickets/${ticket.id}`, { headers: headers(index) });
      assert.equal(r.status, status); await r.text();
    }
    for (const [index, count] of [[0, 1], [1, 0], [2, 2]]) {
      const r = await fetch(base + '/tickets', { headers: headers(index) });
      assert.equal(r.status, 200); assert.equal((await r.json()).length, count);
    }
    const out = await fetch(base + '/auth/logout', { method: 'POST', headers: headers(0) });
    assert.equal(out.status, 204);
    const denied = await fetch(base + '/tickets', { headers: headers(0) });
    assert.equal(denied.status, 401); await denied.text();
  } finally {
    try {
      if (server) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
    } finally {
      try {
        if (client) { await client.query('ROLLBACK'); if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`); }
      } finally { if (client) client.release(); await pool.end(); }
    }
  }
});
