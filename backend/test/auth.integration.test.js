import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { hashPassword } from '../src/passwords.js';
import { createAuthRepository } from '../src/auth-repository.js';
import { createAuthService } from '../src/auth-service.js';

const connectionString = process.env.TEST_DATABASE_URL;
test('PostgreSQL auth migration login expiry revocation and inactive accounts', { skip: !connectionString }, async () => {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  let client;
  let created = false;
  const schema = 'auth_test_' + randomUUID().replaceAll('-', '');
  try {
    client = await pool.connect();
    await client.query(`CREATE SCHEMA "${schema}"`); created = true;
    await client.query(`SET search_path TO "${schema}"`);
    await client.query(await readFile(new URL('../sql/002_auth_foundation.sql', import.meta.url), 'utf8'));
    const repository = createAuthRepository(client);
    const service = createAuthService(repository);
    const password = 'Integration example password 123';
    const passwordHash = await hashPassword(password);
    const account = await repository.createUser({ email: 'demo@example.test', displayName: 'Demo', passwordHash, role: 'collaborator' });
    assert.equal(await service.login({ email: account.email, password: 'Wrong password 123' }), null);
    const login = await service.login({ email: account.email, password });
    assert.equal((await service.authenticate(login.token)).id, account.id);
    const hash = createHash('sha256').update(login.token).digest('hex');
    const stored = await client.query('SELECT token_hash FROM user_sessions');
    assert.equal(stored.rows[0].token_hash, hash);
    assert.notEqual(stored.rows[0].token_hash, login.token);
    await service.logout(login.token);
    assert.equal(await service.authenticate(login.token), null);
    const expired = await service.login({ email: account.email, password });
    await client.query(`UPDATE user_sessions SET created_at = CURRENT_TIMESTAMP - INTERVAL '2 hours', expires_at = CURRENT_TIMESTAMP - INTERVAL '1 hour' WHERE token_hash = $1`, [createHash('sha256').update(expired.token).digest('hex')]);
    assert.equal(await service.authenticate(expired.token), null);
    const active = await service.login({ email: account.email, password });
    await client.query('UPDATE users SET active = FALSE WHERE id = $1', [account.id]);
    assert.equal(await service.authenticate(active.token), null);
    assert.equal(await service.login({ email: account.email, password }), null);
  } finally {
    try {
      if (client) {
        await client.query('ROLLBACK');
        if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
      }
    } finally { if (client) client.release(); await pool.end(); }
  }
});
