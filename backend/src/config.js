// Valida DATABASE_URL e PORT no arranque (falha de forma explícita, sem expor credenciais).
export function readConfig(env = process.env) {
  if (!env.DATABASE_URL?.trim()) throw new Error('DATABASE_URL is required');
  let url;
  try { url = new URL(env.DATABASE_URL); } catch { throw new Error('DATABASE_URL must be a valid PostgreSQL URL'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length < 2) throw new Error('DATABASE_URL must specify a PostgreSQL host and database');
  const portText = env.PORT ?? '3000';
  if (!/^\d+$/.test(portText) || Number(portText) < 1 || Number(portText) > 65535) throw new Error('PORT must be an integer from 1 to 65535');
  return { connectionString: env.DATABASE_URL, port: Number(portText) };
}
