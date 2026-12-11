import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password, hash) {
  const [salt, digest] = hash.split(':');
  return timingSafeEqual(Buffer.from(digest, 'hex'), scryptSync(password, salt, 64));
}
export function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try { const result = work(); db.exec('COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
export function createAccount(db, userId, type) {
  const id = Number(db.prepare('INSERT INTO accounts(user_id,type,number,iban) VALUES(?,?,?,?)').run(userId, type, randomBytes(10).toString('hex'), randomBytes(12).toString('hex')).lastInsertRowid);
  // Deliberately invalid for payment networks, recognisable as a simulated IBAN.
  db.prepare('UPDATE accounts SET number=?,iban=? WHERE id=?').run(`NX-${String(id).padStart(8,'0')}`, `DEMO-NL-NEXA-${String(id).padStart(10,'0')}`, id);
  return id;
}
export function openDatabase(filename = process.env.DB_PATH || 'data/nexabank.sqlite') {
  if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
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
    );`);
  return db;
}
export function seedDatabase(db) {
  if (db.prepare('SELECT count(*) AS n FROM users').get().n) return false;
  transaction(db, () => {
    const people = [ ['Jamie','Doe',545600,1000000], ['Alex','Morgan',620450,200000], ['Sam','Kim',171025,300000], ['Riley','Taylor',0,0], ['Casey','Parker',768000,500000], ['Avery','Admin',0,0] ];
    for (const [first,last,current,savings] of people) {
      const admin = last === 'Admin';
      const email = admin ? 'admin@nexabank.example.test' : `${first.toLowerCase()}.${last.toLowerCase()}@example.test`;
      const id = Number(db.prepare('INSERT INTO users(email,password_hash,first_name,last_name,role,phone,street,postcode,city) VALUES(?,?,?,?,?,?,?,?,?)').run(email,hashPassword(admin?'NexaAdmin!2026':'NexaDemo!2026'),first,last,admin?'admin':'customer','+31 00 000 0001','42 Example Lane','0000 AA','Demo City').lastInsertRowid);
      if (admin) continue;
      const everyday = createAccount(db,id,'current'); const saving = createAccount(db,id,'savings');
      for (const [account,target] of [[everyday,current],[saving,savings]]) {
        const now = new Date(); const records = [];
        if (target > 0) {
          if (account===everyday) {
            for(let m=5;m>=0;m--) {
              const date = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-m,1,12)).toISOString();
              records.push([245000,'Monthly salary','Lumen Studio','Income',date],[-85000,'Apartment rent','Moss Living','Housing',date],[-6420,'Weekly groceries','Willow Market','Groceries',date],[-8999,'Online purchase','Fern & Form','Shopping',date],[-139581,'Living expenses','Fictional household costs','Bills',date]);
            }
          }
          const opening = target-records.reduce((sum,r)=>sum+r[0],0);
          records.unshift([opening,'Opening balance','Fictional opening funds','Opening balance',new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-6,1,12)).toISOString()]);
          for(const [amount,name,description,category,date] of records) {
            if(amount) db.prepare('INSERT INTO transactions(account_id,amount,name,description,category,created_at) VALUES(?,?,?,?,?,?)').run(account,amount,name,description,category,date);
          }
        }
        db.prepare('UPDATE accounts SET balance=? WHERE id=?').run(target,account);
      }
    }
    db.prepare('INSERT INTO activity_logs(action,detail) VALUES(?,?)').run('database.seed','Fictional demonstration accounts initialized');
  });
  return true;
}
