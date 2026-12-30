"""Initial schema: database/schema.sql, applied exactly as written.

Revision ID: 0001
Revises:
Create Date: 2026-12-30
"""

import re
from pathlib import Path

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

SCHEMA_FILE = Path(__file__).resolve().parents[3] / "database" / "schema.sql"


def _schema_sql() -> str:
    sql = SCHEMA_FILE.read_text(encoding="utf-8")
    # Alembic already wraps the migration in a transaction, so drop the file's
    # own BEGIN; / COMMIT; lines. Everything else runs unchanged.
    return re.sub(r"^\s*(BEGIN|COMMIT);\s*$", "", sql, flags=re.MULTILINE | re.IGNORECASE)


def _run_raw(sql: str) -> None:
    # Use the psycopg cursor directly with no parameters, so "%I" inside the
    # schema's format() call is not treated as a query placeholder.
    dbapi_conn = op.get_bind().connection.dbapi_connection
    assert dbapi_conn is not None
    with dbapi_conn.cursor() as cur:
        cur.execute(sql)


def upgrade() -> None:
    _run_raw(_schema_sql())


def downgrade() -> None:
    _run_raw(
        """
        DROP VIEW IF EXISTS daily_summary;
        DROP TABLE IF EXISTS reports, insights, goal_milestones, goals, mood_logs, habit_logs,
            habits, study_sessions, subjects, reminders, tasks, savings_contributions,
            savings_goals, budgets, transactions, recurring_rules, categories, weight_logs,
            exercise_logs, water_logs, sleep_logs, profiles, login_attempts,
            password_reset_tokens, sessions, users CASCADE;
        DROP FUNCTION IF EXISTS set_updated_at();
        """
    )
