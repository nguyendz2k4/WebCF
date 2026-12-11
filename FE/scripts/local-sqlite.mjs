import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const version = () => randomBytes(8).toString('base64');
export const databasePath = () => resolve(process.env.AURA_DB_PATH || '.data/aura.sqlite');
export function initialize(db) {
  db.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
}

let connection;
export function database() {
  if (!connection) {
    const file = databasePath();
    if (!existsSync(file)) throw new Error('Import or initialize the Aura database first');
    const db = new DatabaseSync(file);
    try {
      if (db.prepare('PRAGMA user_version').get().user_version !== 1) throw new Error('Unsupported database schema');
      db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL');
      connection = db;
    } catch (error) { db.close(); throw error; }
  }
  return connection;
}

export const run = (sql, ...args) => database().prepare(sql).run(...args);
const bind = value => typeof value === 'boolean' ? Number(value) : value ?? null;

// Only server-defined table and field names reach these helpers.
function identifier(name) {
  if (!/^[a-z][a-z0-9_]*$/i.test(name)) throw new Error('Invalid database identifier');
  return '[' + name + ']';
}
export function insert(table, values) {
  const keys = Object.keys(values);
  run('INSERT INTO ' + identifier(table) + ' (' + keys.map(identifier) + ') VALUES (' + keys.map(() => '?') + ')', ...Object.values(values).map(bind));
}
