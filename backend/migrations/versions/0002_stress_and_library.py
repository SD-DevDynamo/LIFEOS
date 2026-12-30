"""Stress check-ins and the reading Library.

Approved addition to database/schema.sql (which stays unchanged): three new
tables with the same ownership rules as the rest, plus "library" in the
visible modules of existing profiles.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-30
"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

UPGRADE = """
CREATE TABLE stress_checkins (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('daily','pss10')),
  log_date    date NOT NULL,
  answers     smallint[] NOT NULL
              CHECK (answers <@ ARRAY[0,1,2,3,4]::smallint[]),
  score       smallint NOT NULL CHECK (score BETWEEN 0 AND 100),  -- daily 0-100, pss10 0-40
  level       text NOT NULL CHECK (level IN ('low','moderate','high')),
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'daily' AND cardinality(answers) = 6)
      OR (kind = 'pss10' AND cardinality(answers) = 10 AND score <= 40)),
  UNIQUE (user_id, kind, log_date)
);
CREATE INDEX ON stress_checkins (user_id, log_date);

-- Where the user stopped in each book.
CREATE TABLE reading_progress (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book        text NOT NULL CHECK (book IN ('ramayana','bible_kjv','bible_web')),
  position    text NOT NULL CHECK (length(position) <= 40),  -- e.g. "2/14" or "john/3"
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book)
);

CREATE TABLE reading_bookmarks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book        text NOT NULL CHECK (book IN ('ramayana','bible_kjv','bible_web')),
  position    text NOT NULL CHECK (length(position) <= 40),
  verse       int NOT NULL CHECK (verse > 0),
  excerpt     text CHECK (length(excerpt) <= 300),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, book, position, verse)
);
CREATE INDEX ON reading_bookmarks (user_id, created_at);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON stress_checkins
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON reading_progress
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

UPDATE profiles SET enabled_modules = enabled_modules || ARRAY['library']
  WHERE NOT ('library' = ANY (enabled_modules));
"""

DOWNGRADE = """
UPDATE profiles SET enabled_modules = array_remove(enabled_modules, 'library');
DROP TABLE IF EXISTS reading_bookmarks, reading_progress, stress_checkins;
"""


def upgrade() -> None:
    op.execute(UPGRADE)


def downgrade() -> None:
    op.execute(DOWNGRADE)
