BEGIN;
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title VARCHAR(160) NOT NULL CHECK (length(trim(title)) > 0),
  category VARCHAR(30) NOT NULL CHECK (category IN ('hardware', 'software', 'access', 'network')),
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 5000),
  affected_service VARCHAR(160) NOT NULL CHECK (length(trim(affected_service)) > 0),
  priority VARCHAR(10) NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
COMMIT;
