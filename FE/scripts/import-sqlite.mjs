import { DatabaseSync } from 'node:sqlite';
import { chmodSync, closeSync, existsSync, linkSync, mkdirSync, openSync, unlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { initialize } from './local-sqlite.mjs';

// Stream a consistent SQL Server snapshot. Publish only after its end marker,
// per-table counts, foreign keys and database integrity have all been checked.
const output = resolve(process.argv[2] || '');
if (!process.argv[2] || existsSync(output)) throw new Error('A new destination filename is required');
mkdirSync(dirname(output), { recursive: true, mode: 0o700 });
const stage = output + '.' + randomUUID() + '.tmp';
closeSync(openSync(stage, 'wx', 0o600));
const db = new DatabaseSync(stage);
try {
  initialize(db);
  db.exec('BEGIN; PRAGMA defer_foreign_keys=ON');
  const seen = new Set();
  let table, stmt, readBack, primaryPositions, count, complete = false;
  const requiredTables = ['AppUser','Brand','Category','Product','ProductMedia','ProductUseCase','UseCase','NewsArticle','ContactInquiry',
    'Order','OrderItem','OrderEvent','PaymentAttempt','PaymentAttemptEvent','PaymentEntry',
    'AspNetRoles','AspNetRoleClaims','AspNetUserRoles','AspNetUserClaims','AspNetUserLogins','AspNetUserTokens'];
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    const record = JSON.parse(line);
    if (complete) throw new Error('Unexpected data after snapshot');
    if (record.table) {
      if (table || seen.has(record.table)) throw new Error('Unexpected table boundary');
      table = record.table;
      if (!/^[a-z][a-z0-9]*$/i.test(table) || ['SessionToken','RateWindow','AuthChallenge','SigningKey','NewsletterSubscription'].includes(table)) throw new Error('Unexpected table');
      const meta = db.prepare('SELECT name,pk FROM pragma_table_info(?)').all(table);
      const columns = meta.map(r => r.name);
      if (!record.columns.length || record.columns.some(c => !columns.includes(c))) throw new Error('Unmapped source column in ' + table);
      stmt = db.prepare('INSERT INTO [' + table + '] (' + record.columns.map(k => '[' + k + ']') + ') VALUES (' + record.columns.map(() => '?') + ')');
      const primary = meta.filter(c => c.pk).sort((a,b) => a.pk-b.pk);
      primaryPositions = primary.map(c => record.columns.indexOf(c.name));
      if (!primary.length || primaryPositions.includes(-1)) throw new Error('Missing primary key in ' + table);
      readBack = db.prepare('SELECT ' + record.columns.map(c=>'['+c+']') + ' FROM [' + table + '] WHERE ' + primary.map(c=>'['+c.name+']=?').join(' AND '));
      readBack.setReturnArrays(true);
      count = 0;
    } else if (record.row) {
      if (!table) throw new Error('Unexpected row');
      if (record.row.some(v => typeof v === 'number' && Number.isInteger(v) && !Number.isSafeInteger(v))) throw new Error('Unsafe integer in ' + table);
      stmt.run(...record.row);
      const saved = readBack.get(...primaryPositions.map(i=>record.row[i]));
      if (!saved || saved.length!==record.row.length || !saved.every((v,i)=>v===record.row[i])) throw new Error('Stored value mismatch in ' + table);
      count++;
    } else if (record.end) {
      if (record.end !== table || record.count !== count || db.prepare('SELECT count(*) AS n FROM [' + table + ']').get().n !== count) throw new Error('Count mismatch');
      seen.add(table);
      console.log(table + ' ' + count);
      table = undefined;
    } else if (record.complete === true && !table && record.tables === seen.size && requiredTables.every(t => seen.has(t))) complete = true;
    else throw new Error('Invalid snapshot');
  }
  if (!complete) throw new Error('Incomplete SQL Server snapshot');
  if (db.prepare('PRAGMA foreign_key_check').get() || db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('Database verification failed');
  db.exec('COMMIT');
  db.close();
  linkSync(stage, output);
  chmodSync(output, 0o600);
  console.log('Verified ' + seen.size + ' tables.');
} finally {
  if (db.isOpen) db.close();
  unlinkSync(stage);
}

