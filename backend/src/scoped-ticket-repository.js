const columns = `id, title, category, description, affected_service AS "affectedService", priority, status, created_at AS "createdAt", creator_id AS "creatorId"`;

export function createScopedTicketRepository(pool, user) {
  if (!user || !Number.isInteger(user.id) || user.id < 1 || !['collaborator', 'technician'].includes(user.role)) throw new TypeError('Authenticated user required');
  const userId = user.id;
  const technician = user.role === 'technician';
  return {
    async create({ title, category, description, affectedService, priority }) {
      const { rows } = await pool.query(
        `INSERT INTO tickets (title, category, description, affected_service, priority, creator_id)
         SELECT $1, $2, $3, $4, $5, id FROM users WHERE id = $6 AND active = TRUE
         RETURNING ${columns}`, [title, category, description, affectedService, priority, userId]
      );
      if (!rows[0]) throw new Error('Active creator required');
      return rows[0];
    },
    async list({ limit = 50, offset = 0 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger(offset) || offset < 0) throw new RangeError('Invalid pagination');
      const { rows } = await pool.query(
        `SELECT ${columns} FROM tickets WHERE ($1::boolean OR creator_id = $2) ORDER BY id DESC LIMIT $3 OFFSET $4`, [technician, userId, limit, offset]
      );
      return rows;
    },
    async findById(id) {
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new RangeError('Invalid ticket ID');
      const { rows } = await pool.query(
        `SELECT ${columns} FROM tickets WHERE id = $1 AND ($2::boolean OR creator_id = $3)`, [id, technician, userId]
      );
      return rows[0] ?? null;
    }
  };
}
