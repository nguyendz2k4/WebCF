import { getPlatformProxy } from 'wrangler';
import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exportD1 } from './export-d1.mjs';

// Import only into local Wrangler state. Keep all original files read-only.
const source = process.env.AURA_DB_PATH || '.data/aura.sqlite';
const uploads = process.env.PRODUCT_IMAGE_DIRECTORY || '.data/uploads';
const snapshot = new DatabaseSync(source, {readOnly:true});
const temp = await mkdtemp(join(tmpdir(),'aura-d1-'));
const file = join(temp, 'data.sql');
const checksum = bytes => createHash('sha256').update(bytes).digest('hex');
let platform;
try {
  snapshot.exec('BEGIN');
  const tables = snapshot.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all();
  platform = await getPlatformProxy({remoteBindings:false});
  const counts = async () => Promise.all(tables.map(async ({name}) => {
    const sql = 'SELECT COUNT(*) AS n FROM "' + name.replaceAll('"','""') + '"';
    return {source:snapshot.prepare(sql).get().n, target:await platform.env.DB.prepare(sql).first('n')};
  }));
  if ((await counts()).some(row => row.target !== 0)) throw new Error('Local D1 contains data. Use a fresh target for a full import.');
  const files = await readdir(uploads, {withFileTypes:true});
  let images = 0;
  for (const entry of files) {
    if (!entry.isFile() || !/^[0-9a-f-]{36}\.webp$/.test(entry.name)) continue;
    const bytes = await readFile(join(uploads,entry.name));
    const bucket = platform.env.UPLOADS;
    const object = await bucket.get(entry.name);
    if (!object) await bucket.put(entry.name, bytes, {httpMetadata:{contentType:'image/webp'}});
    const saved = object || await bucket.get(entry.name);
    if (!saved || checksum(bytes) !== checksum(Buffer.from(await saved.arrayBuffer()))) {
      throw new Error('R2 contents differ for ' + entry.name);
    }
    images++;
  }
  const result = exportD1(snapshot,file);
  await platform.dispose();
  platform = null;
  execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','execute','DB','--local','--file',file],{stdio:'pipe'});
  platform = await getPlatformProxy({remoteBindings:false});
  if ((await counts()).some(row => row.target !== row.source)) throw new Error('D1 row counts differ from the SQLite snapshot.');
  console.log('Verified ' + result.rows + ' rows in ' + tables.length + ' tables and ' + images + ' R2 objects locally.');
} finally {
  snapshot.close();
  await platform?.dispose();
  await rm(temp,{recursive:true,force:true});
}
