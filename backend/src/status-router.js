import express from 'express';

export function createStatusRouter(repositoryForUser) {
  const router = express.Router();
  router.param('id', (_req, res, next, value) => {
    if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) return res.status(400).json({ error: 'Invalid ticket ID' });
    res.locals.ticketId = Number(value);
    next();
  });
  router.get('/:id/status', async (_req, res) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Authentication required' });
    const ticket = await repositoryForUser(res.locals.user).find(res.locals.ticketId);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    res.json(ticket);
  });
  router.patch('/:id/status', (_req, res, next) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Authentication required' });
    if (res.locals.user.role !== 'technician') return res.status(403).json({ error: 'Technician role required' });
    next();
  }, express.json({ limit: '4kb' }), async (req, res) => {
    const body = req.body;
    if (!body || Array.isArray(body) || Object.keys(body).length !== 1 || !['in_progress', 'closed'].includes(body.status)) return res.status(400).json({ error: 'Invalid target status' });
    const result = await repositoryForUser(res.locals.user).transition(res.locals.ticketId, body.status);
    if (result.kind === 'ok') return res.json(result.ticket);
    const outcomes = { forbidden: [403, 'Technician role required'], missing: [404, 'Ticket not found'], conflict: [409, 'Invalid status transition'] };
    const [status, error] = outcomes[result.kind] ?? [500, 'Internal server error'];
    res.status(status).json({ error });
  });
  router.use((err, _req, res, _next) => {
    const status = err.type === 'entity.parse.failed' ? 400 : err.type === 'entity.too.large' ? 413 : 500;
    res.status(status).json({ error: status === 400 ? 'Invalid JSON' : status === 413 ? 'Payload too large' : 'Internal server error' });
  });
  return router;
}
