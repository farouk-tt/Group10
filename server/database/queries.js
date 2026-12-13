import { dateFilter, fail, text } from '../validation.js';

export const PUBLIC_USER_FIELDS =
  'id,email,first_name,last_name,role,status,phone,street,postcode,city,country,avatar,notifications,summary,created_at';

export function createQueries(db) {
  const userById = (id) => db.prepare(`SELECT ${PUBLIC_USER_FIELDS} FROM users WHERE id=?`).get(id);
  const log = (id, action, detail = '') =>
    db
      .prepare('INSERT INTO activity_logs(user_id,action,detail) VALUES(?,?,?)')
      .run(id, action, detail);
  function getTransactions(userId, query, includeAllCustomers = false) {
    const conditions = includeAllCustomers ? [] : ['a.user_id=?'],
      params = includeAllCustomers ? [] : [userId];
    if (query.account) {
      conditions.push('a.id=?');
      params.push(text(query.account, 'account', 20));
    }
    if (query.search) {
      conditions.push('(t.name LIKE ? OR t.description LIKE ? OR a.number LIKE ?)');
      const term = `%${text(query.search, 'search', 120)}%`;
      params.push(term, term, term);
    }
    if (query.category) {
      conditions.push('t.category=?');
      params.push(text(query.category, 'category', 40));
    }
    if (query.direction === 'in') conditions.push('t.amount>0');
    if (query.direction === 'out') conditions.push('t.amount<0');
    if (query.status) {
      conditions.push('t.status=?');
      params.push(text(query.status, 'status', 20));
    }
    const fromDate = dateFilter(query.from),
      toDate = dateFilter(query.to);
    if (fromDate && toDate && fromDate > toDate)
      fail(400, 'The start date must be before the end date.');
    if (fromDate) {
      conditions.push('substr(t.created_at,1,10)>=?');
      params.push(fromDate);
    }
    if (toDate) {
      conditions.push('substr(t.created_at,1,10)<=?');
      params.push(toDate);
    }
    return db
      .prepare(
        `SELECT t.*,a.number,a.iban,u.first_name||' '||u.last_name AS customer FROM transactions t JOIN accounts a ON a.id=t.account_id JOIN users u ON u.id=a.user_id ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''} ORDER BY t.created_at DESC,t.id DESC`,
      )
      .all(...params);
  }
  return { userById, log, getTransactions };
}
