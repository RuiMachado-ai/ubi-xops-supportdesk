export function createDeletionRepository(pool, user) {
  if (!user || !Number.isInteger(user.id) || user.id < 1 || !['collaborator', 'technician'].includes(user.role)) throw new TypeError('Authenticated user required');
  const userId = user.id;
  const role = user.role;
  return {
    async remove(id) {
      const { rows } = await pool.query(
        `WITH actor AS (SELECT id FROM users WHERE id = $2 AND active = TRUE AND role = $3),
         updated AS (
           UPDATE ticket_records SET deleted_by_id = $2, deleted_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND deleted_at IS NULL AND EXISTS (SELECT 1 FROM actor)
             AND ($3 = 'technician' OR (creator_id = $2 AND status = 'open' AND assigned_to_id IS NULL))
           RETURNING id
         )
         SELECT EXISTS (SELECT 1 FROM updated) AS removed,
           EXISTS (SELECT 1 FROM actor) AS "validActor",
           EXISTS (SELECT 1 FROM ticket_records WHERE id = $1 AND deleted_at IS NULL
             AND ($3 = 'technician' OR creator_id = $2)) AS visible`, [id, userId, role]
      );
      const result = rows[0];
      if (result.removed) return 'ok';
      if (!result.validActor) return 'forbidden';
      return result.visible ? 'conflict' : 'missing';
    }
  };
}
