import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createService } from '../src/readiness.js';
import { createApp } from '../src/app.js';
async function open(t, app) {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}
test('every response carries X-Content-Type-Options nosniff', async t => {
  const base = await open(t, createService({ checkReady: async () => {} }));
  for (const path of ['/health', '/ready', '/missing', '/tickets', '/auth/me']) {
    const r = await fetch(base + path);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff', path);
    await r.text();
  }
});
test('nosniff is also sent when readiness fails', async t => {
  const base = await open(t, createService({ checkReady: async () => { throw new Error('down'); } }));
  const r = await fetch(base + '/ready');
  assert.equal(r.status, 503);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  await r.text();
});
test('ticket text rejects control characters but keeps line breaks', async t => {
  const created = [];
  const tickets = { create: async data => { created.push(data); return { id: 1, ...data }; } };
  const base = await open(t, createApp({ tickets }));
  const post = body => fetch(base + '/tickets', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const ok = { title: 'Rede', description: 'Linha 1\nLinha 2', affectedService: 'Rede', category: 'network', priority: 'medium' };
  let r = await post(ok);
  assert.equal(r.status, 201);
  await r.text();
  for (const field of ['title', 'description', 'affectedService']) {
    r = await post({ ...ok, [field]: 'a\u0000b' });
    assert.equal(r.status, 400, field);
    await r.text();
  }
  assert.equal(created.length, 1);
});
