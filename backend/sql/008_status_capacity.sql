BEGIN;
DROP VIEW tickets;
ALTER TABLE ticket_records ALTER COLUMN status TYPE VARCHAR(20);
CREATE VIEW tickets AS
  SELECT id, title, category, description, affected_service, priority, status, created_at,
    creator_id, assigned_to_id, assigned_by_id, assigned_at, closed_by_id, closed_at
  FROM ticket_records WHERE deleted_at IS NULL
  WITH LOCAL CHECK OPTION;
COMMIT;
