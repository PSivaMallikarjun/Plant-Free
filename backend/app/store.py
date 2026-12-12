import sqlite3
import threading
from datetime import datetime, timezone

DB_PATH = "plantfree.db"
_lock = threading.Lock()


def _conn():
    c = sqlite3.connect(DB_PATH, check_same_thread=False)
    c.row_factory = sqlite3.Row
    return c


def init_db():
    with _lock, _conn() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS plantings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            species TEXT NOT NULL,
            lat REAL NOT NULL,
            lon REAL NOT NULL,
            planted_year INTEGER NOT NULL,
            planter_name TEXT,
            contact TEXT,
            status TEXT DEFAULT 'alive',
            created_at TEXT
        );
        CREATE TABLE IF NOT EXISTS status_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            planting_id INTEGER NOT NULL,
            status TEXT NOT NULL,
            note TEXT,
            at TEXT
        );
        """)


def execute(sql, params=()):
    with _lock, _conn() as c:
        cur = c.execute(sql, params)
        rows = [dict(r) for r in cur.fetchall()] if cur.description else []
        return cur.lastrowid, rows


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
