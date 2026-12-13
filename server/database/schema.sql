PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','admin')),
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Suspended')),
      phone TEXT NOT NULL DEFAULT '', street TEXT NOT NULL DEFAULT '', postcode TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT 'Netherlands',
      avatar TEXT NOT NULL DEFAULT 'sage', notifications INTEGER NOT NULL DEFAULT 1,
      summary INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      type TEXT NOT NULL CHECK(type IN ('current','savings')), number TEXT NOT NULL UNIQUE, iban TEXT NOT NULL UNIQUE,
      balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0),
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Frozen')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS transfers (
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      from_account INTEGER NOT NULL REFERENCES accounts(id), to_account INTEGER NOT NULL REFERENCES accounts(id),
      amount INTEGER NOT NULL CHECK(amount>0), description TEXT NOT NULL,
      idempotency_key TEXT NOT NULL, created_at TEXT NOT NULL,
      UNIQUE(user_id,idempotency_key), CHECK(from_account<>to_account)
    );
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id),
      transfer_id INTEGER REFERENCES transfers(id), amount INTEGER NOT NULL CHECK(amount<>0),
      name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Completed', created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS transactions_account_date ON transactions(account_id,created_at);
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      csrf TEXT NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

