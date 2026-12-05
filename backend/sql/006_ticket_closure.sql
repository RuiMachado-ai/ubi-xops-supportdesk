BEGIN;
ALTER TABLE tickets
  ADD COLUMN closed_by_id INTEGER REFERENCES users(id),
  ADD COLUMN closed_at TIMESTAMPTZ,
  ADD CONSTRAINT tickets_closure_metadata CHECK (
    (closed_by_id IS NULL AND closed_at IS NULL)
    OR (status = 'closed' AND closed_by_id IS NOT NULL AND closed_at IS NOT NULL)
  );
COMMIT;
