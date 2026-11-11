BEGIN;
ALTER TABLE tickets ADD COLUMN creator_id INTEGER REFERENCES users(id);
CREATE INDEX tickets_creator_id_id_idx ON tickets(creator_id, id DESC);
COMMIT;
