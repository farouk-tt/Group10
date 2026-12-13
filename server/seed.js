import { openDatabase, seedDatabase } from './db.js';
const reset = process.argv.includes('--reset');
// Reset must name its target explicitly so ordinary startup cannot erase lab data.
if (reset && !process.env.DB_PATH)
  throw new Error(
    'Set DB_PATH explicitly to the database you intend to reset. Stop its server first.',
  );
const db = openDatabase();
try {
  console.log(
    seedDatabase(db, { reset })
      ? 'Fictional NexaBank data initialized.'
      : 'Database already initialized; existing data preserved.',
  );
} finally {
  db.close();
}
