import { SESSION_COOKIE } from '../config.js';
import { createAccount, transaction } from '../database/connection.js';
import { hashPassword, verifyPassword } from '../services/passwords.js';
import { credential, email, fail, password, text } from '../validation.js';

export function createAuthController({ db, userById, log, createSession }) {
  return {
    health: (req, res) => res.json({ ok: true, simulation: true }),
    register: (req, res) => {
      const body = req.body,
        emailAddress = email(body.email),
        passwordValue = password(body.password);
      if (passwordValue !== body.confirmPassword) fail(400, 'Passwords do not match.');
      if (body.consent !== true) fail(400, 'Acknowledge the fictional simulation.');
      const firstName = text(body.first_name, 'first name', 60),
        lastName = text(body.last_name, 'last name', 60);
      if (db.prepare('SELECT id FROM users WHERE email=?').get(emailAddress))
        fail(409, 'This email already has a fictional account.');
      const id = transaction(db, () => {
        const customerId = Number(
          db
            .prepare('INSERT INTO users(email,password_hash,first_name,last_name) VALUES(?,?,?,?)')
            .run(emailAddress, hashPassword(passwordValue), firstName, lastName).lastInsertRowid,
        );
        createAccount(db, customerId, 'current');
        createAccount(db, customerId, 'savings');
        log(customerId, 'customer.register', 'Zero-balance fictional accounts created');
        return customerId;
      });
      res.status(201).json(createSession(res, id));
    },
    login: (req, res) => {
      const emailAddress = email(req.body.email),
        passwordValue = credential(req.body.password);
      const user = db.prepare('SELECT * FROM users WHERE email=?').get(emailAddress);
      if (!user || !verifyPassword(passwordValue, user.password_hash))
        fail(401, 'Email or password is incorrect.');
      if (user.status !== 'Active') fail(403, 'This fictional customer profile is suspended.');
      log(user.id, 'auth.login');
      res.json(createSession(res, user.id, req.body.remember === true));
    },
    currentSession: (req, res) => res.json({ user: req.user, csrf: req.session.csrf }),
    logout: (req, res) => {
      db.prepare('DELETE FROM sessions WHERE token_hash=?').run(req.session.token_hash);
      res.clearCookie(SESSION_COOKIE, { path: '/' });
      log(req.user.id, 'auth.logout');
      res.json({ ok: true });
    },
  };
}
