import os
import sqlite3
from datetime import datetime
from typing import Any, Dict, List, Optional

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "stress.db")


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS stress_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                name TEXT NOT NULL,
                date TEXT NOT NULL,
                time_in TEXT NOT NULL,
                time_out TEXT NOT NULL,
                emotion TEXT NOT NULL,
                confidence REAL NOT NULL,
                stress_status TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def save_record(record: Dict[str, Any]) -> int:
    init_db()
    conn = get_connection()
    try:
        cursor = conn.execute(
            """
            INSERT INTO stress_records (
                user_id, name, date, time_in, time_out,
                emotion, confidence, stress_status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record.get("user_id", ""),
                record.get("name", ""),
                record.get("date", datetime.now().strftime("%Y-%m-%d")),
                record.get("time_in", datetime.now().strftime("%H:%M:%S")),
                record.get("time_out", datetime.now().strftime("%H:%M:%S")),
                record.get("emotion", "unknown"),
                float(record.get("confidence", 0)),
                record.get("stress_status", "NOT STRESSED"),
                datetime.now().isoformat(timespec="seconds"),
            ),
        )
        conn.commit()
        return int(cursor.lastrowid)
    finally:
        conn.close()


def get_history(limit: int = 50) -> List[Dict[str, Any]]:
    init_db()
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT user_id, name, date, time_in, time_out,
                   emotion, confidence, stress_status
            FROM stress_records
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def get_latest_record() -> Optional[Dict[str, Any]]:
    init_db()
    conn = get_connection()
    try:
        row = conn.execute(
            """
            SELECT user_id, name, date, time_in, time_out,
                   emotion, confidence, stress_status
            FROM stress_records
            ORDER BY id DESC
            LIMIT 1
            """
        ).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()
# import sqlite3

# def connect_db():
#     return sqlite3.connect("stress.db")


# def create_table():
#     conn = connect_db()
#     cursor = conn.cursor()

#     cursor.execute("""
#     CREATE TABLE IF NOT EXISTS stress_log (
#         id INTEGER PRIMARY KEY AUTOINCREMENT,
#         timestamp TEXT,
#         user_id TEXT,
#         user_name TEXT,
#         emotion TEXT,
#         confidence REAL,
#         stress_level INTEGER
#     )
#     """)

#     conn.commit()
#     conn.close()