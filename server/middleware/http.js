export const requestLogger = (req, res, next) => {
  const started = performance.now();
  res.on('finish', () =>
    console.info(
      `${req.method} ${req.path} ${res.statusCode} ${Math.round(performance.now() - started)}ms`,
    ),
  );
  next();
};

export const securityHeaders = (req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  });
  if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('origin');
    if (origin && origin !== `${req.protocol}://${req.get('host')}`)
      return res.status(403).json({ error: 'Cross-origin requests are not allowed.' });
    if (!req.is('application/json'))
      return res.status(415).json({ error: 'Use application/json.' });
  }
  next();
};

export const validateJsonBody = (req, res, next) => {
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))
  )
    return res.status(400).json({ error: 'Send a JSON object with the required fields.' });
  next();
};

// Express requires four arguments to recognize centralized error middleware.
export const errorHandler = (error, req, res, next) => {
  const code = error.status || 500;
  if (code >= 500) console.error(error);
  res.status(code).json({
    error:
      code >= 500
        ? 'The simulation could not complete this request. Please try again.'
        : error.message,
  });
};
