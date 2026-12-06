import { timingSafeEqual } from 'node:crypto';

const BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];
const KNOWN = ['/health', '/ready', '/auth', '/tickets'];

export function routeLabel(path) {
  const clean = path.split('?')[0].replace(/\/\d+(?=\/|$)/g, '/:id');
  return KNOWN.some(p => clean === p || clean.startsWith(`${p}/`)) ? clean : 'other';
}

export function createMetrics({ poolStats } = {}) {
  const requests = new Map();
  const durations = new Map();
  const db = { up: 0, lastDuration: 0, lastCheck: 0, failures: 0 };

  const observe = (key, seconds) => {
    const h = durations.get(key) ?? { counts: BUCKETS.map(() => 0), sum: 0, count: 0 };
    BUCKETS.forEach((b, i) => { if (seconds <= b) h.counts[i] += 1; });
    h.sum += seconds; h.count += 1;
    durations.set(key, h);
  };

  const middleware = (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      const route = routeLabel(req.originalUrl);
      const rk = `method="${req.method}",route="${route}",status="${res.statusCode}"`;
      requests.set(rk, (requests.get(rk) ?? 0) + 1);
      observe(`method="${req.method}",route="${route}"`, seconds);
    });
    next();
  };

  const wrapReady = (check) => async () => {
    const start = process.hrtime.bigint();
    try { await check(); db.up = 1; }
    catch (err) { db.up = 0; db.failures += 1; throw err; }
    finally {
      db.lastDuration = Number(process.hrtime.bigint() - start) / 1e9;
      db.lastCheck = Date.now() / 1000;
    }
  };

  const render = () => {
    const out = [];
    out.push('# TYPE supportdesk_http_requests_total counter');
    for (const [k, v] of requests) out.push(`supportdesk_http_requests_total{${k}} ${v}`);
    out.push('# TYPE supportdesk_http_request_duration_seconds histogram');
    for (const [k, h] of durations) {
      BUCKETS.forEach((b, i) => out.push(`supportdesk_http_request_duration_seconds_bucket{${k},le="${b}"} ${h.counts[i]}`));
      out.push(`supportdesk_http_request_duration_seconds_bucket{${k},le="+Inf"} ${h.count}`);
      out.push(`supportdesk_http_request_duration_seconds_sum{${k}} ${h.sum}`);
      out.push(`supportdesk_http_request_duration_seconds_count{${k}} ${h.count}`);
    }
    out.push('# TYPE supportdesk_db_up gauge', `supportdesk_db_up ${db.up}`);
    out.push('# TYPE supportdesk_db_probe_duration_seconds gauge', `supportdesk_db_probe_duration_seconds ${db.lastDuration}`);
    out.push('# TYPE supportdesk_db_probe_failures_total counter', `supportdesk_db_probe_failures_total ${db.failures}`);
    if (poolStats) {
      const p = poolStats();
      out.push('# TYPE supportdesk_db_pool_connections gauge',
        `supportdesk_db_pool_connections{state="total"} ${p.total}`,
        `supportdesk_db_pool_connections{state="idle"} ${p.idle}`,
        `supportdesk_db_pool_connections{state="waiting"} ${p.waiting}`);
    }
    out.push('# TYPE process_uptime_seconds gauge', `process_uptime_seconds ${process.uptime()}`);
    return `${out.join('\n')}\n`;
  };

  return { middleware, wrapReady, render };
}

export function metricsHandler(metrics, token) {
  return (req, res) => {
    if (!token) return res.status(404).json({ error: 'Not found' });
    const given = Buffer.from((req.get('authorization') ?? '').replace(/^Bearer /, ''));
    const expected = Buffer.from(token);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      return res.set('Cache-Control', 'no-store').status(401).json({ error: 'Authentication required' });
    }
    res.set('Cache-Control', 'no-store').type('text/plain; version=0.0.4').send(metrics.render());
  };
}
