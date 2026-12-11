import assert from 'node:assert/strict';
import { restoreLocalD1, preview } from './worker-preview.mjs';
import {execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:net';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';

// Run against a verified backup so even API rate counters never touch the source.
const tmp=mkdtempSync(join(tmpdir(),'aura-restored-')),snapshot=join(tmp,'restored.sqlite');
let child,closed,db;
try {
  execFileSync(process.execPath,['scripts/backup-sqlite.mjs',snapshot],{stdio:'inherit'});
  db=new DatabaseSync(snapshot,{readOnly:true});
  const probe=createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');
  const port=probe.address().port;await new Promise(r=>probe.close(r));
  const origin='http://127.0.0.1:'+port;
  restoreLocalD1(tmp,snapshot);
  const worker=preview(tmp,port);
  child=worker.child;closed=worker.exited;
  let ready=false;
  for(let i=0;i<100 && child.exitCode===null;i++) {
    try {ready=(await fetch(origin+'/health/ready',{signal:AbortSignal.timeout(3000)})).ok;}catch{}
    if(ready) break;await new Promise(r=>setTimeout(r,300));
  }
  assert.ok(ready,worker.logs());
  const sources={
    products:'SELECT p.Id,p.Slug FROM Product p JOIN Category c ON c.Id=p.CategoryId JOIN Brand b ON b.Id=p.BrandId WHERE p.IsPublished=1 AND p.ArchivedAt IS NULL AND c.IsActive=1 AND b.IsActive=1',
    categories:'SELECT Id,Code FROM Category WHERE IsActive=1',brands:'SELECT Id,Code FROM Brand WHERE IsActive=1',
    articles:'SELECT Id,Slug FROM NewsArticle WHERE ArchivedAt IS NULL AND PublishedAt IS NOT NULL',
  };
  for(const [resource,sql] of Object.entries(sources)) {
    const rows=db.prepare(sql).all(),ids=[];
    for(let page=1;;page++) {
      const r=await fetch(origin+'/api/catalog/'+resource+'?pageSize=100&page='+page);
      assert.equal(r.status,200,resource);const {data}=await r.json();
      assert.equal(data.totalItems,rows.length);ids.push(...data.items.map(x=>x.id));
      if(page>=data.totalPages) break;
    }
    assert.deepEqual(ids.sort(),rows.map(r=>r.Id).sort());
    if(rows[0]?.Slug) {
      const route=(resource==='products'?'/products/':'/news/')+rows[0].Slug;
      assert.equal((await fetch(origin+route)).status,200,route);
    }
  }
  for(const path of ['/','/products','/news','/contact','/admin/login','/sitemap.xml']) {
    assert.equal((await fetch(origin+path)).status,200,path);
  }
  assert.equal((await fetch(origin+'/api/backend/admin/products')).status,401);
  console.log('PASS restored database: production readiness, published IDs and pagination, storefront SSR, admin login page and sitemap.');
} finally {
  if(child && child.exitCode===null) child.kill();
  if(closed) await closed;
  db?.close();rmSync(tmp,{recursive:true,force:true,maxRetries:10,retryDelay:200});
}

