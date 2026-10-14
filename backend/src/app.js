import express from 'express';

export function createApp(pool) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.get('/health', async (_req, res, next) => {
    try { await pool.query('SELECT 1'); res.json({ status: 'ok' }); } catch (error) { next(error); }
  });
  app.post('/api/tickets', async (req, res, next) => {
    const { title, description, priority } = req.body ?? {};
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 160 || typeof description !== 'string' || !description.trim() || description.length > 10000 || !['baixa', 'media', 'alta'].includes(priority)) {
      return res.status(400).json({ error: 'Título, descrição ou prioridade inválidos.' });
    }
    try {
      const result = await pool.query('INSERT INTO tickets (title, description, priority) VALUES ($1, $2, $3) RETURNING *', [title.trim(), description.trim(), priority]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });
  app.get('/api/tickets', async (_req, res, next) => {
    try {
      const result = await pool.query('SELECT * FROM tickets ORDER BY created_at DESC, id DESC');
      res.json(result.rows);
    } catch (error) { next(error); }
  });
  app.get('/api/tickets/:id', async (req, res, next) => {
    if (!/^[1-9][0-9]*$/.test(req.params.id) || Number(req.params.id) > 2147483647) return res.status(400).json({ error: 'Identificador inválido.' });
    try {
      const result = await pool.query('SELECT * FROM tickets WHERE id = $1', [req.params.id]);
      if (!result.rows.length) return res.status(404).json({ error: 'Pedido não encontrado.' });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });
  app.use((_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Pedido demasiado grande.' });
    console.error(error);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  });
  return app;
}
