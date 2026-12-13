// Stable entry point retained for existing tests and local database scripts.
export { openDatabase, transaction, createAccount } from './database/connection.js';
export { seedDatabase } from './database/seed.js';
export { hashPassword, verifyPassword } from './services/passwords.js';
