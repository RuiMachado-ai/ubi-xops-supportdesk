import express from 'express';
import { createHash } from 'node:crypto';
import { AuthBusyError } from './auth-service.js';

function bearer(req) {
  const match = /^Bearer ([a-f0-9]{64})$/i.exec(req.get('authorization') ?? '');
  return match?.[1];
}

export function requireAuthentication(auth) {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const token = bearer(req);
    const user = token ? await auth.authenticate(token) : null;
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    res.locals.user = user;
    res.locals.sessionToken = token;
    next();
  };
}

export function createAuthRouter(auth) {
  const router = express.Router();
  const buckets = new Map();
  const windowMs = 15 * 60 * 1000;
  function take(key) {
    const now = Date.now();
    for (const [k, value] of buckets) if (value.until <= now) buckets.delete(k);
    let value = buckets.get(key);
    if (!value) {
      if (buckets.size >= 2048) return false;
      value = { count: 0, until: now + windowMs };
      buckets.set(key, value);
    }
    return ++value.count <= 5;
  }
  const limited = res => res.set('Retry-After', '900').status(429).json({ error: 'Too many login attempts' });
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.post('/login', (req, res, next) => {
    if (!take('ip:' + (req.ip ?? req.socket.remoteAddress ?? 'unknown'))) return limited(res);
    next();
  }, express.json({ limit: '4kb' }), async (req, res) => {
    const body = req.body;
    if (!body || Array.isArray(body) || typeof body !== 'object' || typeof body.email !== 'string' || body.email.length > 254 || typeof body.password !== 'string' || !body.password || Buffer.byteLength(body.password, 'utf8') > 1024) return res.status(400).json({ error: 'Invalid login fields' });
    const emailKey = createHash('sha256').update(body.email.trim().toLowerCase()).digest('hex');
    if (!take('email:' + emailKey)) return limited(res);
    const session = await auth.login({ email: body.email, password: body.password });
    if (!session) return res.status(401).json({ error: 'Invalid credentials' });
    res.json(session);
  });
  router.get('/me', requireAuthentication(auth), (_req, res) => res.json({ user: res.locals.user }));
  router.post('/logout', async (req, res) => {
    await auth.logout(bearer(req));
    res.status(204).end();
  });
  router.use((err, _req, res, _next) => {
    const status = err instanceof AuthBusyError ? 503 : err.type === 'entity.too.large' ? 413 : err.type === 'entity.parse.failed' ? 400 : 500;
    if (status === 503) res.set('Retry-After', '1');
    res.status(status).json({ error: status === 503 ? 'Authentication temporarily unavailable' : status === 413 ? 'Payload too large' : status === 400 ? 'Invalid JSON' : 'Internal server error' });
  });
  return router;
}
