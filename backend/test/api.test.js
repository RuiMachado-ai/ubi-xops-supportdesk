import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

async function run(t, tickets, fn) {
  const server = createApp({ tickets }).listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  await once(server, 'listening');
  await fn(`http://127.0.0.1:${server.address().port}`);
}
const input = { title: 'Demo', description: 'Example', affectedService: 'Network', category: 'network', priority: 'medium' };
const repository = { create: async data => ({ id: 1, ...data, status: 'open' }), list: async () => [], findById: async () => null };

test('creation trims text and returns location and open status', async t => {
  await run(t, repository, async base => {
    const r = await fetch(base + '/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...input, title: ' Demo ' }) });
    assert.equal(r.status, 201);
    assert.equal(r.headers.get('location'), '/tickets/1');
    const body = await r.json();
    assert.equal(body.title, 'Demo');
    assert.equal(body.status, 'open');
  });
});
test('invalid fields never reach storage', async t => {
  let calls = 0;
  await run(t, { ...repository, create: async () => { calls++; } }, async base => {
    const invalid = [{}, null, [], { ...input, title: ' ' }, { ...input, title: 'x'.repeat(161) }, { ...input, description: 'x'.repeat(5001) }, { ...input, affectedService: 42 }, { ...input, category: 'other' }, { ...input, priority: 'urgent' }];
    for (const body of invalid) {
      const r = await fetch(base + '/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      assert.equal(r.status, 400);
      await r.text();
    }
    assert.equal(calls, 0);
  });
});
test('pagination validates parameters and forwards valid values', async t => {
  let args;
  await run(t, { ...repository, list: async value => { args = value; return []; } }, async base => {
    const good = await fetch(base + '/tickets?limit=10&offset=2');
    assert.equal(good.status, 200);
    assert.deepEqual(await good.json(), []);
    assert.deepEqual(args, { limit: 10, offset: 2 });
    for (const query of ['limit=0', 'limit=101', 'limit=abc', 'offset=-1', 'offset=9007199254740992', 'limit=1&limit=2']) {
      const r = await fetch(base + '/tickets?' + query);
      assert.equal(r.status, 400);
      await r.text();
    }
  });
});
test('detail distinguishes invalid identifiers from missing records', async t => {
  await run(t, repository, async base => {
    for (const id of ['abc', '0', '-1', '1.5', '2147483648']) {
      const r = await fetch(base + '/tickets/' + id);
      assert.equal(r.status, 400);
      await r.text();
    }
    const r = await fetch(base + '/tickets/1');
    assert.equal(r.status, 404);
    assert.deepEqual(await r.json(), { error: 'Ticket not found' });
  });
});
test('storage failure does not expose internal details', async t => {
  await run(t, { ...repository, list: async () => { throw new Error('private database details'); } }, async base => {
    const r = await fetch(base + '/tickets');
    assert.equal(r.status, 500);
    assert.deepEqual(await r.json(), { error: 'Internal server error' });
  });
});
test('liveness works without storage while tickets return unavailable', async t => {
  await run(t, undefined, async base => {
    const health = await fetch(base + '/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, 'ok');
    const r = await fetch(base + '/tickets');
    assert.equal(r.status, 503);
    await r.text();
  });
});
test('malformed and oversized JSON are rejected', async t => {
  await run(t, repository, async base => {
    for (const [body, status] of [['{', 400], [JSON.stringify({ description: 'x'.repeat(40000) }), 413]]) {
      const r = await fetch(base + '/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      assert.equal(r.status, status);
      await r.text();
    }
  });
});
