import express from 'express';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'supportdesk-api' });
  });
  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  return app;
}
