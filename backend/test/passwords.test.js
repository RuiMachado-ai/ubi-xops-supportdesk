import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../src/passwords.js';

const password = 'Example-only password 123';

test('password hashing uses independent salts and verifies the original', async () => {
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.match(first, /^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.notEqual(first, second);
  assert.equal(first.includes(password), false);
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword('Different password 456', first), false);
});

test('password hashing does not trim or silently truncate passwords', async () => {
  const original = '  Example password 123  ';
  const encoded = await hashPassword(original);
  assert.equal(await verifyPassword(original, encoded), true);
  assert.equal(await verifyPassword(original.trim(), encoded), false);
  assert.equal(await verifyPassword(original + 'extra', encoded), false);
});

test('password hashing rejects invalid or oversized input', async () => {
  for (const value of [undefined, null, 123, '', 'short', 'x'.repeat(1025), 'é'.repeat(513)]) {
    await assert.rejects(hashPassword(value), TypeError);
  }
});

test('verification rejects malformed hashes and invalid passwords', async () => {
  const malformed = [undefined, null, '', 'other$abc$def', 'scrypt-v1$00$00', `scrypt-v1$${'z'.repeat(32)}$${'0'.repeat(128)}`, `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}$extra`];
  for (const encoded of malformed) assert.equal(await verifyPassword(password, encoded), false);
  for (const value of [undefined, null, 123, '', 'x'.repeat(1025)]) assert.equal(await verifyPassword(value, ''), false);
});
