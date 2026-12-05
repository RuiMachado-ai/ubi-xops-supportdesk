import express from 'express';

export function createDeletionRouter(repositoryForUser) {
  const router = express.Router();
  router.delete('/:id', async (req, res) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Authentication required' });
    if (!/^[1-9]\d*$/.test(req.params.id) || Number(req.params.id) > 2147483647) return res.status(400).json({ error: 'Invalid ticket ID' });
    const result = await repositoryForUser(res.locals.user).remove(Number(req.params.id));
    if (result === 'ok') return res.status(204).end();
    const outcomes = { forbidden: [403, 'Active account required'], missing: [404, 'Ticket not found'], conflict: [409, 'Only own open unassigned tickets can be deleted by collaborators'] };
    const [status, error] = outcomes[result] ?? [500, 'Internal server error'];
    res.status(status).json({ error });
  });
  router.use((_err, _req, res, _next) => res.status(500).json({ error: 'Internal server error' }));
  return router;
}
