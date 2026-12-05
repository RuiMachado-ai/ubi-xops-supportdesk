import express from 'express';
export function createApp({ tickets } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'supportdesk-api' }));
  app.use('/tickets', (_req, res, next) => tickets ? next() : res.status(503).json({ error: 'Storage unavailable' }));
  app.post('/tickets', async (req, res) => {
    const b = req.body;
    const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(v);
    if (!b || !text(b.title, 160) || !text(b.description, 5000) || !text(b.affectedService, 160) || !['hardware','software','access','network'].includes(b.category) || !['low','medium','high'].includes(b.priority)) return res.status(400).json({ error: 'Invalid ticket fields' });
    const ticket = await tickets.create({ title: b.title.trim(), description: b.description.trim(), affectedService: b.affectedService.trim(), category: b.category, priority: b.priority });
    res.location(`/tickets/${ticket.id}`).status(201).json(ticket);
  });
  app.get('/tickets', async (req, res) => {
    const { limit = '50', offset = '0' } = req.query;
    if (typeof limit !== 'string' || typeof offset !== 'string' || !/^\d+$/.test(limit) || !/^\d+$/.test(offset) || Number(limit) < 1 || Number(limit) > 100 || !Number.isSafeInteger(Number(offset))) return res.status(400).json({ error: 'Invalid pagination' });
    res.json(await tickets.list({ limit: Number(limit), offset: Number(offset) }));
  });
  app.get('/tickets/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isInteger(id) || id > 2147483647) return res.status(400).json({ error: 'Invalid ticket ID' });
    const ticket = await tickets.findById(id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    res.json(ticket);
  });
  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err, _req, res, _next) => {
    const status = err.type === 'entity.parse.failed' ? 400 : err.type === 'entity.too.large' ? 413 : 500;
    res.status(status).json({ error: status === 400 ? 'Invalid JSON' : status === 413 ? 'Payload too large' : 'Internal server error' });
  });
  return app;
}
