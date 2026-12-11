import { DatabaseSync } from 'node:sqlite';
import { closeSync,openSync,unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { databasePath } from './local-sqlite.mjs';

if (!process.argv[2]) throw new Error('Supply a new backup filename');
const destination=resolve(process.argv[2]);
const source=new DatabaseSync(databasePath(),{readOnly:true});
try {
  closeSync(openSync(destination,'wx',0o600));
  try {
    source.exec('PRAGMA busy_timeout=10000');
    source.prepare('VACUUM INTO ?').run(destination);
    const copy=new DatabaseSync(destination,{readOnly:true});
    try {
      if(copy.prepare('PRAGMA user_version').get().user_version!==1 || copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'
        || copy.prepare('PRAGMA foreign_key_check').get()) throw new Error('Invalid backup');
    } finally { copy.close(); }
    console.log('SQLite backup verified.');
  } catch(error) { unlinkSync(destination);throw error; }
} finally {source.close()}

