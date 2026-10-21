// The pool is injected so HTTP handling is independent of connection setup.
export function createTicketRepository(pool) {
  return {
    async create({ title, category, description, affectedService, priority }) {
      const { rows } = await pool.query(
        `INSERT INTO tickets (title, category, description, affected_service, priority)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, title, category, description,
                   affected_service AS "affectedService", priority, status,
                   created_at AS "createdAt"`,
        [title, category, description, affectedService, priority]
      );
      return rows[0];
    },
    async list({ limit = 50, offset = 0 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 ||
          !Number.isInteger(offset) || offset < 0) {
        throw new RangeError('Invalid pagination');
      }
      const { rows } = await pool.query(
        `SELECT id, title, category, description,
                affected_service AS "affectedService", priority, status,
                created_at AS "createdAt"
         FROM tickets ORDER BY id DESC LIMIT $1 OFFSET $2`,
        [limit, offset]
      );
      return rows;
    },
    async findById(id) {
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
        throw new RangeError('Invalid ticket ID');
      }
      const { rows } = await pool.query(
        `SELECT id, title, category, description,
                affected_service AS "affectedService", priority, status,
                created_at AS "createdAt"
         FROM tickets WHERE id = $1`,
        [id]
      );
      return rows[0] ?? null;
    }
  };
}
