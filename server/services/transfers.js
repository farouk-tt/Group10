import { MAX_TRANSFER_CENTS } from '../config.js';
import { transaction } from '../database/connection.js';
import { fail, text } from '../validation.js';

// Ownership, idempotency, balances and paired ledger entries share one transaction.
export function executeTransfer(db, user, details) {
  const fromAccountId = Number(details.from_account),
    toAccountId = Number(details.to_account),
    amount = details.amount;
  if (
    !Number.isSafeInteger(fromAccountId) ||
    !Number.isSafeInteger(toAccountId) ||
    fromAccountId === toAccountId
  )
    fail(400, 'Choose two different fictional accounts.');
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_TRANSFER_CENTS)
    fail(400, 'Enter an amount between €0.01 and €1,000,000.00 in integer cents.');
  const description = text(details.description ?? '', 'description', 140, false),
    idempotencyKey = text(details.idempotency_key, 'transfer reference', 100);
  return transaction(db, () => {
    const previousTransfer = db
      .prepare('SELECT * FROM transfers WHERE user_id=? AND idempotency_key=?')
      .get(user.id, idempotencyKey);
    if (previousTransfer) {
      if (
        previousTransfer.from_account !== fromAccountId ||
        previousTransfer.to_account !== toAccountId ||
        previousTransfer.amount !== amount ||
        previousTransfer.description !== description
      )
        fail(409, 'This transfer reference has already been used with different details.');
      return { ...previousTransfer, replayed: true };
    }
    const sourceAccount = db
      .prepare('SELECT * FROM accounts WHERE id=? AND user_id=?')
      .get(fromAccountId, user.id);
    const targetAccount = db
      .prepare(
        `SELECT a.*,u.status AS customer_status FROM accounts a JOIN users u ON u.id=a.user_id WHERE a.id=?`,
      )
      .get(toAccountId);
    if (!sourceAccount || !targetAccount) fail(404, 'Fictional account not found.');
    if (
      sourceAccount.status !== 'Active' ||
      targetAccount.status !== 'Active' ||
      targetAccount.customer_status !== 'Active'
    )
      fail(409, 'Both fictional accounts must be active.');
    if (sourceAccount.balance < amount) fail(422, 'Insufficient available balance.');
    const timestamp = new Date().toISOString();
    const transferId = Number(
      db
        .prepare(
          'INSERT INTO transfers(user_id,from_account,to_account,amount,description,idempotency_key,created_at) VALUES(?,?,?,?,?,?,?)',
        )
        .run(user.id, fromAccountId, toAccountId, amount, description, idempotencyKey, timestamp)
        .lastInsertRowid,
    );
    db.prepare('UPDATE accounts SET balance=balance-? WHERE id=?').run(amount, fromAccountId);
    db.prepare('UPDATE accounts SET balance=balance+? WHERE id=?').run(amount, toAccountId);
    const recipient = db
      .prepare('SELECT first_name,last_name FROM users WHERE id=?')
      .get(targetAccount.user_id);
    const insertTransaction = db.prepare(
      "INSERT INTO transactions(account_id,transfer_id,amount,name,description,category,created_at) VALUES(?,?,?,?,?,'Transfers',?)",
    );
    insertTransaction.run(
      fromAccountId,
      transferId,
      -amount,
      `${recipient.first_name} ${recipient.last_name}`,
      description,
      timestamp,
    );
    insertTransaction.run(
      toAccountId,
      transferId,
      amount,
      `${user.first_name} ${user.last_name}`,
      description,
      timestamp,
    );
    db.prepare('INSERT INTO activity_logs(user_id,action,detail) VALUES(?,?,?)').run(
      user.id,
      'transfer.complete',
      `Transfer NX-T${transferId}: ${amount} fictional cents`,
    );
    return db.prepare('SELECT * FROM transfers WHERE id=?').get(transferId);
  });
}
