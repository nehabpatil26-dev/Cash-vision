import os
import sqlite3


BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATABASE_DIR = os.path.join(BASE_DIR, 'database')
DATABASE_PATH = os.path.join(DATABASE_DIR, 'atm.db')


def _initialize_database(db):
    db.executescript('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS admin (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS atm_data (
            atm_id TEXT PRIMARY KEY,
            location TEXT,
            current_cash INTEGER NOT NULL DEFAULT 0,
            prediction INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'OK'
        );

        INSERT OR IGNORE INTO admin (email, password)
        VALUES ('admin@gmail.com', 'admin');
    ''')
    db.commit()


def get_db():
    os.makedirs(DATABASE_DIR, exist_ok=True)
    db = sqlite3.connect(DATABASE_PATH)
    db.row_factory = sqlite3.Row
    _initialize_database(db)
    return db


def execute_query(db, query, params=(), fetchone=False, fetchall=False):
    """Execute a query using the given connection.

    - For SELECT queries: set `fetchone=True` or `fetchall=True` to return rows (dicts).
    - For non-SELECT queries: the function will commit and return the last inserted id.
    """
    cursor = db.cursor()
    try:
        cursor.execute(query.replace('%s', '?'), params)
        if fetchone:
            return cursor.fetchone()
        if fetchall:
            return cursor.fetchall()
        # non-select: commit and return lastrowid
        db.commit()
        return cursor.lastrowid
    finally:
        cursor.close()
