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
test('readiness succeeds after storage probe and does not cache', async t => {
  let calls = 0;
  const base = await open(t, { checkReady: async () => { calls++; } });
  const r = await fetch(base + '/ready');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await r.json(), { status: 'ready', service: 'supportdesk-api' });
  assert.equal(calls, 1);
});
test('readiness failure hides details while liveness stays available', async t => {
  const base = await open(t, { checkReady: async () => { throw new Error('private credentials'); } });
  const r = await fetch(base + '/ready');
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { status: 'not_ready', service: 'supportdesk-api' });
  const health = await fetch(base + '/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, 'ok');
});
test('readiness returns unavailable when probe does not settle', async t => {
  const base = await open(t, { checkReady: () => new Promise(() => {}), timeoutMs: 20 });
  const r = await fetch(base + '/ready');
  assert.equal(r.status, 503);
  await r.text();
});
test('readiness reports the running version when configured', async t => {
  const base = await open(t, { checkReady: async () => {}, version: 'abc123' });
  const r = await fetch(base + '/ready');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { status: 'ready', service: 'supportdesk-api', version: 'abc123' });
});
test('not_ready response never exposes the version', async t => {
  const base = await open(t, { checkReady: async () => { throw new Error('down'); }, version: 'abc123' });
  const r = await fetch(base + '/ready');
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { status: 'not_ready', service: 'supportdesk-api' });
});
