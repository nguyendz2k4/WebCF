import assert from 'node:assert/strict';
import { restoreLocalD1, preview } from './worker-preview.mjs';
import { execFileSync } from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright';
import sharp from 'sharp';
import {database,initialize,insert,version} from '../scripts/local-sqlite.mjs';
import {passwordHash,totp} from '../server/auth.mjs';

const tmp=mkdtempSync(join(tmpdir(),'aura-ui-'));
process.env.AURA_DB_PATH=join(tmp,'smoke.sqlite');
const db=new DatabaseSync(process.env.AURA_DB_PATH);initialize(db);db.close();
const id=randomUUID(),role=randomUUID(),brand=randomUUID(),cat=randomUUID(),item=randomUUID(),email='staff@example.test',password='Browser!Test82';
insert('AppUser',{id,email,displayName:'Nhân viên thử',normalizedEmail:email.toUpperCase(),passwordHash:passwordHash(password),securityStamp:randomUUID(),version:version()});
insert('AspNetRoles',{id:role,name:'SuperAdmin'});insert('AspNetUserRoles',{userId:id,roleId:role});
insert('Brand',{id:brand,code:'browser',name:'Browser',version:version()});
insert('Category',{id:cat,code:'may-pha',domain:'equipment',name:'Máy pha',version:version()});
insert('Product',{id:item,slug:'may-thu',name:'Máy thử nghiệm',domain:'equipment',categoryId:cat,brandId:brand,priceMode:'fixed',price:50000,
  shortDescription:'Kiểm tra tư vấn',isAvailableForOrder:1,isPublished:1,warranty:'12 tháng',version:version()});
insert('ProductMedia',{id:randomUUID(),productId:item,url:'/icon.svg',position:0});
const probe=createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');
const port=probe.address().port;await new Promise(r=>probe.close(r));
database().close();
restoreLocalD1(tmp,process.env.AURA_DB_PATH);
const worker = preview(tmp,port,true), server=worker.child, origin=worker.origin;
let browser;
try {
  browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'chrome'}:{})});
  const page=await browser.newPage({ignoreHTTPSErrors:true}),errors=[];
  let ready=false;
  for(let i=0;i<160 && server.exitCode===null;i++) {
    try { if ((await page.request.get(origin+'/health/ready',{timeout:4500})).ok()) {ready=true;break} } catch {}
    await new Promise(r=>setTimeout(r,500));
  }
  assert.ok(ready,worker.logs());
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>errors.push(e.message));
  const productPage = await page.goto(origin+'/products/may-thu',{timeout:120000});
  const nonce = /'nonce-([^']+)'/.exec(productPage.headers()['content-security-policy'] || '')?.[1];
  assert.ok(nonce, 'Missing CSP nonce from proxy.ts');
  assert.ok(await page.locator('script[nonce]').evaluateAll((scripts,expected) => scripts.some(s => s.nonce === expected),nonce));
  await page.getByRole('heading',{name:'Máy thử nghiệm',exact:true}).waitFor();
  await page.getByRole('button',{name:'Liên hệ tư vấn',exact:true}).first().click();
  const dialog=page.getByRole('dialog',{name:'Liên hệ tư vấn'});
  await dialog.locator('[name="fullName"]').fill('Khách thử trình duyệt');
  await dialog.locator('[name="phone"]').fill('0901234567');
  await dialog.locator('[name="email"]').fill('browser@example.test');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button',{name:'Gửi yêu cầu tư vấn'}).click();
  await dialog.getByRole('heading',{name:'Đã gửi yêu cầu tư vấn'}).waitFor();

  await page.goto(origin+'/admin/login');
  await page.getByLabel('Email quản trị').fill(email);await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const secret=await page.locator('fieldset code').innerText();
  await page.getByLabel('Mã Authenticator').fill(totp(secret,Math.floor(Date.now()/30000)));
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await page.getByRole('button',{name:'Tôi đã lưu mã — tiếp tục'}).click();
  await page.waitForURL('**/admin');
  const http=page.request;
  assert.equal((await http.get(origin+'/api/backend/admin/auth/me')).status(),200);
  assert.equal((await http.get(origin+'/api/backend/auth/me')).status(),401);
  const headers={'Origin':origin,'X-Aura-Request':'1'};
  const bytes=await sharp({create:{width:2,height:2,channels:3,background:'#bb9966'}}).png().toBuffer();
  for(const route of ['product-images','article-images']) {
    const upload=await http.post(origin+'/api/'+route,{headers:{...headers,'Content-Type':'image/png'},data:bytes});
    assert.equal(upload.status(),200, upload.ok() ? '' : await upload.text());
    const {url}=await upload.json();
    const media=await http.get(origin+url);
    assert.equal(media.status(),200);
    assert.equal(media.headers()['content-type'],'image/webp');
    assert.equal((await sharp(await media.body()).metadata()).format,'webp');
  }
  const leads=await (await http.get(origin+'/api/backend/admin/contacts')).json();
  assert.equal(leads.data.items[0].fullName,'Khách thử trình duyệt');
  assert.equal((await http.post(origin+'/api/backend/admin/auth/logout',{headers,data:{}})).status(),200);
  assert.equal((await http.get(origin+'/api/backend/admin/contacts')).status(),401);
  assert.deepEqual(errors,[]);
  server.kill();
  await worker.exited;
  const query = 'SELECT Source, (SELECT COUNT(*) FROM EmailNotification) AS emails FROM ContactInquiry';
  const result = execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js','d1','execute',
    'DB','--local','--persist-to',tmp,'--json','--command',query], {encoding:'utf8',windowsHide:true});
  assert.deepEqual(JSON.parse(result)[0].results, [{Source:'product-quote',emails:1}]);
  console.log('PASS real OpenNext, D1 and R2: SSR product, inquiry, queued email, admin MFA, scoped session, both image uploads, media reads and logout.');
} catch(error) {
  console.error(worker.logs());throw error;
} finally {
  await browser?.close();
  if(server.exitCode===null) server.kill();
  await worker.exited;
  rmSync(tmp,{recursive:true,force:true,maxRetries:10,retryDelay:200});
}

