import { createHash, randomBytes } from 'node:crypto';
import { config, DAY_SECONDS, SESSION_COOKIE } from '../config.js';

export const digest = (value) => createHash('sha256').update(value).digest('hex');

/** Creates persistent hashed sessions; only the random cookie reaches the browser. */
export function createSessionService(db, userById) {
  function createSession(res, id, remember = false) {
    const token = randomBytes(32).toString('hex'),
      csrf = randomBytes(24).toString('hex');
    const seconds = remember ? 7 * DAY_SECONDS : DAY_SECONDS;
    db.prepare('DELETE FROM sessions WHERE expires_at<?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(
      digest(token),
      id,
      csrf,
      Date.now() + seconds * 1000,
    );
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.secureCookies,
      maxAge: seconds * 1000,
      path: '/',
    });
    return { user: userById(id), csrf };
  }
  return { createSession };
}
