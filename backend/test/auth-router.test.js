import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { createAuthRouter } from '../src/auth-router.js';
import { AuthBusyError } from '../src/auth-service.js';

async function serve(t, auth) {
  const app = express();
  app.use('/auth', createAuthRouter(auth));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}/auth`;
}
const credentials = { email: 'demo@example.test', password: 'Example password 123' };
const token = 'a'.repeat(64);
const user = { id: 1, email: credentials.email, displayName: 'Demo', role: 'collaborator' };
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('HTTP login me and logout round trip does not cache credentials', async t => {
  let active = false;
  const base = await serve(t, {
    login: async () => { active = true; return { token, user, expiresAt: '2030-01-01T00:00:00Z' }; },
    authenticate: async value => active && value === token ? user : null,
    logout: async value => { if (value === token) active = false; }
  });
  const login = await post(base + '/login', credentials);
  assert.equal(login.status, 200);
  assert.equal(login.headers.get('cache-control'), 'no-store');
  assert.equal((await login.json()).token, token);
  const headers = { Authorization: `Bearer ${token}` };
  const me = await fetch(base + '/me', { headers });
  assert.equal(me.status, 200);
  assert.deepEqual(await me.json(), { user });
  assert.equal((await fetch(base + '/logout', { method: 'POST', headers })).status, 204);
  const after = await fetch(base + '/me', { headers });
  assert.equal(after.status, 401); await after.text();
  assert.equal((await fetch(base + '/logout', { method: 'POST', headers })).status, 204);
});

test('HTTP rejects invalid credentials and malformed input', async t => {
  const base = await serve(t, { login: async () => null, authenticate: async () => null });
  const invalid = await post(base + '/login', credentials);
  assert.equal(invalid.status, 401);
  assert.deepEqual(await invalid.json(), { error: 'Invalid credentials' });
  for (const body of [null, {}, []]) {
    const response = await post(base + '/login', body);
    assert.equal(response.status, 400); await response.text();
  }
  const me = await fetch(base + '/me?token=' + token);
  assert.equal(me.status, 401); await me.text();
});

test('HTTP bounds repeated login attempts', async t => {
  let calls = 0;
  const base = await serve(t, { login: async () => { calls++; return null; } });
  for (let i = 0; i < 5; i++) {
    const response = await post(base + '/login', credentials);
    assert.equal(response.status, 401); await response.text();
  }
  const blocked = await post(base + '/login', credentials);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '900');
  await blocked.text(); assert.equal(calls, 5);
});

test('HTTP handles busy storage errors and invalid JSON without leaking details', async t => {
  for (const [error, status] of [[new AuthBusyError(), 503], [new Error('secret database details'), 500]]) {
    const base = await serve(t, { login: async () => { throw error; } });
    const response = await post(base + '/login', credentials);
    assert.equal(response.status, status);
    assert.equal((await response.text()).includes('secret'), false);
  }
  const base = await serve(t, {});
  for (const [body, status] of [['{', 400], [JSON.stringify({ password: 'x'.repeat(5000) }), 413]]) {
    const response = await fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    assert.equal(response.status, status); await response.text();
  }
});
