import pg from 'pg';
import { readConfig } from '../src/config.js';
import { hashPassword } from '../src/passwords.js';
import { createAuthRepository } from '../src/auth-repository.js';

async function main() {
  const config = readConfig();
  const email = process.env.PROVISION_EMAIL?.trim().toLowerCase();
  const displayName = process.env.PROVISION_NAME?.trim();
  const role = process.env.PROVISION_ROLE;
  const password = process.env.PROVISION_PASSWORD;
  delete process.env.PROVISION_PASSWORD;
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName || displayName.length > 160 || !['collaborator', 'technician'].includes(role)) throw new Error('Invalid provisioning fields');
  const passwordHash = await hashPassword(password);
  const pool = new pg.Pool({ connectionString: config.connectionString, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
  try {
    const user = await createAuthRepository(pool).createUser({ email, displayName, passwordHash, role });
    console.log(JSON.stringify({ id: user.id, role: user.role, created: true }));
  } finally { await pool.end(); }
}
main().catch(() => {
  console.error('Provisioning failed. Check configuration, migration, unique email, role and password policy. Credentials are not logged.');
  process.exitCode = 1;
});
