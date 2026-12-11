import nextWorker from './.open-next/worker.js';
import { sendNext } from './server/mail.mjs';
export * from './.open-next/worker.js';

export default {
  fetch: nextWorker.fetch,
  async scheduled(_event, env) {
    for (let sent = 0; sent < 12; sent++) {
      if (!await sendNext(env.DB, env)) break;
    }
  }
};
