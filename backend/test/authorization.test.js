import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createService } from '../src/readiness.js';

async function open(t, options) {
  const server = createService(options).listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}
const token = 'a'.repeat(64);
const user = { id: 7, role: 'collaborator' };

test('service rejects every ticket route without a valid session', async t => {
  let calls = 0;
  const base = await open(t, { auth: { authenticate: async () => null }, ticketsForUser: () => { calls++; throw new Error('Must not reach storage'); } });
  for (const [path, method] of [['/tickets', 'GET'], ['/tickets/1', 'GET'], ['/tickets', 'POST']]) {
    const r = await fetch(base + path, { method });
    assert.equal(r.status, 401); await r.text();
  }
  assert.equal(calls, 0);
});

test('service fails closed if authentication is not configured', async t => {
  const base = await open(t, {});
  const r = await fetch(base + '/tickets');
  assert.equal(r.status, 503); await r.text();
  const health = await fetch(base + '/health');
  assert.equal(health.status, 200); await health.text();
});

test('service uses authenticated identity instead of client supplied creator', async t => {
  let owner;
  let data;
  const base = await open(t, {
    auth: { authenticate: async value => value === token ? user : null },
    ticketsForUser: actor => { owner = actor; return { create: async input => { data = input; return { id: 1, ...input, creatorId: actor.id, status: 'open' }; } }; }
  });
  const r = await fetch(base + '/tickets', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Demo', description: 'Example', affectedService: 'Network', category: 'network', priority: 'medium', creatorId: 999, role: 'technician' }) });
  assert.equal(r.status, 201);
  assert.equal((await r.json()).creatorId, 7);
  assert.deepEqual(owner, user);
  assert.equal(Object.hasOwn(data, 'creatorId'), false);
  assert.equal(Object.hasOwn(data, 'role'), false);
});

test('service hides authentication database errors without granting access', async t => {
  const base = await open(t, { auth: { authenticate: async () => { throw new Error('private credentials'); } } });
  const r = await fetch(base + '/tickets', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(r.status, 500);
  assert.deepEqual(await r.json(), { error: 'Internal server error' });
});
