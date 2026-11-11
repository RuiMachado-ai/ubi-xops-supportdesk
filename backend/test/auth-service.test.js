import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createAuthService, AuthBusyError } from '../src/auth-service.js';

const user = { id: 7, email: 'demo@example.test', displayName: 'Demo', passwordHash: 'test-only-hash', role: 'collaborator', active: true };
function fixture(overrides = {}, verify = async password => password === 'correct password') {
  const sessions = new Map();
  let lookedUp;
  const repository = {
    findUserByEmail: async email => { lookedUp = email; return user; },
    createSession: async ({ tokenHash, userId }) => { assert.equal(userId, user.id); sessions.set(tokenHash, user); return { expiresAt: '2030-01-01T00:00:00.000Z' }; },
    findSession: async hash => sessions.get(hash) ?? null,
    revokeSession: async hash => { sessions.delete(hash); },
    ...overrides
  };
  return { service: createAuthService(repository, { verify }), sessions, email: () => lookedUp };
}

test('login normalizes email, stores only token hash and exposes no password hash', async () => {
  const f = fixture();
  const login = await f.service.login({ email: ' Demo@Example.Test ', password: 'correct password' });
  assert.equal(f.email(), 'demo@example.test');
  assert.match(login.token, /^[a-f0-9]{64}$/);
  assert.deepEqual(login.user, { id: 7, email: user.email, displayName: 'Demo', role: 'collaborator' });
  assert.equal(f.sessions.has(login.token), false);
  assert.equal(f.sessions.has(createHash('sha256').update(login.token).digest('hex')), true);
  assert.deepEqual(await f.service.authenticate(login.token), login.user);
});

test('wrong passwords, missing users and inactive users do not create sessions', async () => {
  let checks = 0;
  for (const account of [user, null, { ...user, active: false }]) {
    const f = fixture({ findUserByEmail: async () => account }, async (_password, hash) => { checks++; assert.equal(typeof hash, 'string'); return account !== user; });
    assert.equal(await f.service.login({ email: user.email, password: 'wrong password' }), null);
    assert.equal(f.sessions.size, 0);
  }
  assert.equal(checks, 3);
});

test('logout revokes a session and is idempotent', async () => {
  const { service } = fixture();
  const login = await service.login({ email: user.email, password: 'correct password' });
  await service.logout(login.token);
  assert.equal(await service.authenticate(login.token), null);
  await service.logout(login.token);
});

test('invalid credentials and malformed tokens never reach storage', async () => {
  const fail = async () => { throw new Error('Storage must not be called'); };
  const { service } = fixture({ findUserByEmail: fail, findSession: fail, revokeSession: fail });
  for (const input of [undefined, {}, { email: 'invalid', password: 'abc' }, { email: user.email, password: '' }, { email: user.email, password: 'x'.repeat(1025) }]) assert.equal(await service.login(input), null);
  for (const token of [undefined, null, '', 'invalid', 'a'.repeat(63), 'g'.repeat(64)]) {
    assert.equal(await service.authenticate(token), null);
    await service.logout(token);
  }
});

test('unknown or expired sessions are rejected and deactivation races fail closed', async () => {
  const f = fixture({ findSession: async () => null, createSession: async () => null });
  assert.equal(await f.service.authenticate('a'.repeat(64)), null);
  assert.equal(await f.service.login({ email: user.email, password: 'correct password' }), null);
});

test('concurrent expensive login checks are bounded and capacity is released', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const { service } = fixture({}, async () => { await gate; return false; });
  const credentials = { email: user.email, password: 'correct password' };
  const first = service.login(credentials);
  const second = service.login(credentials);
  await assert.rejects(service.login(credentials), AuthBusyError);
  release();
  assert.deepEqual(await Promise.all([first, second]), [null, null]);
  assert.equal(await service.login(credentials), null);
});
