import test from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../src/readiness.js';
import { routeLabel } from '../src/metrics.js';

const start = async (opts) => {
  const server = createService(opts).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  return { server, base: `http://127.0.0.1:${server.address().port}` };
};

test('routeLabel normaliza ids e rotas desconhecidas', () => {
  assert.equal(routeLabel('/tickets/123/comments'), '/tickets/:id/comments');
  assert.equal(routeLabel('/qualquer'), 'other');
});

test('/metrics devolve 404 sem token configurado', async () => {
  const { server, base } = await start({ checkReady: async () => {} });
  assert.equal((await fetch(`${base}/metrics`)).status, 404);
  server.close();
});

test('/metrics exige token e expoe metricas', async () => {
  const { server, base } = await start({
    checkReady: async () => {}, metricsToken: 'segredo-de-teste',
    poolStats: () => ({ total: 2, idle: 1, waiting: 0 })
  });
  await fetch(`${base}/ready`);
  assert.equal((await fetch(`${base}/metrics`)).status, 401);
  const res = await fetch(`${base}/metrics`, { headers: { authorization: 'Bearer segredo-de-teste' } });
  const body = await res.text();
  assert.equal(res.status, 200);
  assert.match(body, /supportdesk_db_up 1/);
  assert.match(body, /supportdesk_http_requests_total\{method="GET",route="\/ready",status="200"\}/);
  assert.match(body, /supportdesk_db_pool_connections\{state="waiting"\} 0/);
  server.close();
});
