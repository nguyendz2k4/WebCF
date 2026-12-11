const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname, '..');
const origin = 'http://localhost:3193';
function requestHost(route, host) {
  return new Promise((resolve, reject) => {
    const request = http.get(origin + route, { headers: { Host: host } }, response => {
      response.resume();
      resolve({ status: response.statusCode, location: response.headers.location });
    });
    request.on('error', reject);
  });
}
(async () => {
  const app = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', '3193'], { cwd: root, windowsHide: true, stdio: 'pipe' });
  let logs = ''; app.stdout.on('data', c => logs += c); app.stderr.on('data', c => logs += c);
  try {
    for (let i = 0; i < 60; i++) {
      if (app.exitCode !== null) throw new Error(logs);
      try { if ((await fetch(origin + '/robots.txt')).ok) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    for (const host of ['www.coffeenowservices.vn', 'auracoffee-web-ajefguczaweybpff.southeastasia-01.azurewebsites.net']) {
      const response = await requestHost('/news?utm_source=check', host);
      assert.equal(response.status, 308);
      assert.equal(response.location, 'https://coffeenowservices.vn/news?utm_source=check');
    }
    for (const host of ['coffeenowservices.vn', 'localhost:3193', 'wwwXcoffeenowservicesXvn']) {
      const response = await requestHost('/robots.txt', host);
      assert.equal(response.status, 200, host);
    }
    console.log('PASS: canonical host redirects preserve path/query, apex/local hosts do not loop, host match is exact.');
  } finally { app.kill(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
