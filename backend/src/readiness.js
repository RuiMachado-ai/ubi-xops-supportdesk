import express from 'express';
import { createApp } from './app.js';
import { createAuthRouter, requireAuthentication } from './auth-router.js';
import { createAssignmentRouter } from './assignment-router.js';
import { createCommentRouter } from './comment-router.js';
import { createStatusRouter } from './status-router.js';
import { createDeletionRouter } from './deletion-router.js';
import { createMetrics, metricsHandler } from './metrics.js';

export function createService({ ticketsForUser, assignmentForUser, commentsForUser, statusForUser, deletionForUser, auth, checkReady, poolStats, metricsToken, version, timeoutMs = 3000 } = {}) {
  const service = express();
  service.disable('x-powered-by');
  service.use((_req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); next(); });
  const metrics = createMetrics({ poolStats });
  service.use(metrics.middleware);
  service.get('/metrics', metricsHandler(metrics, metricsToken));
  const readyCheck = typeof checkReady === 'function' ? metrics.wrapReady(checkReady) : checkReady;
  service.get('/ready', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    let timer;
    try {
      if (typeof readyCheck !== 'function') throw new Error('Readiness unavailable');
      await Promise.race([
        Promise.resolve().then(readyCheck),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Readiness timeout')), timeoutMs); })
      ]);
      res.json({ status: 'ready', service: 'supportdesk-api', version });
    } catch {
      res.status(503).json({ status: 'not_ready', service: 'supportdesk-api' });
    } finally { clearTimeout(timer); }
  });
  const unavailable = (_req, res) => res.set('Cache-Control', 'no-store').status(503).json({ error: 'Authentication unavailable' });
  service.use('/auth', auth ? createAuthRouter(auth) : unavailable);
  service.use('/tickets', auth ? requireAuthentication(auth) : unavailable);
  if (assignmentForUser) service.use('/tickets', createAssignmentRouter(assignmentForUser));
  if (commentsForUser) service.use('/tickets', createCommentRouter(commentsForUser));
  if (statusForUser) service.use('/tickets', createStatusRouter(statusForUser));
  if (deletionForUser) service.use('/tickets', createDeletionRouter(deletionForUser));
  service.use((req, res, next) => {
    const tickets = res.locals.user && ticketsForUser ? ticketsForUser(res.locals.user) : undefined;
    return createApp({ tickets })(req, res, next);
  });
  service.use((_err, _req, res, _next) => res.status(500).json({ error: 'Internal server error' }));
  return service;
}
