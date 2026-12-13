import { HISTORY_MONTHS } from '../config.js';

// Income/spending exclude transfers; balances are reconstructed from the ledger.
export function getDashboard(db, userId) {
  const accounts = db.prepare('SELECT * FROM accounts WHERE user_id=?').all(userId);
  const rows = db
    .prepare(
      'SELECT t.* FROM transactions t JOIN accounts a ON a.id=t.account_id WHERE a.user_id=? ORDER BY t.created_at,t.id',
    )
    .all(userId);
  const month = new Date().toISOString().slice(0, 7),
    current = rows.filter(
      (t) =>
        t.created_at.startsWith(month) && !['Transfers', 'Opening balance'].includes(t.category),
    );
  const total = accounts.reduce((s, a) => s + a.balance, 0);
  const trend = Array.from({ length: HISTORY_MONTHS }, (_, i) => {
    const now = new Date(),
      start = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (HISTORY_MONTHS - 1) + i, 1),
      );
    const end = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1),
    ).toISOString();
    return {
      month: start.toISOString().slice(0, 7),
      balance: rows.filter((t) => t.created_at < end).reduce((s, t) => s + t.amount, 0),
    };
  });
  const spending = {};
  for (const t of current)
    if (t.amount < 0) spending[t.category] = (spending[t.category] || 0) - t.amount;
  return {
    total,
    income: current.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0),
    expenses: current.filter((t) => t.amount < 0).reduce((s, t) => s - t.amount, 0),
    trend,
    spending,
    recent: rows.slice(-5).reverse(),
    accounts,
  };
}
