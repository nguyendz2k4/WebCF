import { ApiError, requireValue, run, now, transaction, withDatabase } from './db.mjs';
import { auth, emailAddress, sessionFor } from './auth.mjs';
import { catalog } from './catalog.mjs';
import { tables,edit } from './editor.mjs';
import { adminRead, adminStatus, contact, orders, reviews, saveSeo } from './operations.mjs';

export const identityCookie='.AspNetCore.Identity.Application';
const guid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function route(path, method, q, body, credential, scope) {
  const [group,resource,id,action,...extra]=path.split('/');
  requireValue(!extra.length,404);
  const session=await sessionFor(credential,scope);
  if (group==='auth' && !id) {
    const post=['login','logout','register','forgot-password','reset-password','change-password'];
    requireValue(method==='GET' && resource==='me' || method==='POST' && post.includes(resource),404);
    return auth(resource,body,session,scope);
  }
  if (group==='catalog' && method==='GET' && !action && ['products','articles','seo','brands','categories'].includes(resource)) return {data:await catalog(resource,id,q)};
  if(path==='public/banners' && method==='GET') return {data:await catalog('banners',null,q)};
  if(path==='contacts' && method==='POST') return contact(body);
  if(path==='newsletter/subscriptions' && method==='POST') {
    run('INSERT INTO NewsletterSubscription(Email,CreatedAt) VALUES(?,?) ON CONFLICT(Email) DO NOTHING',emailAddress(body.email),now());
    return {data:{}};
  }
  if(group==='orders' && !id && (!resource || guid.test(resource)) && method==='GET') return orders(resource?.toLowerCase(),q,session);
  if(group==='products' && guid.test(resource) && id==='reviews' && !action && ['GET','POST'].includes(method)) return reviews(resource.toLowerCase(),method,q,body,session);
  requireValue(group==='admin' && resource,404);
  requireValue(session,401); requireValue(session.isAdmin,403);
  if (path==='admin/workspace' && method==='GET') throw new ApiError(410,'API snapshot đã ngừng hỗ trợ.');
  const editable=Object.hasOwn(tables,resource), known=editable || ['seo','reviews','orders','contacts','payments','customers','audit-logs'].includes(resource);
  requireValue(known,404);
  const itemId=guid.test(id)?id.toLowerCase():null;
  if(method==='GET' && (!id || itemId) && (!action || action==='preview' && ['products','banners','articles'].includes(resource))) return {data:await adminRead(resource,itemId,action,q,session)};
  if(resource==='seo' && !id && method==='PUT') return saveSeo(body,session);
  if(itemId && action==='status' && method==='PATCH' && ['orders','contacts','reviews'].includes(resource)) return adminStatus(resource,itemId,body,session);
  if (editable) {
    if(method==='POST' && (!id || resource==='products' && id==='editor' && !action)) return edit(resource,null,method,id,body,session);
    if(itemId && ((!action && ['PUT','DELETE'].includes(method)) || resource==='products' && method==='PUT' && action==='editor'
      || method==='PATCH' && (resource==='products' && action==='price' || ['products','banners','articles'].includes(resource) && action==='publish'))) return edit(resource,itemId,method,action,body,session);
  }
  throw new ApiError(404);
}
async function rate(db, method, path) {
  const minute = Math.floor(Date.now() / 60000);
  const read = method === 'GET', login = path.startsWith('auth/') && !read;
  const scope = login ? 'auth' : read ? 'read' : 'write';
  const increment = db.prepare('INSERT INTO RateWindow(scope,minute,count) VALUES(?,?,1) ON CONFLICT(scope) DO UPDATE SET minute=excluded.minute,count=CASE WHEN RateWindow.minute=excluded.minute THEN RateWindow.count+1 ELSE 1 END RETURNING count');
  const [total, scoped] = await db.batch([increment.bind('all', minute), increment.bind(scope, minute)]);
  return total.results[0].count <= 300 && scoped.results[0].count <= (login ? 20 : read ? 240 : 60);
}
export async function dispatch(db, path, method, query, body, credential, scope, limit=true) {
  const headers=new Headers({'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'});
  try {
    if(limit && !await rate(db,method,path)) {headers.set('Retry-After','60');throw new ApiError(429)}
    if(method!=='GET') requireValue(body && typeof body==='object' && !Array.isArray(body));
    const r=await withDatabase(db, () => transaction(async () => route(path,method,query,body,credential,scope)));
    if(r.cookie!==undefined) {
      const ageAttr = !r.cookie ? '; Max-Age=0' : (Number.isSafeInteger(r.maxAge) && r.maxAge > 0 ? `; Max-Age=${r.maxAge}` : '');
      headers.append('Set-Cookie',identityCookie+'='+r.cookie+'; Path=/; HttpOnly; SameSite=Lax'+ageAttr+(process.env.NODE_ENV==='production'?'; Secure':''));
    }
    return Response.json({success:(r.status ?? 200)<400,data:r.data ?? null,message:r.message ?? null},{status:r.status || 200,headers});
  } catch(e) {
    const invalidInput = e instanceof SyntaxError || e instanceof TypeError || /constraint failed/i.test(e.message);
    const status=e instanceof ApiError?e.status:invalidInput?400:503;
    if(status===503) console.error('Aura database request failed',e.code || e.name);
    return Response.json({success:false,message:e instanceof ApiError?e.message:status===400?'Dữ liệu không hợp lệ hoặc đã tồn tại.':'Dịch vụ tạm thời chưa sẵn sàng.'},{status,headers});
  }
}

