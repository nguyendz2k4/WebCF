// Browser checks use an isolated backend fixture, never real accounts or business data.
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs/promises');
const sharp = require('sharp');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'http://localhost:3198';
const permissions = ['Products.View','Products.Create','Products.EditGeneral','Products.Publish','Products.EditPrice','Brands.View','Brands.Manage','Categories.View'].map(p => 'Permissions.' + p);
const session = { user: { id: 'user-1', name: 'Admin Test', email: 'test@example.invalid', role: 'owner' }, isAdmin: true, permissions };
const data = { products: [], brands: [{ id: 'brand-1', name: 'Thương hiệu có sẵn', code: 'brand-1', isActive: true }], categories: [{ id: 'category-1', name: 'Máy pha', code: 'espresso', domain: 'equipment', isActive: true }] };
let savedProduct, savedBrand;
const server = http.createServer(async (req, res) => {
  let raw = ''; for await (const chunk of req) raw += chunk;
  const json = (v, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(v)); };
  if (!req.headers.cookie?.includes('test-session')) return json({},401);
  if (req.url === '/api/auth/me') return json(session);
  const resource = req.url.split('/')[3]?.split('?')[0];
  if (req.method === 'GET' && req.url.startsWith('/api/admin/')) return json({ items: data[resource] || [], page: 1, totalPages: 1 });
  if (req.method === 'POST' && resource === 'products') {
    savedProduct = JSON.parse(raw); data.products.push({ ...savedProduct, id: 'product-1', version: 'AAAAAAAAAAE=', isPublished: false }); return json(data.products[0]);
  }
  if (req.method === 'POST' && resource === 'brands') {
    savedBrand = JSON.parse(raw); data.brands.push({ ...savedBrand, id: 'brand-2', code: 'generated-by-backend' }); return json(data.brands[1]);
  }
  return json({},404);
});
async function main() {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const logs=[];
  const child = spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'dev','-p','3198'],{ cwd:root, windowsHide:true, stdio:['ignore','pipe','pipe'], env:{...process.env,AURA_TEST_API_URL:`http://127.0.0.1:${server.address().port}/api`, APP_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:'1'} });
  child.stdout.on('data',d=>logs.push(String(d)));child.stderr.on('data',d=>logs.push(String(d)));
  let browser, uploaded;
  try {
    for(let i=0;i<100;i++) { if(child.exitCode!==null)throw new Error(logs.join(''));try {await fetch(origin+'/admin/login');break;}catch{await new Promise(r=>setTimeout(r,500));} }
    browser=await chromium.launch({channel:'chrome',headless:true});
    const context=await browser.newContext();
    const image=await sharp({create:{width:80,height:60,channels:3,background:'#917051'}}).webp().toBuffer();
    const headers={Origin:origin,'X-Aura-Request':'1','Content-Type':'image/webp'};
    assert.equal((await context.request.post(origin+'/api/product-images',{headers,data:image})).status(),401);
    await context.addCookies([{name:'.AspNetCore.Identity.Application',value:'test-session',url:origin}]);
    assert.equal((await context.request.post(origin+'/api/product-images',{headers:{...headers,Origin:'https://evil.invalid'},data:image})).status(),403);
    const allowed=session.permissions;session.permissions=[];
    assert.equal((await context.request.post(origin+'/api/product-images',{headers,data:image})).status(),403);session.permissions=allowed;
    assert.equal((await context.request.post(origin+'/api/product-images',{headers,data:Buffer.from('fake webp')})).status(),400);
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/admin/products');
    await page.getByRole('button',{name:'Thêm sản phẩm',exact:true}).click();
    await page.locator('input[name="name"]').fill('Máy pha thử nghiệm');
    assert.equal(await page.locator('input[name="slug"]').count(),0);
    assert.equal(await page.locator('input[name="sku"]').count(),0);
    await page.locator('select[name="categoryId"]').selectOption('category-1');
    await page.locator('select[name="brandId"]').selectOption('brand-1');
    await page.locator('input[name="price"]').fill('15000000');
    await page.locator('select[name="visibility"]').selectOption('visible');
    await page.getByRole('button',{name:'Lưu sản phẩm',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'bảo hành'}).waitFor();
    assert.equal(savedProduct,undefined);
    await page.locator('input[name="warranty"]').fill('12 tháng theo chính sách hãng');
    await page.locator('input[name="powerLabel"]').fill('800 W');
    await page.getByRole('button',{name:'Dùng mẫu thông số máy pha'}).click();
    await page.getByRole('textbox',{name:'Giá trị 1-1',exact:true}).fill('Máy pha bán tự động');
    await page.getByRole('button',{name:'Thêm phần mô tả'}).click();
    await page.getByLabel('Tiêu đề phần',{exact:true}).fill('Đánh giá máy pha chi tiết');
    await page.getByLabel('Nội dung',{exact:true}).fill('Thiết kế nhỏ gọn, dễ sử dụng.');
    await page.locator('input[type="file"]').first().setInputFiles({name:'may-pha.webp',mimeType:'image/webp',buffer:image});
    const preview=page.getByAltText('Ảnh sản phẩm 1',{exact:true});await preview.waitFor();
    uploaded=await preview.getAttribute('src');assert.match(uploaded,/^\/media\/products\/.*\.webp$/);
    await page.waitForFunction(()=>document.querySelector('img[alt="Ảnh sản phẩm 1"]')?.naturalWidth>0);
    await page.screenshot({path:path.join(root,'../output/product-editor-desktop.png')});
    await page.setViewportSize({width:390,height:844});
    await page.locator('input[name="name"]').scrollIntoViewIfNeeded();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    await page.screenshot({path:path.join(root,'../output/product-editor-mobile.png')});
    await page.setViewportSize({width:1280,height:720});
    await page.getByRole('button',{name:'Lưu sản phẩm',exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector('input[name="name"]'));
    assert.equal(savedProduct.slug,undefined);assert.equal(savedProduct.sku,undefined);assert.equal(savedProduct.id,undefined);
    assert.equal(savedProduct.images[0],uploaded);
    assert.equal(savedProduct.isPublished,true);assert.equal(savedProduct.warranty,'12 tháng theo chính sách hãng');
    assert.equal(savedProduct.content.specificationGroups[0].items[0].value,'Máy pha bán tự động');
    assert.equal(savedProduct.content.sections[0].heading,'Đánh giá máy pha chi tiết');
    const response=await context.request.get(origin+uploaded);assert.equal(response.status(),200);assert.equal((await sharp(await response.body()).metadata()).format,'webp');
    await page.goto(origin+'/admin/brands');
    await page.getByRole('button',{name:'Thêm thương hiệu',exact:true}).click();
    assert.equal(await page.locator('input[name="code"]').count(),0);
    await page.locator('input[name="name"]').fill('Cà phê Việt');
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector('input[name="name"]'));
    assert.equal(savedBrand.name,'Cà phê Việt');assert.equal(savedBrand.code,undefined);
    assert.deepEqual(errors,[]);
    console.log('PASS: publication selection, warranty validation, grouped specs, detailed content, mobile layout, WebP upload and save, name-only brand, upload authorization and CSRF.');
  } finally {
    if(browser)await browser.close();child.kill();server.close();
    if(uploaded)await fs.unlink(path.join(root,'.data','uploads',path.basename(uploaded))).catch(()=>{});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
