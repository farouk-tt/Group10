import { LOGIN_ATTEMPT_LIMIT, LOGIN_WINDOW_MS, SESSION_COOKIE } from '../config.js';
import { digest } from '../services/sessions.js';

export function createAuthMiddleware(db, userById) {
  // Cookies restore identity; authenticated writes also require the session CSRF token.
  function auth(req, res, next) {
    const token = req.headers.cookie
      ?.split(';')
      .map((x) => x.trim())
      .find((x) => x.startsWith(SESSION_COOKIE + '='))
      ?.slice(SESSION_COOKIE.length + 1);
    const sessionRecord =
      token &&
      db
        .prepare('SELECT * FROM sessions WHERE token_hash=? AND expires_at>?')
        .get(digest(token), Date.now());
    if (!sessionRecord) return res.status(401).json({ error: 'Please sign in to continue.' });
    const user = userById(sessionRecord.user_id);
    if (user.status !== 'Active')
      return res.status(403).json({
        error: 'Your fictional customer profile is suspended. Contact the lab administrator.',
      });
    if (!['GET', 'HEAD'].includes(req.method) && req.get('x-csrf-token') !== sessionRecord.csrf)
      return res.status(403).json({ error: 'Session verification failed. Reload and try again.' });
    req.user = user;
    req.session = sessionRecord;
    next();
  }
  const admin = (req, res, next) =>
    req.user.role === 'admin'
      ? next()
      : res.status(403).json({ error: 'Administrator access required.' });
  // Throttling belongs to each application instance, including isolated test servers.
  const attempts = new Map();
  function throttle(req, res, next) {
    const ipAddress = req.ip,
      now = Date.now();
    for (const [expiredAddress, attempt] of attempts)
      if (attempt.until < now) attempts.delete(expiredAddress);
    const record = attempts.get(ipAddress) || { n: 0, until: now + LOGIN_WINDOW_MS };
    attempts.set(ipAddress, record);
    if (++record.n > LOGIN_ATTEMPT_LIMIT)
      return res.status(429).json({ error: 'Too many attempts. Try again in one minute.' });
    next();
  }
  return { auth, admin, throttle };
}
