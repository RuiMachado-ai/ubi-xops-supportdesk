BEGIN;
ALTER TABLE tickets
  ADD COLUMN deleted_by_id INTEGER REFERENCES users(id),
  ADD COLUMN deleted_at TIMESTAMPTZ,
  ADD CONSTRAINT tickets_deletion_metadata CHECK (
    (deleted_by_id IS NULL AND deleted_at IS NULL)
    OR (deleted_by_id IS NOT NULL AND deleted_at IS NOT NULL)
  );
ALTER TABLE tickets RENAME TO ticket_records;
CREATE VIEW tickets AS
  SELECT id, title, category, description, affected_service, priority, status, created_at,
    creator_id, assigned_to_id, assigned_by_id, assigned_at, closed_by_id, closed_at
  FROM ticket_records WHERE deleted_at IS NULL
  WITH LOCAL CHECK OPTION;
CREATE INDEX ticket_records_active_id_idx ON ticket_records(id DESC) WHERE deleted_at IS NULL;
COMMIT;
