CREATE TABLE IF NOT EXISTS waitlist_signups (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS waitlist_signups_created_idx ON waitlist_signups (created_at DESC);
