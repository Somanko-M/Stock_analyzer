import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = resolve(__dirname, 'market-lens.db');
const schemaPath = resolve(__dirname, 'schema.sql');

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

// Schema apply karo agar tables nahi bani hain
const schema = readFileSync(schemaPath, 'utf8');
db.exec(schema);

export default db;