// UI + real Next gateway contract test; no real credentials or external services.
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn, execFileSync } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');
const root = process.env.LOGIN_TEST_ROOT || path.resolve(__dirname, '..');
let origin;
const session = { user:{id:'mfa-user',name:'MFA Test',email:'mfa@example.test',role:'owner'},isAdmin:true,permissions:['Permissions.Products.View'] };
let attempts=0, verified=false;
const server = http.createServer(async(req,res)=>{
  let raw=''; for await(const chunk of req) raw+=chunk;
  const body=raw?JSON.parse(raw):{};
  const reply=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify({success:status<400,data}));};
  if(req.url==='/api/auth/forgot-password') return reply({});
  if(req.url==='/api/auth/reset-password') {
    assert.equal(body.token,'reset-fixture'); assert.equal(body.newPassword,'Garden!82'); return reply({});
  }
  if(req.url==='/api/auth/change-password') {
    assert.equal(body.currentPassword,'River!83'); assert.equal(body.newPassword,'Garden!82');
    res.setHeader('Set-Cookie','.AspNetCore.Identity.Application=; Max-Age=0; Path=/'); return reply({});
  }
  if(req.url==='/api/auth/logout') {
    res.setHeader('Set-Cookie','.AspNetCore.Identity.Application=; Max-Age=0; Path=/');
    return reply({});
  }
  if(req.url==='/api/auth/login') {
    if(body.password==='wrong-password') {
      res.writeHead(400,{'Content-Type':'application/json'});
      return res.end(JSON.stringify({success:false,message:'Email hoặc mật khẩu không chính xác.'}));
    }
    attempts++;
    if(!body.twoFactorCode) return reply({requiresMfa:true,requiresPasswordChange:true,sharedKey:'TESTKEYONLYTESTKEYONLYTESTKEYONLY',setupToken:'setup-fixture'});
    assert.equal(body.twoFactorCode,'123456'); assert.equal(body.setupToken,'setup-fixture'); assert.equal(body.newPassword,'River!83');
    verified=true; res.setHeader('Set-Cookie','.AspNetCore.Identity.Application=mfa-fixture; Path=/; HttpOnly; SameSite=Lax');
    return reply({...session,token:'must-not-reach-browser',recoveryCodes:['recovery-one','recovery-two']});
  }
  if(req.url==='/api/auth/me') return reply(session,verified&&req.headers.cookie?.includes('mfa-fixture')?200:401);
  if(req.url?.startsWith('/api/admin/')) return reply({items:[],page:1,totalPages:0,totalCount:0});
  if(req.url==='/api/cart') return reply({items:[]});
  if(req.url?.startsWith('/api/catalog/')) return reply({items:[],page:1,totalPages:0,totalCount:0});
  console.log('Fixture missing route: '+req.method+' '+req.url);
  return reply({},404);
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const portProbe=http.createServer(); await new Promise(r=>portProbe.listen(0,'127.0.0.1',r));
  const port=portProbe.address().port; await new Promise(r=>portProbe.close(r)); origin=`http://localhost:${port}`;
  const logs=[];
  const child=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'dev','-p',String(port)],{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,AURA_TEST_API_URL:`http://127.0.0.1:${server.address().port}/api/`,APP_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:'1'}});
  child.stdout.on('data',c=>logs.push(String(c))); child.stderr.on('data',c=>logs.push(String(c)));
  let browser;
  try {
    for(let i=0;i<120;i++){if(child.exitCode!==null)throw new Error('Next exited');try{if((await fetch(origin+'/admin/login')).status===200)break;}catch{}await new Promise(r=>setTimeout(r,500));}
    browser=await chromium.launch({headless:true,...(process.platform === 'win32' ? {channel:'chrome'} : {})}); const context=await browser.newContext(); const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/admin/login');
    await page.getByLabel('Email quản trị').fill('mfa@example.test');
    await page.getByLabel('Mật khẩu',{exact:true}).fill('old123!');
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.getByText('TESTKEYONLYTESTKEYONLYTESTKEYONLY').waitFor();
    assert.equal((await page.context().cookies()).some(c=>c.name==='.Aura.Admin.Session'),false);
    await page.getByLabel('Mã Authenticator').fill('123456');
    await page.locator('input[name=newPassword]').fill('River!83');
    const loginResponse=page.waitForResponse(r=>r.url().endsWith('/api/backend/admin/auth/login'));
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    assert.equal((await (await loginResponse).json()).data.token,undefined);
    await page.getByRole('heading',{name:'Lưu mã khôi phục MFA'}).waitFor();
    assert.equal(attempts,2); assert.ok(page.url().endsWith('/admin/login'));
    assert.ok((await page.context().cookies()).find(c=>c.name==='.Aura.Admin.Session')?.httpOnly);
    await page.getByRole('button',{name:'Tôi đã lưu mã — tiếp tục'}).click();
    await page.waitForURL('**/admin');
    // The storefront uses a separate auth context and must keep the challenge open too.
    const request=page.context().request;
    assert.equal((await request.get(origin+'/api/backend/auth/me')).status(),401);
    assert.equal((await request.get(origin+'/api/backend/admin/auth/me')).status(),200);
    const store=await page.context().newPage(); await store.setViewportSize({width:390,height:844});
    store.on('pageerror',e=>errors.push(e.message));
    await store.goto(origin+'/contact');
    await store.getByRole('button',{name:'Mở menu',exact:true}).click();
    await store.getByRole('button',{name:'Đăng Nhập',exact:true}).click();
    await store.locator('#auth-email').fill('mfa@example.test');
    await store.locator('#auth-password').fill('wrong-password');
    await store.getByRole('button',{name:'Đăng Nhập & Tiếp Tục'}).click();
    await store.getByText('Email hoặc mật khẩu không chính xác.',{exact:true}).waitFor();
    assert.equal((await request.get(origin+'/api/backend/admin/auth/me')).status(),200);
    await store.locator('#auth-password').fill('old123!');
    await store.getByRole('button',{name:'Đăng Nhập & Tiếp Tục'}).click();
    await store.getByText('TESTKEYONLYTESTKEYONLYTESTKEYONLY').waitFor();
    await store.getByLabel('Mã Authenticator').fill('123456');
    await store.locator('input[name=newPassword]').fill('River!83');
    await store.getByRole('button',{name:'Đăng Nhập & Tiếp Tục'}).click();
    await store.getByRole('heading',{name:'Lưu mã khôi phục MFA'}).waitFor();
    await store.getByRole('button',{name:'Tôi đã lưu mã — tiếp tục'}).click();
    await store.getByRole('dialog',{name:'Đăng nhập',exact:true}).waitFor({state:'hidden'});
    const mutationHeaders={Origin:origin,'X-Aura-Request':'1'};
    assert.equal((await request.get(origin+'/api/backend/auth/me')).status(),200);
    await request.post(origin+'/api/backend/admin/auth/logout',{headers:mutationHeaders,data:{}});
    assert.equal((await request.get(origin+'/api/backend/admin/auth/me')).status(),401);
    assert.equal((await request.get(origin+'/api/backend/auth/me')).status(),200);
    // Restore a separate admin cookie to verify storefront logout cannot erase it.
    await page.context().addCookies([{name:'.Aura.Admin.Session',value:'mfa-fixture',url:origin,httpOnly:true}]);
    await request.post(origin+'/api/backend/auth/logout',{headers:mutationHeaders,data:{}});
    assert.equal((await request.get(origin+'/api/backend/auth/me')).status(),401);
    assert.equal((await request.get(origin+'/api/backend/admin/auth/me')).status(),200);
    await page.goto(origin+'/admin');
    await page.getByRole('button',{name:'Đổi mật khẩu',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:'Đổi mật khẩu',exact:true});
    await dialog.getByLabel('Mật khẩu hiện tại',{exact:true}).fill('River!83');
    await dialog.getByLabel('Mật khẩu mới',{exact:true}).fill('Garden!82');
    await dialog.getByLabel('Nhập lại mật khẩu mới',{exact:true}).fill('Mismatch!82');
    await dialog.getByRole('button',{name:'Lưu mật khẩu mới'}).click();
    await dialog.getByText('Mật khẩu nhập lại chưa khớp.').waitFor();
    await dialog.getByLabel('Nhập lại mật khẩu mới',{exact:true}).fill('Garden!82');
    await dialog.getByRole('button',{name:'Lưu mật khẩu mới'}).click();
    await dialog.getByRole('link',{name:'Đăng nhập lại',exact:true}).click();
    await page.waitForURL('**/admin/login');
    await page.getByRole('link',{name:'Quên mật khẩu?'}).click();
    await page.getByRole('heading',{name:'Quên mật khẩu quản trị',exact:true}).waitFor();
    await page.getByLabel('Email quản trị',{exact:true}).fill('mfa@example.test');
    await page.screenshot({path:path.join(root,'password-forgot-form.png'),fullPage:true});
    await page.getByRole('button',{name:'Gửi liên kết khôi phục'}).click();
    await page.getByRole('status').filter({hasText:'Nếu email thuộc'}).waitFor().catch(async error => { console.error('Runtime errors:',errors); console.error(await page.locator('body').innerText()); throw error; });
    await page.setViewportSize({width:390,height:844});
    await page.goto(origin+'/admin/reset-password#email=mfa%40example.test&token=reset-fixture');
    await page.getByLabel('Mật khẩu mới',{exact:true}).fill('Garden!82');
    assert.equal(new URL(page.url()).hash,'');
    await page.getByLabel('Nhập lại mật khẩu mới',{exact:true}).fill('Garden!82');
    await page.getByRole('button',{name:'Lưu mật khẩu mới'}).click();
    await page.getByRole('link',{name:'Đăng nhập lại',exact:true}).waitFor();
    await page.screenshot({path:path.join(root,'password-reset-result.png'),fullPage:true});
    assert.deepEqual(errors,[]);
    console.log('PASS browser: isolated admin/store sessions, MFA, password change, forgot/reset forms, confirmation mismatch and mobile reset; no runtime errors.');
  } catch(e) {console.error(logs.join('').slice(-1200));throw e;}
  finally {
    if(browser)await browser.close();
    if(child.exitCode === null) {
      if(process.platform === 'win32') { try { execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true}); } catch { child.kill(); } }
      else child.kill();
    }
    server.closeAllConnections();server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
