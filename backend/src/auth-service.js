import { createHash, randomBytes } from 'node:crypto';
import { verifyPassword } from './passwords.js';

const dummyHash = `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}`;
const publicUser = ({ id, email, displayName, role }) => ({ id, email, displayName, role });
const digest = token => createHash('sha256').update(token).digest('hex');
const validToken = token => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);

export class AuthBusyError extends Error {
  constructor() { super('Authentication temporarily busy'); this.name = 'AuthBusyError'; }
}

export function createAuthService(repository, { verify = verifyPassword } = {}) {
  let pending = 0;
  return {
    async login({ email, password } = {}) {
      if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password, 'utf8') > 1024) return null;
      if (pending >= 2) throw new AuthBusyError();
      pending++;
      try {
        const user = await repository.findUserByEmail(email.trim().toLowerCase());
        const matches = await verify(password, user?.passwordHash ?? dummyHash);
        if (!user || !matches || !user.active || !['collaborator', 'technician'].includes(user.role)) return null;
        const token = randomBytes(32).toString('hex');
        const session = await repository.createSession({ tokenHash: digest(token), userId: user.id });
        if (!session) return null;
        return { token, expiresAt: session.expiresAt, user: publicUser(user) };
      } finally { pending--; }
    },
    async authenticate(token) {
      if (!validToken(token)) return null;
      const user = await repository.findSession(digest(token));
      if (!user || !['collaborator', 'technician'].includes(user.role)) return null;
      return publicUser(user);
    },
    async logout(token) {
      if (validToken(token)) await repository.revokeSession(digest(token));
    }
  };
}
