import { getDashboard } from '../services/dashboard.js';
import { executeTransfer } from '../services/transfers.js';
import { fail } from '../validation.js';

export function createBankingController({ db, getTransactions }) {
  return {
    accounts: (req, res) =>
      res.json(db.prepare('SELECT * FROM accounts WHERE user_id=? ORDER BY id').all(req.user.id)),
    account: (req, res) => {
      const account = db
        .prepare('SELECT * FROM accounts WHERE id=? AND user_id=?')
        .get(req.params.id, req.user.id);
      if (!account) fail(404, 'Fictional account not found.');
      res.json(account);
    },
    recipients: (req, res) =>
      res.json(
        db
          .prepare(
            `SELECT a.id,a.type,a.iban,a.number,u.first_name||' '||u.last_name AS name,a.user_id FROM accounts a JOIN users u ON u.id=a.user_id WHERE a.status='Active' AND u.status='Active' ORDER BY u.first_name,a.id`,
          )
          .all(),
      ),
    transactions: (req, res) => res.json(getTransactions(req.user.id, req.query)),
    transaction: (req, res) => {
      const transactionRecord = db
        .prepare(
          `SELECT t.*,a.number,a.iban FROM transactions t JOIN accounts a ON a.id=t.account_id WHERE t.id=? AND (a.user_id=? OR ?='admin')`,
        )
        .get(req.params.id, req.user.id, req.user.role);
      if (!transactionRecord) fail(404, 'Transaction not found.');
      res.json(transactionRecord);
    },
    dashboard: (req, res) => res.json(getDashboard(db, req.user.id)),
    transfer: (req, res) => {
      const result = executeTransfer(db, req.user, req.body);
      res.status(result.replayed ? 200 : 201).json(result);
    },
  };
}
