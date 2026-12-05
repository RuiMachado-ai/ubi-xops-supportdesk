import test from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../src/config.js';
const DATABASE_URL = 'postgresql://demo:example@localhost:5432/supportdesk_demo';
test('configuration accepts PostgreSQL URL and defaults to port 3000', () => {
  assert.deepEqual(readConfig({ DATABASE_URL }), { connectionString: DATABASE_URL, port: 3000 });
});
test('configuration accepts an explicit port', () => {
  assert.equal(readConfig({ DATABASE_URL, PORT: '4000' }).port, 4000);
});
test('configuration rejects missing or invalid database URLs', () => {
  for (const value of [undefined, '', ' ', 'invalid', 'https://localhost/db', 'postgresql://localhost']) {
    assert.throws(() => readConfig({ DATABASE_URL: value }), /DATABASE_URL/);
  }
});
test('configuration rejects invalid ports', () => {
  for (const PORT of ['', '0', '65536', '-1', '3.5', 'abc', '3000x']) {
    assert.throws(() => readConfig({ DATABASE_URL, PORT }), /PORT/);
  }
});
test('validation errors do not disclose credentials', () => {
  const secret = 'not-a-real-secret';
  assert.throws(() => readConfig({ DATABASE_URL: `https://demo:${secret}@localhost/db` }), error => !error.message.includes(secret));
});
