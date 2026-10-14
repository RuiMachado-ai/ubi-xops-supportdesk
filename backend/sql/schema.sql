CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title VARCHAR(160) NOT NULL CHECK (length(trim(title)) > 0),
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  priority VARCHAR(10) NOT NULL CHECK (priority IN ('baixa', 'media', 'alta')),
  status VARCHAR(10) NOT NULL DEFAULT 'aberto' CHECK (status = 'aberto'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
