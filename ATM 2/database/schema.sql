-- ATM CashVision SQLite database schema
-- The Flask app creates database/atm.db automatically on startup.

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (email)
);

CREATE TABLE IF NOT EXISTS admin (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (email)
);

CREATE TABLE IF NOT EXISTS atm_data (
    atm_id TEXT PRIMARY KEY,
    location TEXT,
    current_cash INTEGER NOT NULL DEFAULT 0,
    prediction INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'OK'
);

INSERT OR IGNORE INTO admin (email, password) VALUES ('admin@gmail.com', 'admin');
