const fields = `id, ticket_id AS "ticketId", author_id AS "authorId", body, created_at AS "createdAt"`;

export function createCommentRepository(pool, user) {
  if (!user || !Number.isInteger(user.id) || user.id < 1 || !['collaborator', 'technician'].includes(user.role)) throw new TypeError('Authenticated user required');
  const userId = user.id;
  const technician = user.role === 'technician';
  return {
    async create(ticketId, body) {
      const { rows } = await pool.query(
        `INSERT INTO ticket_comments(ticket_id, author_id, body)
         SELECT t.id, $2, $3 FROM tickets t
         WHERE t.id = $1 AND ($4::boolean OR t.creator_id = $2)
           AND EXISTS (SELECT 1 FROM users WHERE id = $2 AND active = TRUE)
         RETURNING ${fields}`, [ticketId, userId, body, technician]
      );
      return rows[0] ?? null;
    },
    async list(ticketId, { limit = 50, offset = 0 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger(offset) || offset < 0) throw new RangeError('Invalid pagination');
      const { rows } = await pool.query(
        `WITH visible AS (SELECT id FROM tickets WHERE id = $1 AND ($2::boolean OR creator_id = $3)),
         page AS (SELECT ${fields} FROM ticket_comments WHERE ticket_id IN (SELECT id FROM visible) ORDER BY id ASC LIMIT $4 OFFSET $5)
         SELECT EXISTS (SELECT 1 FROM visible) AS visible,
           COALESCE((SELECT json_agg(page ORDER BY page.id) FROM page), '[]'::json) AS comments`, [ticketId, technician, userId, limit, offset]
      );
      const result = rows[0];
      return { ...result, comments: result.comments.map(comment => ({ ...comment, createdAt: new Date(comment.createdAt).toISOString() })) };
    }
  };
}
