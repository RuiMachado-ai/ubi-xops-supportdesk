const fields = `id AS "ticketId", status, closed_by_id AS "closedById", closed_at AS "closedAt"`;
const normalize = ticket => ticket && ({ ...ticket, closedAt: ticket.closedAt ? new Date(ticket.closedAt).toISOString() : null });

export function createStatusRepository(pool, user) {
  if (!user || !Number.isInteger(user.id) || user.id < 1 || !['collaborator', 'technician'].includes(user.role)) throw new TypeError('Authenticated user required');
  const userId = user.id;
  const technician = user.role === 'technician';
  return {
    async find(id) {
      const { rows } = await pool.query(`SELECT ${fields} FROM tickets WHERE id = $1 AND ($2::boolean OR creator_id = $3)`, [id, technician, userId]);
      return normalize(rows[0]) ?? null;
    },
    async transition(id, target) {
      if (!technician) return { kind: 'forbidden' };
      if (!['in_progress', 'closed'].includes(target)) throw new RangeError('Invalid target status');
      const previous = target === 'in_progress' ? 'open' : 'in_progress';
      const { rows } = await pool.query(
        `WITH actor AS (SELECT id FROM users WHERE id = $3::integer AND role = 'technician' AND active = TRUE),
         updated AS (
           UPDATE tickets SET status = $2::varchar(10),
             closed_by_id = CASE WHEN $2::varchar(10) = 'closed' THEN $3::integer ELSE NULL END,
             closed_at = CASE WHEN $2::varchar(10) = 'closed' THEN CURRENT_TIMESTAMP ELSE NULL END
           WHERE id = $1::integer AND status = $4::varchar(10) AND EXISTS (SELECT 1 FROM actor)
           RETURNING ${fields}
         )
         SELECT (SELECT row_to_json(updated) FROM updated) AS ticket,
           EXISTS (SELECT 1 FROM tickets WHERE id = $1::integer) AS "ticketExists",
           EXISTS (SELECT 1 FROM actor) AS "validActor"`, [id, target, userId, previous]
      );
      const result = rows[0];
      if (result.ticket) return { kind: 'ok', ticket: normalize(result.ticket) };
      if (!result.validActor) return { kind: 'forbidden' };
      if (!result.ticketExists) return { kind: 'missing' };
      return { kind: 'conflict' };
    }
  };
}
