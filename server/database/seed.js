import { hashPassword } from '../services/passwords.js';
import { createAccount, transaction } from './connection.js';

export function seedDatabase(db, { reset = false } = {}) {
  if (!reset && db.prepare('SELECT count(*) AS n FROM users').get().n) return false;
  transaction(db, () => {
    if (reset)
      db.exec(
        'DELETE FROM sessions; DELETE FROM activity_logs; DELETE FROM transactions; DELETE FROM transfers; DELETE FROM accounts; DELETE FROM users;',
      );
    const people = [
      ['Jamie', 'Doe', 545600, 1000000],
      ['Alex', 'Morgan', 620450, 200000],
      ['Sam', 'Kim', 171025, 300000],
      ['Riley', 'Taylor', 0, 0],
      ['Casey', 'Parker', 768000, 500000],
      ['Avery', 'Admin', 0, 0],
    ];
    for (const [first, last, current, savings] of people) {
      const admin = last === 'Admin';
      const email = admin
        ? 'admin@nexabank.example.test'
        : `${first.toLowerCase()}.${last.toLowerCase()}@example.test`;
      const id = Number(
        db
          .prepare(
            'INSERT INTO users(email,password_hash,first_name,last_name,role,phone,street,postcode,city) VALUES(?,?,?,?,?,?,?,?,?)',
          )
          .run(
            email,
            hashPassword(admin ? 'NexaAdmin!2026' : 'NexaDemo!2026'),
            first,
            last,
            admin ? 'admin' : 'customer',
            '+31 00 000 0001',
            '42 Example Lane',
            '0000 AA',
            'Demo City',
          ).lastInsertRowid,
      );
      if (admin) continue;
      const everyday = createAccount(db, id, 'current');
      const saving = createAccount(db, id, 'savings');
      for (const [account, target] of [
        [everyday, current],
        [saving, savings],
      ]) {
        const now = new Date();
        const records = [];
        if (target > 0) {
          if (account === everyday) {
            for (let m = 5; m >= 0; m--) {
              const date = new Date(
                Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1, 12),
              ).toISOString();
              records.push(
                [245000, 'Monthly salary', 'Lumen Studio', 'Income', date],
                [-85000, 'Apartment rent', 'Moss Living', 'Housing', date],
                [-6420, 'Weekly groceries', 'Willow Market', 'Groceries', date],
                [-8999, 'Online purchase', 'Fern & Form', 'Shopping', date],
                [-139581, 'Living expenses', 'Fictional household costs', 'Bills', date],
              );
            }
          }
          const opening = target - records.reduce((sum, r) => sum + r[0], 0);
          // Opening funds make every seeded account reconcile with its full ledger.
          records.unshift([
            opening,
            'Opening balance',
            'Fictional opening funds',
            'Opening balance',
            new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6, 1, 12)).toISOString(),
          ]);
          for (const [amount, name, description, category, date] of records) {
            if (amount)
              db.prepare(
                'INSERT INTO transactions(account_id,amount,name,description,category,created_at) VALUES(?,?,?,?,?,?)',
              ).run(account, amount, name, description, category, date);
          }
        }
        db.prepare('UPDATE accounts SET balance=? WHERE id=?').run(target, account);
      }
    }
    db.prepare('INSERT INTO activity_logs(action,detail) VALUES(?,?)').run(
      'database.seed',
      'Fictional demonstration accounts initialized',
    );
  });
  return true;
}
