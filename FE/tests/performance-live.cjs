// Read-only comparison of JavaScript declared by the deployed homepage.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const phase = process.argv[2];
assert.ok(['before', 'after'].includes(phase), 'Use before or after');
const origin = 'https://coffeenowservices.vn';
const output = path.resolve(__dirname, '../../output/performance-refactor');
(async () => {
  const response = await fetch(origin, { signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200);
  const html = await response.text();
  const urls = [...new Set([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(match => new URL(match[1], origin).href))];
  assert.ok(urls.length > 0 && urls.every(url => url.startsWith(origin + '/_next/static/') && url.endsWith('.js')));
  const scripts = await Promise.all(urls.map(async url => {
    const resource = await fetch(url, { signal: AbortSignal.timeout(30000) });
    assert.equal(resource.status, 200, url);
    const body = Buffer.from(await resource.arrayBuffer());
    return { url, raw: body.length, gzip: gzipSync(body).length };
  }));
  const report = { checkedAt: new Date().toISOString(), phase, scripts, totalRaw: scripts.reduce((sum, item) => sum + item.raw, 0),
    totalGzip: scripts.reduce((sum, item) => sum + item.gzip, 0) };
  if (phase === 'after') {
    const before = JSON.parse(fs.readFileSync(path.join(output, 'live-before.json')));
    report.reductionPercent = 100 * (1 - report.totalGzip / before.totalGzip);
    assert.ok(report.totalGzip < before.totalGzip, 'Deployed initial scripts must be smaller than the baseline');
  }
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, `live-${phase}.json`), JSON.stringify(report, null, 2));
  console.log(`PASS live ${phase}: ${scripts.length} scripts, ${(report.totalGzip / 1024).toFixed(1)} KiB gzip${phase === 'after' ? `, ${report.reductionPercent.toFixed(2)}% reduction` : ''}.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
