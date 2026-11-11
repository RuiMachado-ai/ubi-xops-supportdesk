import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const options = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const prefix = 'scrypt-v1';

function validInput(password) {
  return typeof password === 'string' && password.length > 0 && Buffer.byteLength(password, 'utf8') <= 1024;
}

export async function hashPassword(password) {
  if (!validInput(password) || [...password].length < 12) {
    throw new TypeError('Password must contain at least 12 characters and at most 1024 UTF-8 bytes');
  }
  const salt = randomBytes(16);
  const key = await derive(password, salt, 64, options);
  return `${prefix}$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password, encoded) {
  if (!validInput(password) || typeof encoded !== 'string') return false;
  const parts = encoded.split('$');
  if (parts.length !== 3 || parts[0] !== prefix || !/^[a-f0-9]{32}$/.test(parts[1]) || !/^[a-f0-9]{128}$/.test(parts[2])) return false;
  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  const actual = await derive(password, salt, expected.length, options);
  return timingSafeEqual(expected, actual);
}
