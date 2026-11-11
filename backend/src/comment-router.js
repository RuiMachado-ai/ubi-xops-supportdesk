import express from 'express';

export function createCommentRouter(repositoryForUser) {
  const router = express.Router();
  router.param('id', (_req, res, next, value) => {
    if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) return res.status(400).json({ error: 'Invalid ticket ID' });
    res.locals.ticketId = Number(value);
    next();
  });
  router.get('/:id/comments', async (req, res) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Authentication required' });
    const { limit = '50', offset = '0' } = req.query;
    if (typeof limit !== 'string' || typeof offset !== 'string' || !/^\d+$/.test(limit) || !/^\d+$/.test(offset) || Number(limit) < 1 || Number(limit) > 100 || !Number.isSafeInteger(Number(offset))) return res.status(400).json({ error: 'Invalid pagination' });
    const result = await repositoryForUser(res.locals.user).list(res.locals.ticketId, { limit: Number(limit), offset: Number(offset) });
    if (!result.visible) return res.status(404).json({ error: 'Ticket not found' });
    res.json(result.comments);
  });
  router.post('/:id/comments', express.json({ limit: '32kb' }), async (req, res) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Authentication required' });
    const body = req.body;
    if (!body || Array.isArray(body) || Object.keys(body).length !== 1 || typeof body.body !== 'string' || body.body.trim().length < 1 || body.body.trim().length > 5000) return res.status(400).json({ error: 'Invalid comment body' });
    const comment = await repositoryForUser(res.locals.user).create(res.locals.ticketId, body.body.trim());
    if (!comment) return res.status(404).json({ error: 'Ticket not found' });
    res.status(201).json(comment);
  });
  router.use((err, _req, res, _next) => {
    const status = err.type === 'entity.parse.failed' ? 400 : err.type === 'entity.too.large' ? 413 : 500;
    res.status(status).json({ error: status === 400 ? 'Invalid JSON' : status === 413 ? 'Payload too large' : 'Internal server error' });
  });
  return router;
}
