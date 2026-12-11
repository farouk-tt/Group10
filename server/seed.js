import { openDatabase, seedDatabase } from './db.js';
const db = openDatabase();
console.log(seedDatabase(db) ? 'Fictional NexaBank data initialized.' : 'Database already initialized; existing data preserved.');
db.close();
