import { DatabaseSync } from 'node:sqlite';
import { closeSync, linkSync, openSync, unlinkSync, writeSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const identifier = name => '"' + name.replaceAll('"', '""') + '"';
function literal(value) {
  if (value == null) return 'NULL';
  if (typeof value === 'bigint' || typeof value === 'number') return String(value);
  if (value instanceof Uint8Array) return "X'" + Buffer.from(value).toString('hex') + "'";
  if (/[\0\r\n]/.test(value)) return "CAST(X'" + Buffer.from(value).toString('hex') + "' AS TEXT)";
  return "'" + value.replaceAll("'", "''") + "'";
}

// Produce a data-only import for a fresh migrated D1 database. Never overwrite a dump.
export function exportD1(source, destination) {
  const ownConnection = typeof source === 'string';
  const db = ownConnection ? new DatabaseSync(source, {readOnly:true}) : source;
  const stage = destination + '.' + randomUUID() + '.tmp';
  let fd;
  try {
    if (ownConnection) db.exec('BEGIN');
    if (db.prepare('PRAGMA user_version').get().user_version !== 1 ||
        db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
        db.prepare('PRAGMA foreign_key_check').get()) throw new Error('Invalid Aura SQLite snapshot');
    fd = openSync(stage, 'wx', 0o600);
    // Match only application tables. D1 owns its schema and migration metadata.
    const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY rowid").all();
    writeSync(fd, 'PRAGMA defer_foreign_keys=ON;\n');
    let count = 0;
    for (const {name} of tables) {
      const table = identifier(name);
      const columns = db.prepare('PRAGMA table_info(' + table + ')').all().map(c => identifier(c.name)).join(',');
      const rows = db.prepare('SELECT ' + columns + ' FROM ' + table + ' ORDER BY rowid');
      rows.setReturnArrays(true);
      rows.setReadBigInts(true);
      for (const row of rows.iterate()) {
        writeSync(fd, 'INSERT INTO ' + table + '(' + columns + ') VALUES(' + row.map(literal).join(',') + ');\n');
        count++;
      }
    }
    if (ownConnection) db.exec('COMMIT');
    closeSync(fd);
    fd = undefined;
    linkSync(stage, destination);
    return {tables:tables.length, rows:count};
  } finally {
    if (ownConnection) db.close();
    if (fd !== undefined) closeSync(fd);
    try { unlinkSync(stage); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [source, destination] = process.argv.slice(2);
  if (!source || !destination) throw new Error('Usage: node scripts/export-d1.mjs SOURCE.sqlite NEW-FILE.sql');
  const summary = exportD1(resolve(source), resolve(destination));
  console.log('Exported ' + summary.rows + ' rows from ' + summary.tables + ' tables.');
}
