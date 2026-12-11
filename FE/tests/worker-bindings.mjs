import { getPlatformProxy } from 'wrangler';
import { readFile, readdir } from 'node:fs/promises';

export async function testBindings() {
  const platform = await getPlatformProxy({persist:false, remoteBindings:false});
  try {
    const dir = new URL('../migrations/', import.meta.url);
    for (const name of (await readdir(dir)).filter(name => name.endsWith('.sql')).sort()) {
      const sql = await readFile(new URL(name,dir),'utf8');
      const statements = sql.split(/;\s*(?:\r?\n|$)/).map(s => s.trim()).filter(Boolean);
      await platform.env.DB.batch(statements.map(s => platform.env.DB.prepare(s)));
    }
    return platform;
  } catch (error) {
    await platform.dispose();
    throw error;
  }
}
