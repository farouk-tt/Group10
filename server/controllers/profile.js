import { transaction } from '../database/connection.js';
import { hashPassword, verifyPassword } from '../services/passwords.js';
import { credential, email, fail, password, text } from '../validation.js';

export function createProfileController({ db, userById, log, createSession }) {
  return {
    read: (req, res) => res.json(req.user),
    update: (req, res) => {
      const body = req.body,
        emailAddress = email(body.email),
        firstName = text(body.first_name, 'first name', 60),
        lastName = text(body.last_name, 'last name', 60);
      const existingUser = db
        .prepare('SELECT id FROM users WHERE email=? AND id<>?')
        .get(emailAddress, req.user.id);
      if (existingUser) fail(409, 'This email is already in use.');
      const contactDetails = ['phone', 'street', 'postcode', 'city', 'country'].map((k) =>
        text(body[k] ?? '', k, 120, false),
      );
      const avatar = ['sage', 'sand', 'slate'].includes(body.avatar)
        ? body.avatar
        : req.user.avatar;
      db.prepare(
        'UPDATE users SET email=?,first_name=?,last_name=?,phone=?,street=?,postcode=?,city=?,country=?,avatar=?,notifications=?,summary=? WHERE id=?',
      ).run(
        emailAddress,
        firstName,
        lastName,
        ...contactDetails,
        avatar,
        body.notifications === false ? 0 : 1,
        body.summary === false ? 0 : 1,
        req.user.id,
      );
      log(req.user.id, 'profile.update');
      res.json(userById(req.user.id));
    },
    changePassword: (req, res) => {
      const body = req.body,
        newPassword = password(body.password),
        currentPassword = credential(body.currentPassword, 'current password');
      if (newPassword !== body.confirmPassword) fail(400, 'Passwords do not match.');
      const user = db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
      if (!verifyPassword(currentPassword, user.password_hash))
        fail(400, 'Current password is incorrect.');
      transaction(db, () => {
        db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(
          hashPassword(newPassword),
          req.user.id,
        );
        db.prepare('DELETE FROM sessions WHERE user_id=?').run(req.user.id);
        log(req.user.id, 'auth.password_changed');
      });
      res.json(createSession(res, req.user.id));
    },
  };
}
