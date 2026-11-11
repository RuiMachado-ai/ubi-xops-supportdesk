import express from 'express';

export function createAssignmentRouter(repositoryForUser) {
  const router = express.Router();
  router.param('id', (req, res, next, value) => {
    if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) return res.status(400).json({ error: 'Invalid ticket ID' });
    res.locals.ticketId = Number(value);
    next();
  });
  router.get('/:id/assignment', async (_req, res) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Authentication required' });
    const assignment = await repositoryForUser(res.locals.user).find(res.locals.ticketId);
    if (!assignment) return res.status(404).json({ error: 'Ticket not found' });
    res.json(assignment);
  });
  router.patch('/:id/assignment', (req, res, next) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Authentication required' });
    if (res.locals.user.role !== 'technician') return res.status(403).json({ error: 'Technician role required' });
    next();
  }, express.json({ limit: '4kb' }), async (req, res) => {
    const body = req.body;
    if (!body || Array.isArray(body) || Object.keys(body).length !== 1 || !Number.isInteger(body.assignedToId) || body.assignedToId < 1 || body.assignedToId > 2147483647) return res.status(400).json({ error: 'Invalid assignedToId' });
    const result = await repositoryForUser(res.locals.user).assign(res.locals.ticketId, body.assignedToId);
    if (result.kind === 'ok') return res.json(result.assignment);
    const outcomes = { forbidden: [403, 'Technician role required'], missing: [404, 'Ticket not found'], invalidTarget: [422, 'An active technician is required'], conflict: [409, 'Closed tickets cannot be reassigned'] };
    const [status, error] = outcomes[result.kind] ?? [500, 'Internal server error'];
    res.status(status).json({ error });
  });
  router.use((err, _req, res, _next) => {
    const status = err.type === 'entity.parse.failed' ? 400 : err.type === 'entity.too.large' ? 413 : 500;
    res.status(status).json({ error: status === 400 ? 'Invalid JSON' : status === 413 ? 'Payload too large' : 'Internal server error' });
  });
  return router;
}
