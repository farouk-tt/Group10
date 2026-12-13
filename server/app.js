import { fileURLToPath } from 'node:url';
import express from 'express';
import { config } from './config.js';
import { createAdminController } from './controllers/admin.js';
import { createAuthController } from './controllers/auth.js';
import { createBankingController } from './controllers/banking.js';
import { createProfileController } from './controllers/profile.js';
import { createQueries } from './database/queries.js';
import { openDatabase, seedDatabase } from './db.js';
import { createAuthMiddleware } from './middleware/auth.js';
import {
  errorHandler,
  requestLogger,
  securityHeaders,
  validateJsonBody,
} from './middleware/http.js';
import { registerRoutes } from './routes.js';
import { createSessionService } from './services/sessions.js';

/** Builds an independent app/database pair so tests never touch ordinary demo data. */
export function createApp({ filename, seed = true, requestLogging = config.requestLogging } = {}) {
  const db = openDatabase(filename);
  if (seed) seedDatabase(db);
  const app = express();
  app.disable('x-powered-by');
  if (requestLogging) app.use(requestLogger);
  app.use(securityHeaders);
  app.use(express.json({ limit: '20kb' }));
  app.use('/api', validateJsonBody);
  const queries = createQueries(db);
  const sessions = createSessionService(db, queries.userById);
  const context = { db, ...queries, ...sessions };
  registerRoutes(
    app,
    {
      authController: createAuthController(context),
      bankingController: createBankingController(context),
      profileController: createProfileController(context),
      adminController: createAdminController(context),
    },
    createAuthMiddleware(db, queries.userById),
  );
  app.use('/api', (req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
  // Serve only the frontend and preserved design assets, never database/config files.
  app.use(
    '/design',
    express.static(fileURLToPath(new URL('../design/', import.meta.url)), { dotfiles: 'deny' }),
  );
  app.use(express.static(fileURLToPath(new URL('../public/', import.meta.url))));
  app.use((req, res) => res.status(404).send('Page not found.'));
  app.use(errorHandler);
  return { app, db };
}
