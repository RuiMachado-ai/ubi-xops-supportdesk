export function createAuthRepository(pool) {
  return {
    async findUserByEmail(email) {
      const { rows } = await pool.query(
        `SELECT id, email, display_name AS "displayName", password_hash AS "passwordHash", role, active FROM users WHERE email = $1`, [email]
      );
      return rows[0] ?? null;
    },
    async createUser({ email, displayName, passwordHash, role }) {
      const { rows } = await pool.query(
        `INSERT INTO users (email, display_name, password_hash, role) VALUES ($1, $2, $3, $4)
         RETURNING id, email, display_name AS "displayName", role, active`,
        [email, displayName, passwordHash, role]
      );
      return rows[0];
    },
    async createSession({ tokenHash, userId }) {
      const { rows } = await pool.query(
        `INSERT INTO user_sessions (token_hash, user_id, expires_at)
         SELECT $1, id, CURRENT_TIMESTAMP + INTERVAL '8 hours' FROM users WHERE id = $2 AND active = TRUE
         RETURNING expires_at AS "expiresAt"`, [tokenHash, userId]
      );
      return rows[0] ?? null;
    },
    async findSession(tokenHash) {
      const { rows } = await pool.query(
        `SELECT u.id, u.email, u.display_name AS "displayName", u.role
         FROM user_sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > CURRENT_TIMESTAMP AND u.active = TRUE`, [tokenHash]
      );
      return rows[0] ?? null;
    },
    async revokeSession(tokenHash) {
      await pool.query(
        `UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE token_hash = $1 AND revoked_at IS NULL`, [tokenHash]
      );
    }
  };
}
