import test, {before,after} from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, pbkdf2Sync } from 'node:crypto';
import { testBindings } from './worker-bindings.mjs';
import {existsSync,mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {one as readRow,insert as queueInsert,withDatabase,transaction,now,version} from '../server/db.mjs';
let platform, db;
const one = (sql,...args) => withDatabase(db,()=>readRow(sql,...args));
const insert = (table,row) => withDatabase(db,()=>transaction(()=>queueInsert(table,row)));
const run = (sql,...args) => db.prepare(sql).bind(...args).run();
import {dispatch} from '../server/api.mjs';
import {totp,verifyPassword} from '../server/auth.mjs';
import {sendNext} from '../server/mail.mjs';

const dir=mkdtempSync(join(tmpdir(),'aura-next-test-'));
process.env.AURA_DB_PATH=join(dir,'fixture.sqlite');
const password='Moc!Garden28';
const userEmail='khach@example.test', adminEmail='quantri@example.test';
let admin, customer, customerId, adminId, recovery, category, brand, product, orderId;
async function api(path,method='GET',b={},credential=null,expected=200,scope='store') {
  const u=new URL(path,'http://local/');
  const r=await dispatch(db,u.pathname.slice(1),method,u.searchParams,b,credential,scope,false), v=await r.json();
  assert.equal(r.status,expected,method+' '+u.pathname+' '+JSON.stringify(v.message));
  return {data:v.data,cookie:r.headers.get('set-cookie')?.split(';')[0].split('=')[1],setCookie:r.headers.get('set-cookie'),message:v.message};
}
const staff=(path,method='GET',body={},status=200)=>api('admin/'+path,method,body,admin,status,'admin');
before(async()=>{
  platform = await testBindings();
  db = platform.env.DB;
  customerId=(await api('auth/register','POST',{email:userEmail,name:'Khách hàng',password})).data.id;
  adminId=(await api('auth/register','POST',{email:adminEmail,name:'Quản trị',password})).data.id;
  const role=randomUUID();
  await insert('AspNetRoles',{id:role,name:'SuperAdmin',normalizedName:'SUPERADMIN'});
  await insert('AspNetUserRoles',{userId:adminId,roleId:role});
  const customerLogin=await api('auth/login','POST',{email:userEmail,password});
  assert.match(customerLogin.setCookie ?? '',/Max-Age=2592000/);
  customer=customerLogin.cookie;
  const tempLogin=await api('auth/login','POST',{email:userEmail,password,rememberMe:false});
  assert.doesNotMatch(tempLogin.setCookie ?? '',/Max-Age=/);
  const {data:challenge,cookie}=await api('auth/login','POST',{email:adminEmail,password},null,200,'admin');
  assert.equal(cookie,undefined);assert.ok(challenge.sharedKey);
  const code=totp(challenge.sharedKey,Math.floor(Date.now()/30000));
  const verified=await api('auth/login','POST',{email:adminEmail,password,setupToken:challenge.setupToken,twoFactorCode:code},null,200,'admin');
  admin=verified.cookie;recovery=verified.data.recoveryCodes;
  assert.equal(recovery.length,10);
  await api('auth/login','POST',{email:adminEmail,password,twoFactorCode:code},null,400,'admin');
});
after(async()=>{await platform?.dispose();rmSync(dir,{recursive:true,force:true})});

test('Identity V2 and V3 password compatibility, live permissions, scoped sessions and direct bearer logout',async()=>{
  const salt=Buffer.alloc(16,11);
  for(const [alg,n] of [['sha1',0],['sha256',1],['sha512',2]]) {
    const header=Buffer.alloc(13);header[0]=1;header.writeUInt32BE(n,1);header.writeUInt32BE(10000,5);header.writeUInt32BE(16,9);
    const hash=Buffer.concat([header,salt,pbkdf2Sync(password,salt,10000,32,alg)]).toString('base64');
    assert.ok(verifyPassword(password,hash));assert.equal(verifyPassword('wrong',hash),false);
  }
  assert.ok(verifyPassword(password,Buffer.concat([Buffer.from([0]),salt,pbkdf2Sync(password,salt,1000,32,'sha1')]).toString('base64')));
  assert.equal((await api('auth/me','GET',{},customer)).data.isAdmin,false);
  await api('admin/products','GET',{},customer,403);
  await api('auth/me','GET',{},admin,401,'store');
  const direct=await api('auth/login','POST',{email:userEmail,password},null,200,'direct');
  assert.equal(direct.data.token.split('.').length,3);
  assert.equal((await api('auth/me','GET',{},direct.data.token,200,'direct')).data.user.id,customerId);
  await api('auth/logout','POST',{},direct.cookie,200,'direct');
  await api('auth/me','GET',{},direct.data.token,401,'direct');
});
test('catalog editor, publishing, version conflicts, media, archived visibility and role-specific writes',async()=>{
  category=(await staff('categories','POST',{name:'Máy pha',code:'may-pha',domain:'equipment',isActive:true},201)).data;
  assert.equal(category.displayOrder,1);
  const autoCat=(await staff('categories','POST',{name:'Máy xay cà phê',domain:'equipment',isActive:true},201)).data;
  assert.equal(autoCat.code,'may-xay-ca-phe');assert.equal(autoCat.displayOrder,2);
  const renamedCat=(await staff('categories/'+autoCat.id,'PUT',{name:'Máy xay chuyên nghiệp',domain:'equipment',displayOrder:2,isActive:true,version:autoCat.version})).data;
  assert.equal(renamedCat.code,'may-xay-ca-phe');
  brand=(await staff('brands','POST',{name:'Aura',isActive:true},201)).data;
  assert.equal(brand.code,'aura');
  const body={name:'Máy pha thử',shortDescription:'Đậm vị',domain:'equipment',brandId:brand.id,categoryId:category.id,
    priceMode:'fixed',price:15000,isAvailableForOrder:true,isPublished:true,warranty:'12 tháng',images:['/images/may.jpg'],content:{specificationGroups:[],sections:[],highlights:['Bền']}};
  await staff('products/editor','POST',{...body,warranty:''},400);
  product=(await staff('products/editor','POST',body)).data;
  const blankShort=(await staff('products/editor','POST',{
    ...body,
    name:'Máy pha Tiross không mô tả ngắn',
    shortDescription:'',
    groupsCount:0,
    weightLabel:'Khối lượng tịnh 12,5 kg (nguyên thùng vận chuyển kèm phụ kiện tiêu chuẩn tại quầy bar)',
    content:{specificationGroups:[],highlights:Array.from({length:25},(_,i)=>`Ưu điểm ${i+1}`),sections:[{heading:'Giới thiệu',text:'Chiết xuất cà phê đậm vị chuẩn quán.',imageUrl:null,imageCaption:''}]},
  })).data;
  assert.equal(blankShort.shortDescription,'Chiết xuất cà phê đậm vị chuẩn quán.');
  assert.equal(blankShort.groupsCount,null);
  await staff('products/'+blankShort.id,'DELETE',{version:blankShort.version});
  const listed=(await api('catalog/products?page=1&pageSize=1')).data;
  assert.equal(listed.totalItems,1);assert.equal(listed.items[0].specs.warranty,'12 tháng');
  assert.deepEqual(listed.items[0].content.highlights,['Bền']);
  const firstVersion=product.version;
  await staff('products/'+product.id+'/price','PATCH',{priceMode:'from',price:23000,version:firstVersion},409);
  product=(await staff('products/'+product.id+'/publish','PATCH',{isPublished:false,version:firstVersion})).data;
  product=(await staff('products/'+product.id+'/price','PATCH',{priceMode:'from',price:23000,version:product.version})).data;
  product=(await staff('products/'+product.id+'/publish','PATCH',{isPublished:true,version:product.version})).data;
  await staff('products/'+product.id+'/price','PATCH',{priceMode:'fixed',price:1,version:firstVersion},409);
  const role=(await one('SELECT RoleId FROM AspNetUserRoles WHERE UserId=?',adminId)).roleId;
  await run("UPDATE AspNetRoles SET Name='ContentEditor' WHERE Id=?",role);
  await insert('AspNetRoleClaims',{roleId:role,claimType:'Permission',claimValue:'Permissions.Products.EditGeneral'});
  await staff('products/'+product.id+'/editor','PUT',{...body,version:product.version},403);
  await run("UPDATE AspNetRoles SET Name='SuperAdmin' WHERE Id=?",role);
  const hidden=(await staff('brands/'+brand.id,'PUT',{name:brand.name,code:brand.code,isActive:false,version:brand.version})).data;
  await api('catalog/products/'+product.slug,'GET',{},null,404);
  await staff('brands/'+brand.id,'PUT',{...hidden,isActive:true});
  assert.equal((await api('catalog/products/'+product.slug)).data.price,23000);
  assert.equal((await staff('products?keyword=may%20pha&isPublished=true&minPrice=23000')).data.totalItems,1);
  assert.equal((await staff('products?minPrice=24000')).data.totalItems,0);
});
test('articles, SEO and banners publish, sanitize, handle stale versions and disappear on archive',async()=>{
  const body={title:'Bí quyết pha',slug:'bi-quyet',excerpt:'Giới thiệu',leadParagraph:'Đọc tiếp',coverImageUrl:'/images/a.jpg',categoryCode:'barista-tech',
    authorName:'Aura',authorRole:'Barista',readTimeMinutes:3,tagsJson:'["cà phê"]',sectionsJson:JSON.stringify([{heading:'Cách pha',bodyFormat:'html',body:['<h3>Bước 1</h3><p>Hạt rang</p>']}])};
  let a=(await staff('articles','POST',body,201)).data;
  assert.equal((await api('catalog/articles')).data.totalItems,0);
  a=(await staff('articles/'+a.id+'/publish','PATCH',{isPublished:true,version:a.version})).data;
  await staff('articles/'+a.id,'PUT',{...body,version:a.version},409);
  assert.equal((await api('catalog/articles/bi-quyet')).data.authorName,'Aura');
  const seo={path:'/news/bi-quyet',title:'Pha cà phê',description:'Kỹ thuật',keywords:'barista',media:[{url:'/images/a.jpg',alt:'Pha',title:'Ảnh'}]};
  const saved=(await staff('seo','PUT',seo)).data;
  assert.equal((await api('catalog/seo?path=/news/bi-quyet')).data.title,seo.title);
  await staff('seo','PUT',{...seo,version:version()},409);
  await staff('seo','PUT',{...seo,version:saved.version,title:'Tiêu đề mới'});
  await staff('articles/'+a.id,'DELETE',{version:a.version});
  assert.equal((await staff('articles?isArchived=true')).data.items[0].id,a.id);
  assert.equal((await staff('articles')).data.totalItems,0);
  assert.equal((await api('catalog/seo?path=/news/bi-quyet')).data,null);
  let b=(await staff('banners','POST',{title:'Tin',imageUrl:'/images/a.jpg',altText:'Ảnh',displayOrder:1},201)).data;
  b=(await staff('banners/'+b.id+'/publish','PATCH',{isPublished:true,version:b.version})).data;
  assert.equal((await api('public/banners')).data.items[0].title,'Tin');
  await staff('banners/'+b.id,'DELETE',{version:b.version});
  assert.equal((await api('public/banners')).data.totalItems,0);
});
test('inquiry and outbox commit together, invalid input rolls back, email retries keep payload and provider key',async()=>{
  const b={fullName:'Khách thử',phone:'0901234567',email:userEmail,message:'Nhờ tư vấn báo giá',productId:product.id,serviceType:'equipment'};
  await api('contacts','POST',{...b,phone:'abc'},null,400);
  assert.equal((await one('SELECT count(*) AS n FROM EmailNotification')).n,0);
  await api('contacts','POST',b);
  const row=(await staff('contacts')).data.items[0];assert.ok(row.message.includes(product.slug));
  await staff('contacts/'+row.id+'/status','PATCH',{status:'contacted',version:row.version});
  await staff('contacts/'+row.id+'/status','PATCH',{status:'closed',version:row.version},409);
  process.env.RESEND_API_KEY='test';process.env.RESEND_FROM='test@example.test';process.env.RESEND_INQUIRY_TO='sales@example.test';
  const sent=[];
  const fake=async(url,init)=>{sent.push(init);return sent.length===1?new Response('',{status:429}):Response.json({id:'mail-test'})};
  assert.ok(await sendNext(db,process.env,fake));assert.equal(await sendNext(db,process.env,fake),false);
  await run("UPDATE EmailNotification SET NextAttemptAt='2000-01-01'");
  assert.ok(await sendNext(db,process.env,fake));assert.equal(await sendNext(db,process.env,fake),false);
  assert.equal(sent[0].body,sent[1].body);assert.equal(sent[0].headers['Idempotency-Key'],sent[1].headers['Idempotency-Key']);
  assert.equal((await one('SELECT ProviderId FROM EmailNotification')).providerId,'mail-test');
  await api('newsletter/subscriptions','POST',{email:userEmail});await api('newsletter/subscriptions','POST',{email:userEmail.toUpperCase()});
  assert.equal((await one('SELECT count(*) AS n FROM NewsletterSubscription')).n,1);
});
test('historical receipts, ownership, net refunds, order transitions and moderated verified purchases',async()=>{
  orderId=randomUUID();
  await insert('Order',{id:orderId,customerId,orderCode:'DH-001',idempotencyKey:randomUUID(),requestHash:'a'.repeat(64),currency:'VND',preferredPaymentMethod:'cod',recipientName:'Khách',
    phone:'0901234567',addressLine:'123 Lê Lợi',province:'Đà Nẵng',subtotal:20000,shippingFee:0,discountTotal:0,total:20000,submittedAt:now(),version:version()});
  await insert('OrderItem',{id:randomUUID(),orderId,productId:product.id,lineNumber:1,productName:product.name,unitPrice:10000,quantity:2,discountAmount:0,lineTotal:20000});
  await insert('OrderEvent',{id:randomUUID(),orderId,actorId:customerId,sequence:1,status:'submitted'});
  const attempt=randomUUID(), receipt=randomUUID();
  await insert('PaymentAttempt',{id:attempt,orderId,requestedById:customerId,idempotencyKey:randomUUID(),method:'cod',requestedAmount:20000});
  for(const [id,kind,amount,reversesEntryId,reason] of [[receipt,'receipt',20000,null,null],[randomUUID(),'refund',5000,receipt,'Hoàn một phần']]) {
    await insert('PaymentEntry',{id,orderId,paymentAttemptId:attempt,recordedById:adminId,idempotencyKey:randomUUID(),kind,amount,externalSource:'manual',externalReference:randomUUID(),occurredAt:now(),reversesEntryId,reason});
  }
  const doc=(await api('orders/'+orderId,'GET',{},customer)).data;
  assert.equal(doc.paidAmount,15000);assert.equal(doc.refundedAmount,5000);assert.equal(doc.items[0].lineTotal,20000);
  await api('orders/'+orderId,'GET',{},admin,404,'admin');
  assert.equal((await staff('payments')).data.totalItems,2);
  await api('orders?pageSize=51','GET',{},customer,400);
  let r=(await staff('orders')).data.items[0];
  await staff('orders/'+orderId+'/status','PATCH',{status:'completed',version:r.version,expectedSequence:1},400);
  for(const status of ['confirmed','processing','dispatched','completed']) {
    r=(await staff('orders/'+orderId+'/status','PATCH',{status,version:r.version,expectedSequence:r.currentSequence})).data;
  }
  const endpoint='products/'+product.id+'/reviews', proofUrl='/media/products/0421261e-05de-41c2-937f-6011d0e16678.webp';
  const feedback={displayName:'Khách thử',rating:5,comment:'Máy dùng rất tốt.',images:[proofUrl]};
  await api(endpoint,'POST',{...feedback,images:['/images/not-review-media.svg']},customer,400);
  await api(endpoint,'POST',feedback,customer);await api(endpoint,'POST',feedback,customer,409);
  assert.equal((await api(endpoint)).data.count,0);
  const review=(await staff('reviews')).data.items[0];
  assert.deepEqual(review.images,[proofUrl]);
  await staff('reviews/'+review.id+'/status','PATCH',{status:'published',version:review.version});
  const published=(await api(endpoint)).data;assert.equal(published.average,5);assert.equal(published.reviews.items[0].verifiedPurchase,true);
  assert.deepEqual(published.reviews.items[0].images,[proofUrl]);
});
test('concurrent D1 mutations cannot both consume one editor version', async () => {
  const brand = (await staff('brands','POST',{name:'Concurrent brand'},201)).data;
  const responses = await Promise.all(['First edit','Second edit'].map(name =>
    dispatch(db, 'admin/brands/'+brand.id, 'PUT', new URLSearchParams(),
      {...brand,name}, admin, 'admin', false)));
  assert.deepEqual(responses.map(r=>r.status).sort(), [200,409]);
  const saved = (await staff('brands/'+brand.id)).data;
  const winner = await responses.find(r=>r.ok).json();
  assert.equal(saved.version,winner.data.version);
});
test('reset link is single-use, old sessions revoked, MFA and one-time recovery codes survive reset',async()=>{
  process.env.APP_ORIGIN='https://shop.example.test';
  await api('auth/forgot-password','POST',{email:adminEmail},null,200,'admin');
  const msg=await one("SELECT Html FROM EmailNotification WHERE EventKey LIKE 'password-reset/%'");
  const url=new URL(/href="([^"]+)"/.exec(msg.html)[1].replaceAll('&amp;','&'));
  const key=new URLSearchParams(url.hash.slice(1)).get('token'),newPassword='Thang11!Moc';
  await api('auth/reset-password','POST',{email:adminEmail,token:key,newPassword},null,200,'admin');
  await api('auth/reset-password','POST',{email:adminEmail,token:key,newPassword},null,400,'admin');
  await api('auth/me','GET',{},admin,401,'admin');
  assert.equal((await api('auth/login','POST',{email:adminEmail,password:newPassword},null,200,'admin')).data.requiresMfa,true);
  const b={email:adminEmail,password:newPassword,recoveryCode:recovery[0]};
  const logged=await api('auth/login','POST',b,null,200,'admin');assert.ok(logged.cookie);
  await api('auth/login','POST',b,null,400,'admin');
  await api('auth/change-password','POST',{currentPassword:newPassword,newPassword:password},logged.cookie,200,'admin');
  await api('auth/me','GET',{},logged.cookie,401,'admin');
});
test('failed login counts survive requests and a locked account cannot open a session',async()=>{
  const email='locked@example.test';
  await api('auth/register','POST',{name:'Lockout',email,password});
  for(let attempt=0;attempt<5;attempt++) await api('auth/login','POST',{email,password:'incorrect'},null,400);
  const locked=await api('auth/login','POST',{email,password},null,400);
  assert.equal(locked.cookie,undefined);
  assert.match(locked.message,/tạm khóa/);
  assert.equal(totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',1),'287082');
});

test('interrupted imports never publish a partial database or overwrite an existing destination',()=>{
  const target=join(dir,'interrupted.sqlite');
  const cli=['scripts/import-sqlite.mjs',target];
  const partial=spawnSync(process.execPath,cli,{input:JSON.stringify({table:'Brand',columns:['Id','Name','Version']})+'\n',encoding:'utf8'});
  assert.notEqual(partial.status,0);
  assert.equal(existsSync(target),false);
  writeFileSync(target,'prior contents');
  const repeated=spawnSync(process.execPath,cli,{input:'',encoding:'utf8'});
  assert.notEqual(repeated.status,0);
  assert.equal(readFileSync(target,'utf8'),'prior contents');
});

