import { randomUUID } from 'node:crypto';
import { sanitizeArticleHtml } from '../src/lib/article-html.ts';
import { youtubeEmbedUrl } from '../src/lib/article-content.ts';
import { isSafeImageUrl } from '../src/lib/security.ts';
import { all, byId, one, insert, update, run, needed, requireValue, textField, optional, jsonList, choice, checkVersion, version, now, audit, projectedRow } from './db.mjs';
import { articleDto, productDto, productSelect, bannerPublic } from './catalog.mjs';
import { permit } from './auth.mjs';

export const tables={products:'Product',articles:'NewsArticle',categories:'Category',brands:'Brand',banners:'Banners'};
const domains=['equipment','ingredients'];
export function imageUrl(value) {
  requireValue(typeof value==='string' && value.length<=1000 && !/[\\\x00-\x20]/.test(value) && isSafeImageUrl(value),400,'Đường dẫn ảnh không hợp lệ.');
  return value;
}
function slug(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,160) || 'san-pham';
}
const bool=(v, fallback=false)=>{requireValue(v==null || typeof v==='boolean');return v ?? fallback};
const integer=(v,min,max)=>{requireValue(Number.isSafeInteger(v) && v>=min && v<=max);return v};
const equipment={groupsCount:0,boiler:200,boilerCapacity:120,pump:150,powerLabel:100,voltage:16,dimensions:120,weightLabel:80,warranty:200,dailyCapacityLabel:150};
const beans={origin:150,subRegion:150,altitude:100,process:150,roastProfile:20,cuppingScore:0,flavorNotesJson:4000,unitSize:100,caseSize:100,shelfLife:150};
function richContent(c) {
  requireValue(c && typeof c==='object');
  const specificationGroups=jsonList(c.specificationGroups,10).map(g=>({name:textField(g?.name,100),items:jsonList(g.items,30).map(i=>({label:textField(i?.label,100),value:textField(i.value,500)}))}));
  const highlights=jsonList(c.highlights,20).map(x=>textField(x,500));
  const sections=jsonList(c.sections,20).map(s=>({heading:textField(s?.heading ?? '',200,0),text:textField(s?.text ?? '',10000,0),imageUrl:s?.imageUrl?imageUrl(s.imageUrl):null,imageCaption:optional(s?.imageCaption,300)}));
  return JSON.stringify({specificationGroups,highlights,sections});
}
function priceValues(b) {
  const priceMode=choice(b.priceMode,['from','fixed','contact']);
  if (priceMode==='contact') requireValue(b.price==null);
  return {priceMode,price:priceMode==='contact'?null:integer(b.price,0,999999999999)};
}
async function publishable(p,images) {
  requireValue(images.length && (p.domain==='equipment'?p.warranty:p.unitSize)?.trim()
    && (await byId('Category',p.categoryId))?.isActive && (await byId('Brand',p.brandId))?.isActive,400,'Kiểm tra ảnh, bảo hành hoặc quy cách đóng gói, danh mục và thương hiệu trước khi xuất bản.');
}
async function saveProduct(b,old,id,action,session) {
  const editor=action==='editor';
  if(action==='price') return priceValues(b);
  if(action==='publish') {
    const published=bool(b.isPublished);
    if (published) await publishable(old,old.images);
    return {isPublished:published,updatedAt:now()};
  }
  const name=textField(b.name,250),domain=choice(b.domain,domains);
  const category=await byId('Category',textField(b.categoryId,36)),brand=await byId('Brand',textField(b.brandId,36));
  requireValue(category?.isActive && category.domain===domain && brand?.isActive,400,'Chọn thương hiệu và danh mục đang hoạt động thuộc đúng nhóm.');
  const p={name,domain,categoryId:category.id,brandId:brand.id,shortDescription:sanitizeArticleHtml(textField(b.shortDescription,2000)),
    isFeatured:bool(b.isFeatured),isAvailableForOrder:bool(b.isAvailableForOrder),leadTimeNotice:optional(b.leadTimeNotice,300),updatedAt:now()};
  if(!old) {
    const compact=id.replaceAll('-','');
    p.slug=slug(name).slice(0,127).replace(/-$/,'')+'-'+compact;
    p.sku='SP-'+compact.toUpperCase();
    if (!editor && b.slug) {
      const requested=slug(textField(b.slug,160));
      p.slug=await one('SELECT 1 FROM Product WHERE Slug=?',requested)?requested.slice(0,127).replace(/-$/,'')+'-'+compact:requested;
    }
    if (!editor && b.sku) p.sku=textField(b.sku,60);
  } else if (!editor) {
    if(b.slug) p.slug=slug(textField(b.slug,160));
    if(b.sku) p.sku=textField(b.sku,60);
  }
  if(editor || !old) Object.assign(p,priceValues(b));
  if(editor) {
    p.contentJson=richContent(b.content ?? {specificationGroups:[],highlights:[],sections:[]});
    p.isPublished=bool(b.isPublished);
    if (old?.isPublished || p.isPublished) permit(session,'Products.Publish');
    if (old && (old.price!==p.price || old.priceMode!==p.priceMode)) permit(session,'Products.EditPrice');
  }
  const allowed=domain==='equipment'?equipment:beans;
  for(const [key,max] of Object.entries({...equipment,...beans})) {
    const value=b[key];
    if(!(key in allowed) || value==null) p[key]=null;
    else if(key==='groupsCount') p[key]=integer(value,1,2147483647);
    else if(key==='cuppingScore') {requireValue(typeof value==='number' && value>=0 && value<=100);p[key]=value}
    else p[key]=optional(value,max);
  }
  if (p.flavorNotesJson) requireValue(jsonList(p.flavorNotesJson,30).every(x=>typeof x==='string' && x.length<=100));
  const images=b.images==null && !editor?(old?.images || []):[...new Set(jsonList(b.images,30).map(imageUrl))];
  if (p.isPublished ?? old?.isPublished) await publishable(p,images);
  return {...p,images};
}
function article(b) {
  const sections=jsonList(textField(b.sectionsJson,20000),40);
  for (const s of sections) {
    requireValue(s && Array.isArray(s.body) && s.body.every(x=>typeof x==='string'));
    for (const k of ['heading','pullQuote','videoUrl']) requireValue(s[k]===undefined || typeof s[k]==='string');
    if(s.keyPoints!==undefined) requireValue(Array.isArray(s.keyPoints) && s.keyPoints.every(x=>typeof x==='string'));
    if(s.image!==undefined) {imageUrl(s.image?.url);textField(s.image.caption,20000,0);optional(s.image.alt,20000);optional(s.image.title,20000)}
    if(s.videoUrl) requireValue(youtubeEmbedUrl(s.videoUrl));
    if(s.bodyFormat!==undefined) {
      requireValue(s.bodyFormat==='html');
      let level=2;
      for (const match of s.body.join('').matchAll(/<h([34])\b/gi)) {requireValue(s.heading?.trim() && +match[1]<=level+1);level=+match[1]}
      s.body=s.body.map(sanitizeArticleHtml);
    }
  }
  const tags=jsonList(b.tagsJson ?? '[]',100);requireValue(tags.every(x=>typeof x==='string'));
  const title=textField(b.title,250);
  return {title,slug:slug(b.slug || title),excerpt:sanitizeArticleHtml(textField(b.excerpt,1000)),categoryCode:choice(b.categoryCode,['new-products','market-trends','barista-tech']),
    coverImageUrl:imageUrl(b.coverImageUrl),authorName:textField(b.authorName,150),authorRole:textField(b.authorRole,200),authorAvatarUrl:b.authorAvatarUrl?imageUrl(b.authorAvatarUrl):null,
    readTimeMinutes:integer(b.readTimeMinutes,1,2147483647),tagsJson:JSON.stringify(tags),leadParagraph:sanitizeArticleHtml(textField(b.leadParagraph,20000,0)),
    sectionsJson:JSON.stringify(sections),isFeatured:bool(b.isFeatured)};
}
function bannerLink(s) {
  textField(s,2048);
  requireValue(!/[\\\x00-\x1f]/.test(s) && (/^\/(?!\/)/.test(s) || /^https?:\/\//i.test(s)));
  return s;
}
export async function editorDto(resource,id,preview=false,includeArchived=false,projected=null,images=null) {
  if (projected && resource === 'products') {
    const category = await byId('Category', projected.categoryId);
    const brand = await byId('Brand', projected.brandId);
    return productDto({...projected, categoryName:category.name, brandName:brand.name}, true, images);
  }
  if(resource==='products') return productDto(needed(await one(productSelect+' WHERE p.Id=?'+(includeArchived?'':' AND p.ArchivedAt IS NULL'),id)),!preview);
  const row=projected ?? needed(await byId(tables[resource],id));
  if(resource==='articles') return articleDto(row,!preview);
  if(resource==='banners') return preview?bannerPublic(row):{...row,isPublished:!!row.publishedAt,isArchived:!!row.archivedAt};
  const key=resource==='brands'?'BrandId':'CategoryId';
  return {...row,productsCount:(await one('SELECT count(*) AS n FROM Product WHERE ArchivedAt IS NULL AND '+key+'=?',id)).n};
}
export async function edit(resource,id,method,action,b,session) {
  const table=tables[resource], group=resource[0].toUpperCase()+resource.slice(1);
  const taxonomy=resource==='brands' || resource==='categories';
  const privilege=taxonomy?'Manage':method==='DELETE'?'Delete':action==='publish'?'Publish':action==='price'?'EditPrice':method==='POST'?'Create':resource==='products'?'EditGeneral':'Edit';
  permit(session,group+'.'+privilege);
  const old=id?await editorDto(resource,id):null;
  if(old) checkVersion(old,b.version);
  if(old?.archivedAt) requireValue(false,409,'Nội dung đã lưu trữ.');
  if((old?.isPublished || old?.publishedAt) && (method==='PUT' && action!=='editor' || action==='price'))
    requireValue(false,409,'Cần chuyển về bản nháp trước khi sửa.');
  id ||= randomUUID();
  let changes;
  if(method==='DELETE') changes=taxonomy?{isActive:false}:{archivedAt:now(),...(resource==='products'?{isPublished:false}:{publishedAt:null})};
  else if(resource==='products') changes=await saveProduct(b,old,id,action,session);
  else if(action==='publish') changes={publishedAt:bool(b.isPublished)?old.publishedAt || now():null};
  else if(resource==='articles') {
    changes=article(b);
    if(!old && await one('SELECT 1 FROM NewsArticle WHERE Slug=?',changes.slug)) changes.slug=changes.slug.slice(0,153)+'-'+id.slice(0,6);
  }
  else if(resource==='banners') changes={title:textField(b.title,200),imageUrl:bannerLink(b.imageUrl),linkUrl:b.linkUrl?bannerLink(b.linkUrl):null,altText:textField(b.altText,300),displayOrder:integer(b.displayOrder ?? 0,0,100000)};
  else {
    const name=textField(b.name,120);
    const collator=new Intl.Collator('vi',{sensitivity:'base'});
    const dupLabel=resource==='brands'?'Tên thương hiệu đã tồn tại.':'Tên danh mục đã tồn tại.';
    requireValue(!(await all('SELECT Name FROM '+table+' WHERE Id<>?',id)).some(r=>collator.compare(r.name,name)===0),400,dupLabel);
    let code;
    if (b.code!=null && String(b.code).trim()!=='') {
      code=textField(b.code,60).toLowerCase();
      requireValue(/^[a-z0-9_-]+$/.test(code));
      requireValue(!await one('SELECT 1 FROM '+table+' WHERE Code=? AND Id<>?',code,id),400,'Mã đã tồn tại.');
    } else if (old?.code) {
      code=old.code;
    } else {
      const baseCode=slug(name).slice(0,50).replace(/-$/,'') || (resource==='categories'?'danh-muc':'thuong-hieu');
      code=baseCode;
      for (let suffix=2; await one('SELECT 1 FROM '+table+' WHERE Code=? AND Id<>?',code,id); suffix++) {
        code=`${baseCode}-${suffix}`;
      }
    }
    changes={name,code,isActive:bool(b.isActive,true)};
    if(resource==='categories') {
      const nextOrder=b.displayOrder==null || b.displayOrder===''
        ? (old?.displayOrder ?? ((await one('SELECT coalesce(max(DisplayOrder),0)+1 AS n FROM Category'))?.n || 1))
        : integer(b.displayOrder,0,2147483647);
      Object.assign(changes,{domain:choice(b.domain,domains),displayOrder:nextOrder});
    }
  }
  const {images,...values}=changes;
  values.version=version();
  const savedValues = old ? values : {id, createdAt:now(), ...values};
  if(old) update(table,id,savedValues);
  else insert(table,savedValues);
  if(images && JSON.stringify(images)!==JSON.stringify(old?.images)) {
    run('DELETE FROM ProductMedia WHERE ProductId=?',id);
    images.forEach((url,position)=>insert('ProductMedia',{id:randomUUID(),productId:id,url,position,createdAt:now()}));
  }
  const result = method === 'DELETE' ? {id} : await editorDto(resource, id, false, false,
    await projectedRow(table, id, savedValues, !!old), images ?? old?.images ?? []);
  audit(session,method==='POST'?'Create':method==='DELETE'?'Archive':action || 'Update',table,id,old,result);
  return {data:result,status:method==='POST' && !action?201:200};
}

