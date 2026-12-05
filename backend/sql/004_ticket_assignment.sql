BEGIN;
ALTER TABLE tickets
  ADD COLUMN assigned_to_id INTEGER REFERENCES users(id),
  ADD COLUMN assigned_by_id INTEGER REFERENCES users(id),
  ADD COLUMN assigned_at TIMESTAMPTZ,
  ADD CONSTRAINT tickets_assignment_complete CHECK (
    (assigned_to_id IS NULL AND assigned_by_id IS NULL AND assigned_at IS NULL)
    OR (assigned_to_id IS NOT NULL AND assigned_by_id IS NOT NULL AND assigned_at IS NOT NULL)
  );
CREATE INDEX tickets_assigned_to_id_idx ON tickets(assigned_to_id);
COMMIT;
