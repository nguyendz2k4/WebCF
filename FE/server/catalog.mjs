import { containsFolded, fold } from './search.mjs';
import { one, all, page, needed, requireValue, pick } from './db.mjs';
export const productSelect = `SELECT p.*, c.Name AS CategoryName,c.Code AS CategoryCode,b.Name AS BrandName,b.Code AS BrandCode
 FROM Product p JOIN Category c ON p.CategoryId=c.Id JOIN Brand b ON p.BrandId=b.Id`;
export const visible = 'p.ArchivedAt IS NULL AND p.IsPublished=1 AND c.IsActive=1 AND b.IsActive=1';
export const publicProduct = async id => needed(await one(productSelect + ' WHERE '+visible+' AND p.Id=?',id));

const contentShape = {specificationGroups:[], highlights:[], sections:[]};
function readContent(json) {
  if (!json) return contentShape;
  // The C# editor serialized nested content using CLR (PascalCase) names.
  return {...contentShape,...JSON.parse(json,(_k,v)=>v && typeof v==='object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).map(([k,x])=>[k[0].toLowerCase()+k.slice(1),x])) : v)};
}
export async function productDto(p, admin=false, suppliedImages) {
  const images=suppliedImages ?? (await all('SELECT Url FROM ProductMedia WHERE ProductId=? ORDER BY Position,Id',p.id)).map(x=>x.url);
  const content=readContent(p.contentJson);
  if (admin) {
    const {contentJson,legacyId,categoryCode,brandCode,...dto}=p;
    return {...dto,content,images};
  }
  const suitableFor=(await all('SELECT u.Code FROM ProductUseCase j JOIN UseCase u ON u.Id=j.UseCaseId WHERE j.ProductId=? AND u.IsActive=1 ORDER BY u.DisplayOrder,u.Code',p.id)).map(x=>x.code);
  return {...pick(p,['id','slug','createdAt','sku','domain','categoryName','isFeatured','leadTimeNotice']),title:p.name,
    category:p.categoryCode,brand:p.brandName,priceType:p.priceMode,price:p.price ?? 0,
    formattedPrice:p.priceMode==='contact'?'Liên hệ báo giá':new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(p.price),
    description:p.shortDescription,inStock:p.isAvailableForOrder,images,content,suitableFor,
    specs:p.domain==='equipment'?{...pick(p,['boiler','boilerCapacity','pump','voltage','dimensions','warranty']),groups:p.groupsCount,power:p.powerLabel,weight:p.weightLabel,dailyCapacity:p.dailyCapacityLabel}:null,
    beanDetails:p.domain==='ingredients'?{...pick(p,['origin','subRegion','altitude','process','roastProfile','cuppingScore','unitSize','caseSize','shelfLife']),flavorNotes:p.flavorNotesJson?JSON.parse(p.flavorNotesJson):null}:null};
}
export function articleDto(r,admin=false) {
  if (admin) return {...r,isPublished:r.publishedAt!=null};
  return {...pick(r,['id','slug','title','excerpt','authorName','authorRole','leadParagraph','publishedAt']),category:r.categoryCode,
    coverImage:r.coverImageUrl,authorAvatar:r.authorAvatarUrl,readTime:r.readTimeMinutes,tags:JSON.parse(r.tagsJson),content:r.sectionsJson};
}
export function seoDto(row,admin=false) {
  if (!row) return null;
  return {...pick(row,admin?['path','title','description','keywords','updatedAt','version']:['path','title','description','keywords']),media:JSON.parse(row.mediaJson)};
}
const staticPaths=['/','/products','/news','/contact','/terms','/privacy-policy','/chinh-sach-doi-tra','/chinh-sach-van-chuyen','/danh-muc/equipment','/danh-muc/ingredients',
  '/news/category/new-products','/news/category/market-trends','/news/category/barista-tech'];
export async function publicPath(path) {
  if (staticPaths.includes(path)) return true;
  if (typeof path!=='string' || path.length>450 || !/^\/(?:products|news|thuong-hieu|danh-muc\/(?:equipment|ingredients))\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)) return false;
  const [,group,slug,code]=path.split('/');
  if (group==='danh-muc') return one('SELECT 1 FROM Category WHERE IsActive=1 AND Domain=? AND Code=?',slug,code);
  if (group==='thuong-hieu') return one('SELECT 1 FROM Brand WHERE IsActive=1 AND Code=?',slug);
  if (group==='news') return one('SELECT 1 FROM NewsArticle WHERE PublishedAt IS NOT NULL AND ArchivedAt IS NULL AND Slug=?',slug);
  return one(productSelect+' WHERE '+visible+' AND p.Slug=?',slug);
}
export const bannerPublic = b=>pick(b,['id','title','imageUrl','linkUrl','altText','displayOrder']);
export async function catalog(resource,slug,q) {
  const where=[], args=[];
  const add=(condition,value)=>{where.push(condition);args.push(value)};
  const filter=(key,column)=>{if(q.has(key)) add(column+'=?',q.get(key))};
  const search=(...cols)=>{
    if(!q.get('keyword')?.trim()) return;
    where.push('('+cols.map(containsFolded).join(' OR ')+')');
    args.push(...cols.map(()=>fold(q.get('keyword').trim())));
  };
  let sql, sort, sorts, map=x=>x;
  if (resource==='seo' && !slug) {
    const path=q.get('path');
    return await publicPath(path)?seoDto(await one('SELECT * FROM PageSeo WHERE Path=?',path)):null;
  }
  if (resource==='products') {
    sql=productSelect;where.push(visible); map=async r=>productDto(r);
    if (slug) return map(needed(await one(sql+' WHERE '+visible+' AND p.Slug=?',slug)));
    if(q.has('minPrice') && q.has('maxPrice')) requireValue(Number(q.get('minPrice'))<=Number(q.get('maxPrice')));
    filter('domain','p.Domain');filter('categoryCode','c.Code');filter('brandCode','b.Code');
    if (q.get('featuredOnly')==='true') where.push('p.IsFeatured=1');
    for (const [k,op] of [['minPrice','>='],['maxPrice','<=']]) if(q.has(k)) {const n=Number(q.get(k));requireValue(Number.isFinite(n));add('p.Price'+op+'?',n)}
    search('p.Name','p.ShortDescription');
    sort='p.IsFeatured DESC,p.CreatedAt DESC,p.Id';sorts={name:'p.Name',price:'p.Price',createdAt:'p.CreatedAt'};
  } else if (resource==='articles') {
    sql='SELECT * FROM NewsArticle';where.push('PublishedAt IS NOT NULL AND ArchivedAt IS NULL');map=r=>articleDto(r);
    if(slug) return map(needed(await one(sql+' WHERE '+where[0]+' AND Slug=?',slug)));
    sort='PublishedAt DESC,Id';sorts={title:'Title',publishedAt:'PublishedAt',createdAt:'CreatedAt'};
    search('Title','Excerpt');
  } else if (resource==='brands' || resource==='categories') {
    const category=resource==='categories';
    sql=category?'SELECT Id,Code,Name,Domain,DisplayOrder FROM Category':'SELECT Id,Code,Name FROM Brand';where.push('IsActive=1');
    if(category) filter('domain','Domain');
    search('Name','Code');
    sort=category?'DisplayOrder ASC,CreatedAt ASC,Id ASC':'Name,Id';sorts={name:'Name',code:'Code',createdAt:'CreatedAt',...(category?{displayOrder:'DisplayOrder'}:{})};
  } else if (resource==='banners') {
    sql='SELECT * FROM Banners';where.push('ArchivedAt IS NULL AND PublishedAt IS NOT NULL');search('Title','AltText');
    sort=q.get('sortDir')==='asc'?'DisplayOrder,Id':'DisplayOrder DESC,Id';sorts={name:'Title',title:'Title',createdAt:'CreatedAt',displayOrder:'DisplayOrder'};map=bannerPublic;
  } else requireValue(false,404);
  requireValue(!slug,404);
  if(q.has('sortBy')) {
    const field=sorts[q.get('sortBy')];requireValue(typeof field==='string');
    sort=field+(q.get('sortDir')==='asc'?' ASC':' DESC')+(resource==='products'?',p.Id':',Id');
  }
  return page(q,sql+' WHERE '+where.join(' AND ')+' ORDER BY '+sort,args,map);
}

