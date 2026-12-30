-- LifeOS database schema. Requires PostgreSQL 15 or newer.
-- Run on an empty database:  psql -d lifeos -f schema.sql
--
-- Child tables link with (user_id, parent_id), so the database itself blocks
-- one user's row from pointing at another user's row.

BEGIN;

-- ========== 1. LOGIN ==========

CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text NOT NULL CHECK (email = lower(email) AND length(email) <= 254),
  password_hash  text NOT NULL,               -- Argon2id hash, never the password
  is_active      boolean NOT NULL DEFAULT true,
  last_login_at  timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email)
);

-- One row per logged-in device
CREATE TABLE sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash    text NOT NULL UNIQUE,         -- SHA-256 of the cookie token
  user_agent    text,
  ip_address    inet,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz                   -- set on logout
);
CREATE INDEX ON sessions (user_id);

CREATE TABLE password_reset_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON password_reset_tokens (user_id);

-- Used to slow down password guessing. No user_id: the email may not exist.
CREATE TABLE login_attempts (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL,
  ip_address    inet,
  success       boolean NOT NULL,
  attempted_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON login_attempts (email, attempted_at);
CREATE INDEX ON login_attempts (ip_address, attempted_at);

-- ========== 2. PROFILE ==========

CREATE TABLE profiles (
  user_id                  uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name                     text NOT NULL,
  timezone                 text NOT NULL DEFAULT 'Asia/Kolkata',
  currency                 char(3) NOT NULL DEFAULT 'INR',
  theme                    text NOT NULL DEFAULT 'system' CHECK (theme IN ('light','dark','system')),
  sleep_target_minutes     int NOT NULL DEFAULT 480  CHECK (sleep_target_minutes > 0),
  water_target_ml          int NOT NULL DEFAULT 2000 CHECK (water_target_ml > 0),
  exercise_target_minutes  int NOT NULL DEFAULT 30   CHECK (exercise_target_minutes > 0),
  study_target_minutes     int NOT NULL DEFAULT 120  CHECK (study_target_minutes > 0),
  enabled_modules          text[] NOT NULL DEFAULT
                           ARRAY['health','money','tasks','study','habits','mood','goals'],
  show_weight              boolean NOT NULL DEFAULT false,
  onboarded_at             timestamptz,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);

-- ========== 3. HEALTH ==========

CREATE TABLE sleep_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date    date NOT NULL,                  -- the date the user woke up
  bed_at      timestamptz NOT NULL,
  wake_at     timestamptz NOT NULL,
  quality     smallint CHECK (quality BETWEEN 1 AND 5),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (wake_at > bed_at AND wake_at <= bed_at + interval '24 hours')
);
CREATE INDEX ON sleep_logs (user_id, log_date);

CREATE TABLE water_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date    date NOT NULL,
  logged_at   timestamptz NOT NULL DEFAULT now(),
  amount_ml   int NOT NULL CHECK (amount_ml BETWEEN 1 AND 5000),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON water_logs (user_id, log_date);

CREATE TABLE exercise_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date    date NOT NULL,
  type        text NOT NULL,
  minutes     int NOT NULL CHECK (minutes BETWEEN 1 AND 1440),
  intensity   text NOT NULL DEFAULT 'moderate' CHECK (intensity IN ('light','moderate','hard')),
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON exercise_logs (user_id, log_date);

CREATE TABLE weight_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date    date NOT NULL,
  weight_kg   numeric(5,2) NOT NULL CHECK (weight_kg > 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, log_date)
);

-- ========== 4. MONEY ==========

CREATE TABLE categories (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('expense','income')),
  icon         text,
  colour       text,
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id, kind),
  UNIQUE (user_id, id),
  UNIQUE (user_id, kind, name)
);

CREATE TABLE recurring_rules (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id     uuid NOT NULL,
  kind            text NOT NULL CHECK (kind IN ('expense','income')),
  amount          numeric(12,2) NOT NULL CHECK (amount > 0),
  payment_method  text CHECK (payment_method IN ('cash','upi','card','bank')),
  note            text,
  frequency       text NOT NULL CHECK (frequency IN ('weekly','monthly','yearly')),
  starts_on       date NOT NULL,
  next_run_on     date NOT NULL,
  ends_on         date,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  CHECK (ends_on IS NULL OR ends_on >= starts_on),
  FOREIGN KEY (user_id, category_id, kind) REFERENCES categories (user_id, id, kind)
);

CREATE TABLE transactions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  txn_date           date NOT NULL,
  kind               text NOT NULL CHECK (kind IN ('expense','income')),
  amount             numeric(12,2) NOT NULL CHECK (amount > 0),
  category_id        uuid NOT NULL,
  payment_method     text CHECK (payment_method IN ('cash','upi','card','bank')),
  note               text,
  recurring_rule_id  uuid,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (recurring_rule_id, txn_date),       -- a rule can't add the same entry twice
  FOREIGN KEY (user_id, category_id, kind) REFERENCES categories (user_id, id, kind),
  FOREIGN KEY (user_id, recurring_rule_id) REFERENCES recurring_rules (user_id, id)
    ON DELETE SET NULL (recurring_rule_id)
);
CREATE INDEX ON transactions (user_id, txn_date);
CREATE INDEX ON transactions (user_id, category_id, txn_date);

CREATE TABLE budgets (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id  uuid NOT NULL,
  kind         text NOT NULL DEFAULT 'expense' CHECK (kind = 'expense'),
  month        date NOT NULL CHECK (extract(day FROM month) = 1),
  amount       numeric(12,2) NOT NULL CHECK (amount > 0),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, category_id, month),
  FOREIGN KEY (user_id, category_id, kind) REFERENCES categories (user_id, id, kind)
);

CREATE TABLE savings_goals (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name           text NOT NULL,
  target_amount  numeric(12,2) NOT NULL CHECK (target_amount > 0),
  target_date    date,
  archived_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);

CREATE TABLE savings_contributions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  savings_goal_id  uuid NOT NULL,
  contributed_on   date NOT NULL,
  amount           numeric(12,2) NOT NULL CHECK (amount <> 0),  -- negative = withdrawal
  note             text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, savings_goal_id) REFERENCES savings_goals (user_id, id) ON DELETE CASCADE
);
CREATE INDEX ON savings_contributions (user_id, savings_goal_id);

-- ========== 5. TASKS ==========

CREATE TABLE tasks (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_task_id    uuid,                     -- set for subtasks
  previous_task_id  uuid UNIQUE,              -- repeating tasks: next copy made only once
  title             text NOT NULL CHECK (length(trim(title)) > 0),
  notes             text,
  due_date          date,
  due_time          time,
  priority          text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  tags              text[] NOT NULL DEFAULT '{}',
  repeat_type       text NOT NULL DEFAULT 'none' CHECK (repeat_type IN ('none','daily','weekly','monthly')),
  repeat_days       smallint[] CHECK (repeat_days <@ ARRAY[1,2,3,4,5,6,7]::smallint[]),  -- 1 = Monday
  completed_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  CHECK (due_time IS NULL OR due_date IS NOT NULL),
  CHECK (repeat_type = 'none' OR due_date IS NOT NULL),
  CHECK (parent_task_id <> id),
  FOREIGN KEY (user_id, parent_task_id) REFERENCES tasks (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, previous_task_id) REFERENCES tasks (user_id, id)
    ON DELETE SET NULL (previous_task_id)
);
CREATE INDEX ON tasks (user_id, due_date) WHERE completed_at IS NULL;
CREATE INDEX ON tasks (user_id, completed_at);

CREATE TABLE reminders (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id       uuid,
  title         text NOT NULL,
  remind_at     timestamptz NOT NULL,
  dismissed_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, task_id) REFERENCES tasks (user_id, id) ON DELETE CASCADE
);
CREATE INDEX ON reminders (user_id, remind_at) WHERE dismissed_at IS NULL;

-- ========== 6. STUDY ==========

CREATE TABLE subjects (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                   text NOT NULL,
  colour                 text,
  weekly_target_minutes  int CHECK (weekly_target_minutes > 0),
  archived_at            timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  UNIQUE (user_id, name)
);

CREATE TABLE study_sessions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id       uuid NOT NULL,
  log_date         date NOT NULL,
  started_at       timestamptz NOT NULL,
  ended_at         timestamptz,               -- empty while the timer is running
  planned_minutes  int CHECK (planned_minutes > 0),
  minutes          int CHECK (minutes BETWEEN 0 AND 1440),
  note             text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (ended_at >= started_at),
  CHECK ((ended_at IS NULL) = (minutes IS NULL)),
  FOREIGN KEY (user_id, subject_id) REFERENCES subjects (user_id, id)
);
CREATE INDEX ON study_sessions (user_id, log_date);
CREATE UNIQUE INDEX one_running_timer_per_user ON study_sessions (user_id) WHERE ended_at IS NULL;

-- ========== 7. HABITS AND MOOD ==========

CREATE TABLE habits (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             text NOT NULL,
  icon             text,
  colour           text,
  schedule_type    text NOT NULL DEFAULT 'daily' CHECK (schedule_type IN ('daily','weekdays','times_per_week')),
  weekdays         smallint[] CHECK (weekdays <@ ARRAY[1,2,3,4,5,6,7]::smallint[]),
  times_per_week   smallint CHECK (times_per_week BETWEEN 1 AND 7),
  target_count     int NOT NULL DEFAULT 1 CHECK (target_count > 0),  -- 1 = simple yes/no
  unit             text,                      -- for example "pages"
  starts_on        date NOT NULL,
  archived_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  CHECK (schedule_type <> 'weekdays' OR coalesce(cardinality(weekdays), 0) > 0),
  CHECK (schedule_type <> 'times_per_week' OR times_per_week IS NOT NULL)
);

CREATE TABLE habit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  habit_id    uuid NOT NULL,
  log_date    date NOT NULL,
  count       int NOT NULL DEFAULT 1 CHECK (count > 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (habit_id, log_date),
  FOREIGN KEY (user_id, habit_id) REFERENCES habits (user_id, id) ON DELETE CASCADE
);
CREATE INDEX ON habit_logs (user_id, log_date);

CREATE TABLE mood_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date    date NOT NULL,
  logged_at   timestamptz NOT NULL DEFAULT now(),
  mood        smallint NOT NULL CHECK (mood BETWEEN 1 AND 5),
  energy      smallint CHECK (energy BETWEEN 1 AND 5),
  tags        text[] NOT NULL DEFAULT '{}',
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON mood_logs (user_id, log_date);

-- ========== 8. GOALS ==========

CREATE TABLE goals (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title            text NOT NULL,
  area             text NOT NULL CHECK (area IN ('health','money','study','habits','personal')),
  notes            text,
  target_date      date,
  status           text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','paused','dropped')),
  progress_type    text NOT NULL DEFAULT 'manual'
                   CHECK (progress_type IN ('manual','milestones','savings','habit','study')),
  manual_progress  smallint NOT NULL DEFAULT 0 CHECK (manual_progress BETWEEN 0 AND 100),
  target_minutes   int CHECK (target_minutes > 0),  -- for study goals
  savings_goal_id  uuid,
  habit_id         uuid,
  subject_id       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  FOREIGN KEY (user_id, savings_goal_id) REFERENCES savings_goals (user_id, id) ON DELETE SET NULL (savings_goal_id),
  FOREIGN KEY (user_id, habit_id)        REFERENCES habits (user_id, id)        ON DELETE SET NULL (habit_id),
  FOREIGN KEY (user_id, subject_id)      REFERENCES subjects (user_id, id)      ON DELETE SET NULL (subject_id)
);

CREATE TABLE goal_milestones (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  goal_id       uuid NOT NULL,
  title         text NOT NULL,
  position      int NOT NULL DEFAULT 0,
  completed_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, goal_id) REFERENCES goals (user_id, id) ON DELETE CASCADE
);
CREATE INDEX ON goal_milestones (user_id, goal_id);

-- ========== 9. INSIGHTS AND REPORTS ==========

CREATE TABLE insights (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind          text NOT NULL,                -- trend, relationship, spending, forecast...
  subject_key   text NOT NULL,                -- for example "sleep_mood"
  period_start  date NOT NULL,
  period_end    date NOT NULL,
  title         text NOT NULL,
  body          text NOT NULL,
  evidence      jsonb NOT NULL DEFAULT '{}',  -- the numbers behind the insight
  dismissed_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start),
  UNIQUE (user_id, kind, subject_key, period_end)
);

CREATE TABLE reports (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_type   text NOT NULL CHECK (period_type IN ('week','month')),
  period_start  date NOT NULL,
  metrics       jsonb NOT NULL,
  summary       text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, period_type, period_start)
);

-- ========== 10. updated_at TRIGGERS ==========

CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.table_name FROM information_schema.columns c
    JOIN information_schema.tables b USING (table_schema, table_name)
    WHERE c.table_schema = current_schema() AND c.column_name = 'updated_at'
      AND b.table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I
                    FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END $$;

-- ========== 11. DAILY SUMMARY ==========
-- One row per user per day with any data. NULL means "not logged", not zero.
-- Habit completion RATE depends on schedules, so the backend calculates it.

CREATE VIEW daily_summary AS
WITH
sleep AS (
  SELECT user_id, log_date, round(sum(extract(epoch FROM wake_at - bed_at)) / 60)::int AS sleep_minutes
  FROM sleep_logs GROUP BY 1, 2),
water AS (
  SELECT user_id, log_date, sum(amount_ml)::int AS water_ml FROM water_logs GROUP BY 1, 2),
exercise AS (
  SELECT user_id, log_date, sum(minutes)::int AS exercise_minutes FROM exercise_logs GROUP BY 1, 2),
spend AS (
  SELECT user_id, txn_date AS log_date, sum(amount) AS spend
  FROM transactions WHERE kind = 'expense' GROUP BY 1, 2),
study AS (
  SELECT user_id, log_date, sum(minutes)::int AS study_minutes
  FROM study_sessions WHERE ended_at IS NOT NULL GROUP BY 1, 2),
habit AS (
  SELECT l.user_id, l.log_date, (count(*) FILTER (WHERE l.count >= h.target_count))::int AS habits_done
  FROM habit_logs l JOIN habits h ON h.id = l.habit_id GROUP BY 1, 2),
task AS (
  SELECT t.user_id, (t.completed_at AT TIME ZONE p.timezone)::date AS log_date, count(*)::int AS tasks_completed
  FROM tasks t JOIN profiles p ON p.user_id = t.user_id
  WHERE t.completed_at IS NOT NULL GROUP BY 1, 2),
mood AS (
  SELECT user_id, log_date, round(avg(mood), 2) AS avg_mood, round(avg(energy), 2) AS avg_energy
  FROM mood_logs GROUP BY 1, 2),
days AS (
  SELECT user_id, log_date FROM sleep    UNION SELECT user_id, log_date FROM water
  UNION SELECT user_id, log_date FROM exercise UNION SELECT user_id, log_date FROM spend
  UNION SELECT user_id, log_date FROM study    UNION SELECT user_id, log_date FROM habit
  UNION SELECT user_id, log_date FROM task     UNION SELECT user_id, log_date FROM mood)
SELECT d.user_id, d.log_date,
       sleep_minutes, water_ml, exercise_minutes, spend, study_minutes,
       habits_done, tasks_completed, avg_mood, avg_energy
FROM days d
LEFT JOIN sleep    USING (user_id, log_date)
LEFT JOIN water    USING (user_id, log_date)
LEFT JOIN exercise USING (user_id, log_date)
LEFT JOIN spend    USING (user_id, log_date)
LEFT JOIN study    USING (user_id, log_date)
LEFT JOIN habit    USING (user_id, log_date)
LEFT JOIN task     USING (user_id, log_date)
LEFT JOIN mood     USING (user_id, log_date);

COMMIT;
