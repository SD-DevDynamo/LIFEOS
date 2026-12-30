"""Diary, cycle tracking, gym workouts, and gender/birth year/height on profiles.

Approved addition to database/schema.sql (which stays unchanged). Every new
table belongs to a user and children link with (user_id, parent_id), as in
the original schema.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-30
"""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

UPGRADE = """
ALTER TABLE profiles
  ADD COLUMN gender     text CHECK (gender IN ('male','female')),
  ADD COLUMN birth_year smallint CHECK (birth_year BETWEEN 1900 AND 2100),
  ADD COLUMN height_cm  numeric(4,1) CHECK (height_cm BETWEEN 50 AND 272);

CREATE TABLE diary_entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_date  date NOT NULL,
  title       text CHECK (length(title) <= 200),
  body        text NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 20000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON diary_entries (user_id, entry_date);

-- People whose cycle is tracked: the user themself, or a loved one.
CREATE TABLE cycle_people (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  relation         text CHECK (length(relation) <= 40),
  is_self          boolean NOT NULL DEFAULT false,
  cycle_days       smallint NOT NULL DEFAULT 28 CHECK (cycle_days BETWEEN 15 AND 60),
  period_days      smallint NOT NULL DEFAULT 5 CHECK (period_days BETWEEN 1 AND 15),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE UNIQUE INDEX one_self_cycle_per_user ON cycle_people (user_id) WHERE is_self;

CREATE TABLE period_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  person_id   uuid NOT NULL,
  start_date  date NOT NULL,
  end_date    date,
  flow        text CHECK (flow IN ('light','medium','heavy')),
  symptoms    text[] NOT NULL DEFAULT '{}',
  note        text CHECK (length(note) <= 1000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR (end_date >= start_date AND end_date <= start_date + 15)),
  UNIQUE (person_id, start_date),
  FOREIGN KEY (user_id, person_id) REFERENCES cycle_people (user_id, id) ON DELETE CASCADE
);
CREATE INDEX ON period_logs (user_id, person_id, start_date);

CREATE TABLE workouts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date          date NOT NULL,
  name              text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  duration_minutes  int CHECK (duration_minutes BETWEEN 1 AND 600),
  note              text CHECK (length(note) <= 1000),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE INDEX ON workouts (user_id, log_date);

CREATE TABLE workout_sets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workout_id  uuid NOT NULL,
  exercise    text NOT NULL CHECK (length(trim(exercise)) BETWEEN 1 AND 80),
  position    int NOT NULL DEFAULT 0,
  reps        int CHECK (reps BETWEEN 1 AND 1000),
  weight_kg   numeric(6,2) CHECK (weight_kg >= 0 AND weight_kg <= 1000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, workout_id) REFERENCES workouts (user_id, id) ON DELETE CASCADE
);
CREATE INDEX ON workout_sets (user_id, workout_id);
CREATE INDEX ON workout_sets (user_id, exercise);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON diary_entries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON cycle_people
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON period_logs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON workouts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- New areas are visible for existing users too.
UPDATE profiles SET enabled_modules = enabled_modules || ARRAY['gym','cycle','diary']
  WHERE NOT ('gym' = ANY (enabled_modules));
"""

DOWNGRADE = """
UPDATE profiles SET enabled_modules =
  array_remove(array_remove(array_remove(enabled_modules, 'gym'), 'cycle'), 'diary');
DROP TABLE IF EXISTS workout_sets, workouts, period_logs, cycle_people, diary_entries;
ALTER TABLE profiles DROP COLUMN IF EXISTS gender, DROP COLUMN IF EXISTS birth_year,
  DROP COLUMN IF EXISTS height_cm;
"""


def upgrade() -> None:
    op.execute(UPGRADE)


def downgrade() -> None:
    op.execute(DOWNGRADE)
