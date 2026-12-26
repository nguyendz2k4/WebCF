import { containsFolded, fold } from './search.mjs';
import { createHash,randomUUID } from 'node:crypto';
import { all, byId, one, page, pick, insert, update, run, needed, requireValue, textField, optional, jsonList, choice, checkVersion, version, now, audit } from './db.mjs';
import { emailAddress, permit } from './auth.mjs';
import { publicPath, publicProduct, seoDto } from './catalog.mjs';
import { editorDto, imageUrl, tables } from './editor.mjs';
import { escapeArticleText } from '../src/lib/article-content.ts';
import { isSafeImageUrl } from '../src/lib/security.ts';

export async function contact(b) {
  const id=randomUUID(), data={id,fullName:textField(b.fullName,150),email:emailAddress(b.email),phone:textField(b.phone,30),businessName:optional(b.businessName,150),
    budgetRange:optional(b.budgetRange,30),serviceType:choice(b.serviceType,['full-setup','equipment','coffee-beans','bar-training']),message:textField(b.message,2000),
    source:'contact',status:'new',createdAt:now(),version:version()};
  requireValue(/^(0|\+84)[0-9]{9,10}$/.test(data.phone),400,'Số điện thoại không đúng định dạng.');
  if(b.productId) {
    const p=await publicProduct(b.productId);
    data.source='product-quote';data.serviceType=p.domain==='equipment'?'equipment':'coffee-beans';
    data.configurationJson=JSON.stringify({productId:p.id,productName:p.name,productSlug:p.slug});
    data.message='Sản phẩm: '+p.name+'\nURL: /products/'+p.slug+'\n\n'+data.message;
  }
  insert('ContactInquiry',data);
  const html='<h1>Yêu cầu tư vấn mới</h1>'+[['Mã',id],['Họ tên',data.fullName],['Email',data.email],['Điện thoại',data.phone],['Doanh nghiệp',data.businessName],
    ['Dịch vụ',data.serviceType],['Ngân sách',data.budgetRange],['Lời nhắn',data.message]].map(([k,v])=>'<p>'+k+': '+escapeArticleText(v || '')+'</p>').join('');
  insert('EmailNotification',{id:randomUUID(),eventKey:'contact/'+id,subject:'Aura Coffee — yêu cầu tư vấn mới',html,createdAt:now(),nextAttemptAt:now(),attempts:0});
  return {data:{},message:'Gửi thông tin liên hệ thành công.'};
}
const latestStatus="(SELECT Status FROM OrderEvent e WHERE e.OrderId=o.Id ORDER BY Sequence DESC LIMIT 1)";
const reviewImagePattern=/^\/media\/products\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/;
const parseReviewImages=raw=>{
  if (!raw) return [];
  try {
    const parsed=JSON.parse(raw);
    return Array.isArray(parsed)?parsed.filter(u=>typeof u==='string' && isSafeImageUrl(u)):[];
  } catch { return []; }
};
export async function reviews(id,method,q,b,session) {
  if(method==='POST') {requireValue(session,401,'Vui lòng đăng nhập để gửi đánh giá.');requireValue(!session.isAdmin,403,'Vui lòng dùng tài khoản khách hàng để gửi đánh giá.')}
  await publicProduct(id);
  if(method==='GET') {
    const where=" FROM ProductReview WHERE ProductId=? AND Status='published'";
    const {count,average}=await one('SELECT count(*) AS count,round(avg(Rating),1) AS average'+where,id);
    return {data:{count,average,reviews:await page(q,'SELECT Id,DisplayName,Rating,Comment,ImagesJson,CreatedAt,(OrderId IS NOT NULL) AS VerifiedPurchase'+where+' ORDER BY CreatedAt DESC,Id',[id],x=>{
      const {imagesJson,...rest}=x;
      const imgs=parseReviewImages(imagesJson);
      return imgs.length?{...rest,images:imgs}:rest;
    },10)}};
  }
  requireValue(method==='POST',404);
  requireValue(Number.isInteger(b.rating) && b.rating>=1 && b.rating<=5,400,'Vui lòng chọn số sao từ 1 đến 5.');
  const userId=session.user.id;
  requireValue(!await one('SELECT Id FROM ProductReview WHERE ProductId=? AND CustomerId=?',id,userId),409,'Bạn đã gửi đánh giá cho sản phẩm này.');
  const images=b.images==null?[]:[...new Set(jsonList(b.images,4,'Tối đa 4 ảnh minh chứng cho mỗi đánh giá.').map(u=>{
    requireValue(typeof u==='string' && reviewImagePattern.test(u),400,'Ảnh minh chứng không hợp lệ.');
    return u;
  }))];
  const order=await one('SELECT o.Id FROM [Order] o JOIN OrderItem i ON i.OrderId=o.Id WHERE i.ProductId=? AND o.CustomerId=? AND '+latestStatus+"='completed' ORDER BY o.CreatedAt DESC LIMIT 1",id,userId);
  insert('ProductReview',{id:randomUUID(),productId:id,customerId:userId,orderId:order?.id,displayName:textField(b.displayName,80,2,'Tên hiển thị cần từ 2 đến 80 ký tự.'),rating:b.rating,comment:textField(b.comment,2000,10,'Nội dung đánh giá cần từ 10 đến 2.000 ký tự.'),imagesJson:JSON.stringify(images),status:'pending',createdAt:now(),version:version()});
  return {data:{status:'pending'}};
}
async function orderDto(o,admin) {
  const event=await one('SELECT Status,Sequence,CreatedAt FROM OrderEvent WHERE OrderId=? ORDER BY Sequence DESC LIMIT 1',o.id);
  const items=await all('SELECT Id,ProductId,ProductName,Sku AS ProductSku,Quantity,UnitPrice,coalesce(LineTotal,UnitPrice*Quantity-DiscountAmount) AS LineTotal FROM OrderItem WHERE OrderId=? ORDER BY LineNumber',o.id);
  const {received,refunded}=await one("SELECT coalesce(sum(CASE WHEN Kind='receipt' THEN Amount END),0) AS received,coalesce(sum(CASE WHEN Kind='refund' THEN Amount END),0) AS refunded FROM PaymentEntry WHERE OrderId=?",o.id);
  const paid=received-refunded, address=[o.addressLine,o.district,o.province].join(', ');
  const common={id:o.id,orderCode:o.orderCode,status:event?.status || 'submitted',createdAt:o.createdAt,subtotal:o.subtotal,shippingFee:o.shippingFee};
  if(admin) {
    const customer=await byId('AppUser',o.customerId);
    return {...common,currentSequence:event?.sequence || 0,customerId:o.customerId,customerName:customer.displayName || o.recipientName,customerEmail:o.email || customer.email || '',
      customerPhone:o.phone,shippingAddress:address,paymentStatus:received>0?'Đã thanh toán':'Chưa thanh toán',grandTotal:o.total,currency:o.currency,customerNote:o.deliveryNote,updatedAt:event?.createdAt || o.createdAt,version:o.version,items};
  }
  return {...common,total:o.total,paymentStatus:paid>=o.total?'Đã thanh toán':paid>0?'Thanh toán một phần':refunded>0?'Đã hoàn tiền':'Chưa thanh toán',
    ...pick(o,['recipientName','email','phone','discountTotal']),address,paymentMethod:o.preferredPaymentMethod,paidAmount:paid,refundedAmount:refunded,
    items:items.map(i=>pick(i,['productName','quantity','unitPrice','lineTotal']))};
}
export async function orders(id,q,session) {
  requireValue(session,401);
  if (!id) requireValue(Number(q.get('pageSize') ?? 10)<=50,400,'Phân trang không hợp lệ.');
  const sql='SELECT * FROM [Order] WHERE CustomerId=?';
  return {data:id?await orderDto(needed(await one(sql+' AND Id=?',session.user.id,id)),false):await page(q,sql+' ORDER BY CreatedAt DESC,Id',[session.user.id],async r=>orderDto(r,false),10)};
}
const contactDto = r=>({...pick(r,['id','version','fullName','email','phone','businessName','serviceType','status','createdAt']),budgetRange:r.budgetRange ?? '',message:r.message ?? ''});
const viewPermissions={reviews:'Products.View',seo:'Seo.View','audit-logs':'AuditLogs.View'};
const customers=`SELECT u.Id,u.DisplayName AS Name,u.Email,coalesce(u.Phone,'') AS Phone,coalesce(u.Address,'') AS Address,
 CASE u.CustomerGroup WHEN 'business' THEN 'Doanh nghiệp' WHEN 'partner' THEN 'Đối tác' ELSE 'Khách lẻ' END AS Status FROM AppUser u
 WHERE NOT EXISTS(SELECT 1 FROM AspNetUserRoles r WHERE r.UserId=u.Id) ORDER BY u.CreatedAt,u.Id`;
const payments=`SELECT e.Id,coalesce(nullif(e.ExternalReference,''),e.Id) AS Name,o.OrderCode AS [Order],o.RecipientName AS Customer,e.Amount AS Total,a.Method,
 substr(e.OccurredAt,1,10) AS Date,CASE e.Kind WHEN 'receipt' THEN 'Đã ghi nhận thu' ELSE 'Đã ghi nhận hoàn' END AS Status
 FROM PaymentEntry e JOIN [Order] o ON e.OrderId=o.Id JOIN PaymentAttempt a ON a.Id=e.PaymentAttemptId ORDER BY e.OccurredAt DESC,e.Id`;

// Filter columns and ordering expressions are fixed by each resource contract.
const listOptions={
  products:['Product',['Name','Sku','Slug'],['CategoryId','BrandId','Domain','IsPublished'],['CreatedAt','Name','Price'],'CreatedAt DESC'],
  categories:['Category',['Name','Code'],[],['DisplayOrder','Name','Code','CreatedAt'],'DisplayOrder ASC,CreatedAt ASC'],
  brands:['Brand',['Name','Code'],[],['Name','Code','CreatedAt'],'Name'],
  articles:['NewsArticle',['Title','AuthorName'],['CategoryCode'],['CreatedAt','Title','PublishedAt'],'CreatedAt DESC'],
  banners:['Banners',['Title','AltText'],[],['DisplayOrder','Title','CreatedAt'],'DisplayOrder DESC'],
  contacts:['ContactInquiry',['FullName','Email','Phone'],['Status'],['CreatedAt','FullName','Status'],'CreatedAt DESC'],
  orders:['Order',['OrderCode','RecipientName','Phone'],[],['CreatedAt','OrderCode','Total'],'CreatedAt DESC'],
  'audit-logs':['AuditLog',[],['Action','EntityType'],['CreatedAt','Action','EntityType'],'CreatedAt DESC'],
  seo:['PageSeo',['Path','Title'],[],['Path'],'Path'],
};
async function filteredList(resource,q) {
  const [table,search,exact,sorts,fallback]=listOptions[resource],args=[],where=[];
  const condition=(clause,v)=>{where.push(clause);args.push(v)};
  const truth=v=>Number(choice(v,['true','false'])==='true');
  if(['products','articles','banners'].includes(resource)) where.push('ArchivedAt IS '+(truth(q.get('isArchived') || 'false')?'NOT NULL':'NULL'));
  if(search.length && q.get('keyword')?.trim()) {
    where.push('('+search.map(containsFolded).join(' OR ')+')');
    args.push(...search.map(()=>fold(q.get('keyword').trim())));
  }
  for(const col of exact) {
    const v=q.get(col[0].toLowerCase()+col.slice(1));
    if(v!=null) condition(col+'=?',col==='IsPublished'?truth(v):v);
  }
  if(resource==='products') {
    for(const [k,op] of [['minPrice','>='],['maxPrice','<=']]) if(q.has(k)) {
      const n=Number(q.get(k));requireValue(Number.isFinite(n));condition('Price'+op+'?',n);
    }
  }
  if(['articles','banners'].includes(resource) && q.has('isPublished')) where.push('PublishedAt IS '+(truth(q.get('isPublished'))?'NOT NULL':'NULL'));
  if(resource==='orders' && q.has('status')) condition("coalesce("+latestStatus+",'submitted')=?",choice(q.get('status'),['submitted','confirmed','processing','dispatched','completed','cancelled']));
  if(resource==='orders' && q.has('paymentStatus')) {
    const paid=choice(q.get('paymentStatus'),['Đã thanh toán','Chưa thanh toán'])==='Đã thanh toán';
    where.push((paid?'':'NOT ')+"EXISTS(SELECT 1 FROM PaymentEntry pe WHERE pe.OrderId=o.Id AND pe.Kind='receipt')");
  }
  if(resource==='audit-logs' && q.has('userEmail')) condition(containsFolded('UserEmail'),fold(q.get('userEmail')));
  if(resource==='orders' || resource==='audit-logs') {
    for(const [k,op] of [['fromDate','>='],['toDate','<=']]) if(q.has(k)) {
      const t=Date.parse(q.get(k));requireValue(Number.isFinite(t));condition('julianday(CreatedAt)'+op+'julianday(?)',new Date(t).toISOString());
    }
    if(q.has('fromDate') && q.has('toDate')) requireValue(Date.parse(q.get('fromDate'))<=Date.parse(q.get('toDate')));
  }
  const by=q.get('sortBy'),col=sorts.find(c=>c.toLowerCase()===by?.toLowerCase() || resource==='banners' && by==='name' && c==='Title');
  if(by) requireValue(col);
  const sort=col?col+(q.get('sortDir')==='asc'?' ASC':' DESC'):fallback;
  const sql='SELECT * FROM ['+table+'] o'+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY '+sort+(resource==='seo'?'':',Id');
  const map=Object.hasOwn(tables,resource)?async r=>editorDto(resource,r.id,false,true):
    resource==='orders'?async r=>orderDto(r,true):resource==='contacts'?contactDto:resource==='seo'?r=>seoDto(r,true):r=>r;
  return page(q,sql,args,map);
}
export async function adminRead(resource,id,action,q,session) {
  permit(session,viewPermissions[resource] || resource[0].toUpperCase()+resource.slice(1)+'.View');
  if(id) {
    if(Object.hasOwn(tables,resource)) return editorDto(resource,id,action==='preview');
    if(resource==='orders') return orderDto(needed(await byId('Order',id)),true);
    if(resource==='contacts') return contactDto(needed(await byId('ContactInquiry',id)));
    requireValue(false,404);
  }
  if(Object.hasOwn(listOptions,resource)) return filteredList(resource,q);
  const lists={
    customers:[customers],payments:[payments],
    reviews:[`SELECT r.Id,r.ProductId,p.Name AS ProductName,r.DisplayName,r.Rating,r.Comment,r.ImagesJson,r.Status,r.CreatedAt,r.Version
      FROM ProductReview r JOIN Product p ON p.Id=r.ProductId WHERE p.ArchivedAt IS NULL ORDER BY (r.Status='pending') DESC,r.CreatedAt DESC,r.Id`,
      r=>{const {imagesJson,...rest}=r;return {...rest,images:parseReviewImages(imagesJson)}}],
  };
  const list=needed(lists[resource]);
  return page(q,list[0],[],list[1]);
}
export async function adminStatus(resource,id,b,s) {
  const definitions={reviews:['Products.Publish','ProductReview',['published','rejected']],contacts:['Contacts.Manage','ContactInquiry',['new','contacted','closed']],orders:['Orders.UpdateStatus','Order',[]]};
  const [permission,table,statuses]=needed(definitions[resource]);permit(s,permission);
  const row=needed(await byId(table,id));checkVersion(row,b.version);
  let data={};
  if(resource==='orders') {
    const latest=await one('SELECT Sequence,Status FROM OrderEvent WHERE OrderId=? ORDER BY Sequence DESC LIMIT 1',id);
    requireValue(latest && latest.sequence===b.expectedSequence,409);
    const transitions={submitted:['confirmed','cancelled'],confirmed:['processing','cancelled'],processing:['dispatched','cancelled'],dispatched:['completed']};
    requireValue(row.submittedAt && transitions[latest.status]?.includes(b.status),400,'Không thể chuyển trạng thái đơn hàng.');
    const createdAt = now(), nextVersion = version();
    insert('OrderEvent',{id:randomUUID(),orderId:id,sequence:latest.sequence+1,status:b.status,actorId:s.user.id,note:optional(b.note,1000),createdAt});
    update(table,id,{version:nextVersion});
    data={...await orderDto(row,true), status:b.status, currentSequence:latest.sequence+1, updatedAt:createdAt, version:nextVersion};
  } else {
    choice(b.status,statuses);
    const nextVersion = version();
    update(table,id,{status:b.status,version:nextVersion,...(resource==='reviews'?{moderatedBy:s.user.id,moderatedAt:now()}:{})});
    if(resource==='contacts') data=contactDto({...row,status:b.status,version:nextVersion});
  }
  audit(s,'UpdateStatus',table,id,{status:row.status ?? null},{status:b.status});
  return {data};
}
export async function saveSeo(b,s) {
  permit(s,'Seo.Manage');requireValue(await publicPath(b.path),400,'Đường dẫn chưa có trang công khai.');
  const old=await one('SELECT * FROM PageSeo WHERE Path=?',b.path);
  if(old) checkVersion(old,b.version);else requireValue(!b.version,409);
  const media=jsonList(b.media,30).map(m=>({url:imageUrl(m?.url),alt:textField(m.alt,500,0),title:textField(m.title,250,0)}));
  requireValue(new Set(media.map(x=>x.url)).size===media.length);
  const data={path:b.path,title:textField(b.title,160,0),description:textField(b.description,500,0),keywords:textField(b.keywords,500,0),media,updatedAt:now(),version:version()};
  run(`INSERT INTO PageSeo(Path,Title,Description,Keywords,MediaJson,UpdatedAt,Version) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(Path) DO UPDATE SET Title=excluded.Title,Description=excluded.Description,Keywords=excluded.Keywords,MediaJson=excluded.MediaJson,UpdatedAt=excluded.UpdatedAt,Version=excluded.Version`,
    data.path,data.title,data.description,data.keywords,JSON.stringify(media),data.updatedAt,data.version);
  audit(s,old?'Update':'Create','PageSeo',createHash('sha256').update(b.path).digest('hex'),seoDto(old,true),data);
  return {data};
}

