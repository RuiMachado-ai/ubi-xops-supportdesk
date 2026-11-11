const fields = `id AS "ticketId", assigned_to_id AS "assignedToId", assigned_by_id AS "assignedById", assigned_at AS "assignedAt"`;

export function createAssignmentRepository(pool, user) {
  if (!user || !Number.isInteger(user.id) || user.id < 1 || !['collaborator', 'technician'].includes(user.role)) throw new TypeError('Authenticated user required');
  const userId = user.id;
  const technician = user.role === 'technician';
  return {
    async find(id) {
      const { rows } = await pool.query(
        `SELECT ${fields} FROM tickets WHERE id = $1 AND ($2::boolean OR creator_id = $3)`, [id, technician, userId]
      );
      return rows[0] ?? null;
    },
    async assign(id, assignedToId) {
      if (!technician) return { kind: 'forbidden' };
      const { rows } = await pool.query(
        `WITH candidate AS (SELECT id FROM users WHERE id = $2 AND role = 'technician' AND active = TRUE),
         actor AS (SELECT id FROM users WHERE id = $3 AND role = 'technician' AND active = TRUE),
         updated AS (
           UPDATE tickets SET assigned_to_id = $2, assigned_by_id = $3, assigned_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND status <> 'closed' AND EXISTS (SELECT 1 FROM candidate) AND EXISTS (SELECT 1 FROM actor)
           RETURNING ${fields}
         )
         SELECT (SELECT row_to_json(updated) FROM updated) AS assignment,
           EXISTS (SELECT 1 FROM tickets WHERE id = $1) AS "ticketExists",
           EXISTS (SELECT 1 FROM candidate) AS "validTarget",
           EXISTS (SELECT 1 FROM actor) AS "validActor"`, [id, assignedToId, userId]
      );
      const result = rows[0];
      if (result.assignment) return { kind: 'ok', assignment: result.assignment };
      if (!result.validActor) return { kind: 'forbidden' };
      if (!result.ticketExists) return { kind: 'missing' };
      if (!result.validTarget) return { kind: 'invalidTarget' };
      return { kind: 'conflict' };
    }
  };
}
