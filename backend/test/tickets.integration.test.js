import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createApp } from '../src/app.js';
import { createTicketRepository } from '../src/ticket-repository.js';
const connectionString = process.env.TEST_DATABASE_URL;
test('PostgreSQL ticket API', { skip: !connectionString }, async () => {
  const pool = new pg.Pool({ connectionString });
  const client = await pool.connect();
  let server;
  try {
    await client.query(await readFile(new URL('../sql/001_create_tickets.sql', import.meta.url), 'utf8'));
    await client.query('BEGIN');
    server = createApp({ tickets: createTicketRepository(client) }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (body) => fetch(base + '/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const input = { title: 'Printer offline', category: 'hardware', description: 'Cannot print', affectedService: 'Printer', priority: 'medium' };
    const response = await post(input);
    assert.equal(response.status, 201);
    const ticket = await response.json();
    assert.equal(ticket.status, 'open');
    const saved = await client.query('SELECT title FROM tickets WHERE id=$1', [ticket.id]);
    assert.equal(saved.rows[0].title, input.title);
    const detail = await fetch(`${base}/tickets/${ticket.id}`);
    assert.equal(detail.status, 200);
    assert.deepEqual(await detail.json(), ticket);
    const list = await fetch(base + '/tickets');
    assert.equal(list.status, 200);
    assert.ok((await list.json()).some((t) => t.id === ticket.id));
    for (const bad of [{}, { ...input, title: ' ' }, { ...input, priority: 'urgent' }, { ...input, category: 'other' }]) {
      const r = await post(bad); assert.equal(r.status, 400); await r.json();
    }
    for (const path of ['/tickets/abc', '/tickets/0', '/tickets?limit=101']) {
      const r = await fetch(base + path); assert.equal(r.status, 400); await r.json();
    }
    const missing = await fetch(base + '/tickets/2147483647');
    assert.equal(missing.status, 404); await missing.json();
  } finally {
    if (server) await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
    try { await client.query('ROLLBACK'); } finally { client.release(); await pool.end(); }
  }
});
