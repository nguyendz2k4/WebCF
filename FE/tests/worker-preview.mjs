import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { exportD1 } from '../scripts/export-d1.mjs';

const cli = 'node_modules/wrangler/wrangler-dist/cli.js';
const env = {...process.env, WRANGLER_SEND_METRICS:'false', CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:'false'};

export function restoreLocalD1(tmp, source) {
  const file = join(tmp, 'import.sql');
  exportD1(source, file);
  for (const args of [['d1','migrations','apply','DB'], ['d1','execute','DB','--file',file]]) {
    execFileSync(process.execPath, [cli,...args,'--local','--persist-to',tmp], {env,stdio:'pipe',windowsHide:true});
  }
}

export function preview(tmp, port, https = false) {
  const origin = (https ? 'https' : 'http') + '://127.0.0.1:' + port;
  const child = spawn(process.execPath, [cli,'dev','--local','--ip','127.0.0.1','--port',String(port),
    '--local-protocol', https ? 'https' : 'http', '--persist-to',tmp,
    '--var','APP_ORIGIN:' + (https ? origin : 'https://shop.example.test'),
    '--var','RESEND_API_KEY:', '--var','RESEND_FROM:'], {windowsHide:true,env,stdio:['ignore','pipe','pipe']});
  const exited = once(child,'exit');
  let log = '';
  for (const stream of [child.stdout,child.stderr]) stream.on('data',chunk => {log = (log+chunk).slice(-12000)});
  return { child, exited, origin, logs: () => log };
}
