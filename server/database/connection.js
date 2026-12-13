import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

/** Run synchronous ledger changes as one write transaction; failed work rolls back. */
export function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function createAccount(db, userId, type) {
  const id = Number(
    db
      .prepare('INSERT INTO accounts(user_id,type,number,iban) VALUES(?,?,?,?)')
      .run(userId, type, randomBytes(10).toString('hex'), randomBytes(12).toString('hex'))
      .lastInsertRowid,
  );
  // Deliberately invalid for payment networks, recognisable as a simulated IBAN.
  db.prepare('UPDATE accounts SET number=?,iban=? WHERE id=?').run(
    `NX-${String(id).padStart(8, '0')}`,
    `DEMO-NL-NEXA-${String(id).padStart(10, '0')}`,
    id,
  );
  return id;
}

export function openDatabase(filename = config.databasePath) {
  if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(schema);
  return db;
}
