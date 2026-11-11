import express from 'express';
import { createApp } from './app.js';

export function createService({ tickets, checkReady, timeoutMs = 3000 } = {}) {
  const service = express();
  service.disable('x-powered-by');
  service.get('/ready', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    let timer;
    try {
      if (typeof checkReady !== 'function') throw new Error('Readiness unavailable');
      await Promise.race([
        Promise.resolve().then(checkReady),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Readiness timeout')), timeoutMs); })
      ]);
      res.json({ status: 'ready', service: 'supportdesk-api' });
    } catch {
      res.status(503).json({ status: 'not_ready', service: 'supportdesk-api' });
    } finally { clearTimeout(timer); }
  });
  service.use(createApp({ tickets }));
  return service;
}
