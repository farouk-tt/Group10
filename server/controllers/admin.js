import { createAccount, transaction } from '../database/connection.js';
import { PUBLIC_USER_FIELDS } from '../database/queries.js';
import { fail, text } from '../validation.js';

export function createAdminController({ db, userById, log, getTransactions }) {
  return {
    overview: (req, res) =>
      res.json({
        customers: db.prepare("SELECT count(*) n FROM users WHERE role='customer'").get().n,
        accounts: db.prepare("SELECT count(*) n FROM accounts WHERE status='Active'").get().n,
        transfers: db.prepare('SELECT count(*) n FROM transfers').get().n,
      }),
    customers: (req, res) => {
      let rows = db
        .prepare(
          `SELECT ${PUBLIC_USER_FIELDS.split(',')
            .map((f) => 'u.' + f)
            .join(
              ',',
            )},COALESCE((SELECT sum(balance) FROM accounts WHERE user_id=u.id),0) AS balance FROM users u WHERE role='customer' ORDER BY id`,
        )
        .all();
      if (req.query.search) {
        const searchTerm = text(req.query.search, 'search', 120).toLowerCase();
        rows = rows.filter((customer) =>
          `${customer.id} ${customer.first_name} ${customer.last_name} ${customer.email}`
            .toLowerCase()
            .includes(searchTerm),
        );
      }
      if (req.query.status) rows = rows.filter((customer) => customer.status === req.query.status);
      res.json(rows);
    },
    updateCustomer: (req, res) => {
      const status = req.body.status;
      if (!['Active', 'Suspended'].includes(status)) fail(400, 'Choose a valid customer status.');
      const customer = userById(req.params.id);
      if (!customer || customer.role !== 'customer') fail(404, 'Customer not found.');
      transaction(db, () => {
        db.prepare('UPDATE users SET status=? WHERE id=?').run(status, customer.id);
        if (status === 'Suspended')
          db.prepare('DELETE FROM sessions WHERE user_id=?').run(customer.id);
        log(req.user.id, 'admin.customer_status', `Customer ${customer.id}: ${status}`);
      });
      res.json(userById(customer.id));
    },
    accounts: (req, res) =>
      res.json(
        db
          .prepare(
            "SELECT a.*,u.first_name||' '||u.last_name AS customer FROM accounts a JOIN users u ON u.id=a.user_id ORDER BY a.id",
          )
          .all(),
      ),
    createAccount: (req, res) => {
      const customer = userById(Number(req.body.user_id)),
        type = req.body.type;
      if (!customer || customer.role !== 'customer') fail(400, 'Select a customer.');
      if (!['current', 'savings'].includes(type)) fail(400, 'Choose a current or savings account.');
      const id = transaction(db, () => {
        const id = createAccount(db, customer.id, type);
        log(req.user.id, 'admin.account_created', `Account ${id} for customer ${customer.id}`);
        return id;
      });
      res.status(201).json(db.prepare('SELECT * FROM accounts WHERE id=?').get(id));
    },
    updateAccount: (req, res) => {
      if (!['Active', 'Frozen'].includes(req.body.status))
        fail(400, 'Choose a valid account status.');
      const result = db
        .prepare('UPDATE accounts SET status=? WHERE id=?')
        .run(req.body.status, req.params.id);
      if (!result.changes) fail(404, 'Account not found.');
      log(req.user.id, 'admin.account_status', `Account ${req.params.id}: ${req.body.status}`);
      res.json({ ok: true });
    },
    transactions: (req, res) => res.json(getTransactions(req.user.id, req.query, true)),
    logs: (req, res) =>
      res.json(
        db
          .prepare(
            "SELECT l.*,u.first_name||' '||u.last_name AS actor FROM activity_logs l LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 200",
          )
          .all(),
      ),
  };
}
