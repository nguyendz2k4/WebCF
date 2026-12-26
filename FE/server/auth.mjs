import { createHash, createHmac, pbkdf2Sync, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { all, one, run, insert, update, byId, now, version, textField, optional, requireValue } from './db.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const roles = ['SuperAdmin', 'AdminAssistant', 'ContentEditor'];
const rights = {
  Products: ['View','Create','EditGeneral','EditPrice','Publish','Delete'], Categories: ['View','Manage'], Brands: ['View','Manage'],
  Orders: ['View','UpdateStatus'], Payments: ['View'], Customers: ['View','Manage'], Articles: ['View','Create','Edit','Publish','Delete'],
  Contacts: ['View','Manage'], Seo: ['View','Manage'], Banners: ['View','Create','Edit','Publish','Delete'], Inventory: ['View','Update'], AuditLogs: ['View'],
};
const allRights = Object.entries(rights).flatMap(([group, actions]) => actions.map(action => 'Permissions.' + group + '.' + action));
const failed = message => ({ status: 400, message });
const invalid = 'Email hoặc mật khẩu không chính xác.';
const badReset = 'Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.';
export function emailAddress(raw) {
  const email = textField(raw, 254);
  requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, 'Email không hợp lệ.');
  return email;
}
function strong(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 128 && new Set(value).size >= 5 && !/password|123456|qwerty|auracoffee/i.test(value);
}
function checkStrong(value) { requireValue(strong(value), 400, 'Mật khẩu cần 8–128 ký tự, ít nhất 5 ký tự khác nhau và không chứa chuỗi phổ biến.'); }

// Identity V3 encodes the PRF, iteration count and salt length in network byte order.
export function passwordHash(password) {
  const salt = randomBytes(16), header = Buffer.alloc(13);
  header[0] = 1; header.writeUInt32BE(2, 1); header.writeUInt32BE(100000, 5); header.writeUInt32BE(salt.length, 9);
  return Buffer.concat([header, salt, pbkdf2Sync(password, salt, 100000, 32, 'sha512')]).toString('base64');
}
export function verifyPassword(password, encoded) {
  const raw = Buffer.from(encoded || '', 'base64');
  if (!raw.length || typeof password !== 'string' || password.length > 128) return false;
  if (raw[0] === 0 && raw.length === 49) return timingSafeEqual(raw.subarray(17), pbkdf2Sync(password, raw.subarray(1,17), 1000, 32, 'sha1'));
  if (raw[0] !== 1 || raw.length < 45) return false;
  const alg = ['sha1','sha256','sha512'][raw.readUInt32BE(1)], rounds = raw.readUInt32BE(5), saltLen = raw.readUInt32BE(9);
  if (!alg || rounds < 1 || rounds > 10000000 || saltLen < 16 || saltLen > raw.length - 29) return false;
  const expected = raw.subarray(13 + saltLen);
  return timingSafeEqual(expected, pbkdf2Sync(password, raw.subarray(13, 13 + saltLen), rounds, expected.length, alg));
}
export function totp(key, step) {
  const bits = [...key.toUpperCase()].map(c => { const v = alphabet.indexOf(c); requireValue(v >= 0); return v.toString(2).padStart(5,'0'); }).join('');
  const bytes = Buffer.from((bits.match(/.{8}/g) || []).map(s => parseInt(s, 2))), counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', bytes).update(counter).digest();
  return ((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000).toString().padStart(6,'0');
}
async function profile(u) {
  const grants = (await all('SELECT r.Name FROM AspNetRoles r JOIN AspNetUserRoles ur ON ur.RoleId=r.Id WHERE ur.UserId=?', u.id)).map(r => r.name);
  const permissions = grants.includes('SuperAdmin') ? allRights : (await all(`SELECT ClaimValue FROM AspNetUserClaims WHERE UserId=? AND lower(ClaimType)='permission'
    UNION SELECT c.ClaimValue FROM AspNetRoleClaims c JOIN AspNetUserRoles r ON r.RoleId=c.RoleId WHERE r.UserId=? AND lower(c.ClaimType)='permission'`,u.id,u.id)).map(r=>r.claimValue);
  return { user: { id:u.id, name:u.displayName, email:u.email, role:u.customerPersona || 'guest', phone:u.phone, avatar:u.avatarUrl, shopName:u.shopName },
    isAdmin:grants.some(r=>roles.includes(r)), permissions };
}
export async function sessionFor(secret, scope) {
  if (!secret || secret.length>16384) return null;
  const s = await one(`SELECT s.Id,s.UserId,s.CreatedAt,s.ExpiresAt,s.MfaVerified,t.stamp FROM SessionToken t JOIN AuthSession s ON s.Id=t.sessionId
    WHERE t.digest=? AND t.scope=? AND s.RevokedAt IS NULL AND julianday(s.ExpiresAt)>julianday('now')`, hash(secret),scope);
  if (!s) return null;
  if (secret.includes('.') && JSON.parse(Buffer.from(secret.split('.')[1],'base64url')).exp <= Date.now()/1000) return null;
  const u = await byId('AppUser', s.userId);
  if (!u || u.disabledAt || Date.parse(u.lockoutEnd) > Date.now() || u.securityStamp !== s.stamp) return null;
  const result = await profile(u);
  const privileged = result.isAdmin || result.permissions.length > 0;
  if ((privileged || u.twoFactorEnabled) && !(s.mfaVerified && u.twoFactorEnabled)) return null;
  let renewedCookie;
  if (scope !== 'direct') {
    const createdMs = Date.parse(s.createdAt), expiresMs = Date.parse(s.expiresAt);
    const fullSeconds = (privileged ? 14 : 30) * 86400;
    if (Number.isFinite(createdMs) && Number.isFinite(expiresMs) && expiresMs - createdMs > 2 * 86400 * 1000 && expiresMs - Date.now() < (fullSeconds * 1000) / 2) {
      update('AuthSession', s.id, { expiresAt: new Date(Date.now() + fullSeconds * 1000).toISOString() });
      renewedCookie = { value: secret, maxAge: fullSeconds };
    }
  }
  return { ...result, sessionId:s.id, ...(renewedCookie ? { renewedCookie } : {}) };
}
export function permit(session, suffix) {
  requireValue(session,401);
  requireValue(session.isAdmin && session.permissions.includes('Permissions.' + suffix),403);
}
function failAttempt(u, message) {
  const count = u.accessFailedCount + 1;
  update('AppUser', u.id, { lockoutEnabled:1, accessFailedCount:count >= 5 ? 0 : count, lockoutEnd:count >= 5 ? new Date(Date.now()+600000).toISOString() : null });
  return failed(message);
}
function challenge(u, purpose, secret, minutes) {
  const t = token();
  run('DELETE FROM AuthChallenge WHERE expires<=?', Date.now());
  insert('AuthChallenge',{ digest:hash(t), userId:u.id,purpose,secret,stamp:u.securityStamp,expires:Date.now()+minutes*60000 });
  return t;
}
async function lookup(u, purpose, value) {
  if (typeof value !== 'string' || value.length > 4096) return null;
  return one('SELECT * FROM AuthChallenge WHERE digest=? AND purpose=? AND userId=? AND stamp IS ? AND expires>?',hash(value),purpose,u.id,u.securityStamp,Date.now());
}
async function identityToken(userId,name) {
  return (await one("SELECT Value FROM AspNetUserTokens WHERE UserId=? AND LoginProvider='[AspNetUserStore]' AND Name=?",userId,name))?.value;
}
function saveIdentityToken(userId,name,value) {
  run("INSERT INTO AspNetUserTokens(UserId,LoginProvider,Name,Value) VALUES(?,'[AspNetUserStore]',?,?) ON CONFLICT(UserId,LoginProvider,Name) DO UPDATE SET Value=excluded.Value",userId,name,value);
}
function changePassword(u, password) {
  const stamp = randomUUID();
  update('AppUser',u.id,{ passwordHash:passwordHash(password),securityStamp:stamp,accessFailedCount:0,lockoutEnd:null,version:version() });
  run('UPDATE AuthSession SET RevokedAt=? WHERE UserId=? AND RevokedAt IS NULL',now(),u.id);
  run('DELETE FROM AuthChallenge WHERE userId=?',u.id);
  u.securityStamp=stamp;
}
async function login(u, b, scope) {
  if (!u || u.disabledAt) return failed(invalid);
  if (Date.parse(u.lockoutEnd)>Date.now()) return failed('Tài khoản đã bị tạm khóa. Vui lòng thử lại sau.');
  if (!verifyPassword(b.password,u.passwordHash)) return failAttempt(u,invalid);
  const data=await profile(u), privileged=data.isAdmin || data.permissions.length>0;
  const requiresMfa=!!(privileged || u.twoFactorEnabled), requiresPasswordChange=!strong(b.password);
  const prompt={ requiresMfa, requiresPasswordChange };
  let key, recoveryCodes;
  if (b.newPassword != null) checkStrong(b.newPassword);
  if (requiresMfa && !u.twoFactorEnabled) {
    if (!b.setupToken) {
      key=Array.from(randomBytes(32),b=>alphabet[b & 31]).join('');
      return {data:{...prompt,sharedKey:key,setupToken:challenge(u,'enroll',key,5)}};
    }
    key=(await lookup(u,'enroll',b.setupToken))?.secret;
    if (!key) return failed('Thiết lập MFA đã hết hạn. Hãy bắt đầu lại.');
  }
  if (requiresPasswordChange && !b.newPassword || requiresMfa && !b.twoFactorCode && !b.recoveryCode) return {data:prompt};
  if (requiresMfa) {
    const clock=Math.floor(Date.now()/30000), last=(await one('SELECT LastTimeStep FROM AuthMfaState WHERE UserId=?',u.id))?.lastTimeStep ?? -1;
    const authenticator=key || await identityToken(u.id,'AuthenticatorKey');
    const step = authenticator && b.twoFactorCode ? [clock-1,clock,clock+1].find(t=>t>last && totp(authenticator,t)===b.twoFactorCode) : undefined;
    if (step != null) run('INSERT INTO AuthMfaState(UserId,LastTimeStep) VALUES(?,?) ON CONFLICT(UserId) DO UPDATE SET LastTimeStep=excluded.LastTimeStep',u.id,step);
    else {
      const codes=(await identityToken(u.id,'RecoveryCodes') || '').split(';').filter(Boolean);
      if (key || !b.recoveryCode || !codes.includes(b.recoveryCode)) return failAttempt(u,'Mã xác minh không hợp lệ hoặc đã dùng.');
      saveIdentityToken(u.id,'RecoveryCodes',codes.filter(c=>c!==b.recoveryCode).join(';'));
    }
    if (key) {
      saveIdentityToken(u.id,'AuthenticatorKey',key);
      recoveryCodes=Array.from({length:10},()=>randomBytes(8).toString('hex'));
      saveIdentityToken(u.id,'RecoveryCodes',recoveryCodes.join(';'));
      update('AppUser',u.id,{twoFactorEnabled:1});
      run("DELETE FROM AuthChallenge WHERE userId=? AND purpose='enroll'",u.id);
    }
  }
  if (b.newPassword) changePassword(u,b.newPassword);
  const remember = b.rememberMe !== false;
  const ttlSeconds = remember ? (privileged ? 14 : 30) * 86400 : (privileged ? 12 : 24) * 3600;
  const secret=token(), id=randomUUID(), expiresAt=new Date(Date.now()+ttlSeconds*1000).toISOString();
  update('AppUser',u.id,{accessFailedCount:0,lockoutEnabled:1,lockoutEnd:null});
  insert('AuthSession',{id,userId:u.id,createdAt:now(),expiresAt,mfaVerified:requiresMfa});
  insert('SessionToken',{digest:hash(secret),sessionId:id,stamp:u.securityStamp,scope});
  let bearer=secret, tokenExpiry=expiresAt;
  if(scope==='direct') {
    let signingKey=process.env.AURA_JWT_KEY;
    if (!signingKey) {
      signingKey=(await one('SELECT Secret FROM SigningKey WHERE Id=1'))?.secret;
      if (!signingKey) {
        signingKey=token();
        run('INSERT INTO SigningKey(Id,Secret) VALUES(1,?)',signingKey);
      }
    }
    requireValue(Buffer.byteLength(signingKey)>=32,503);
    const exp=Math.floor(Math.min(Date.parse(expiresAt),Date.now()+3600000)/1000);
    tokenExpiry=new Date(exp*1000).toISOString();
    const payload={iss:process.env.AURA_JWT_ISSUER || 'AuraCoffeeServer',aud:process.env.AURA_JWT_AUDIENCE || 'AuraCoffeeClients',
      sub:u.id,email:u.email,jti:randomUUID(),exp,aura_session:id,Permission:data.permissions,
      'http://schemas.microsoft.com/ws/2008/06/identity/claims/role':(await all('SELECT r.Name FROM AspNetRoles r JOIN AspNetUserRoles ur ON ur.RoleId=r.Id WHERE ur.UserId=?',u.id)).map(r=>r.name)};
    const signed=[{alg:'HS256',typ:'JWT'},payload].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.');
    bearer=signed+'.'+createHmac('sha256',signingKey).update(signed).digest('base64url');
    insert('SessionToken',{digest:hash(bearer),sessionId:id,stamp:u.securityStamp,scope});
  }
  return {data:{...data,expiresAt:tokenExpiry,recoveryCodes,token:bearer},cookie:secret,...(remember?{maxAge:ttlSeconds}:{})};
}
export async function auth(action, b, session, scope) {
  if (action==='me' || action==='logout' || action==='change-password') {
    requireValue(session,401);
    const {sessionId,renewedCookie,...data}=session;
    if (action==='me') return {data,...(renewedCookie?{cookie:renewedCookie.value,maxAge:renewedCookie.maxAge}:{})};
    if (action==='change-password') {
      requireValue(session.isAdmin,403);
      const u=await byId('AppUser',session.user.id);
      checkStrong(b.newPassword);
      requireValue(b.currentPassword!==b.newPassword);
      if (!verifyPassword(b.currentPassword,u.passwordHash)) return failAttempt(u,'Mật khẩu hiện tại không đúng.');
      changePassword(u,b.newPassword);
    }
    run('UPDATE AuthSession SET RevokedAt=? WHERE Id=?',now(),sessionId);
    return {data:{},cookie:''};
  }
  const email=emailAddress(b.email), normalized=email.toUpperCase();
  const u=await one('SELECT * FROM AppUser WHERE NormalizedEmail=? OR (NormalizedEmail IS NULL AND upper(Email)=?)', normalized,normalized);
  if (action==='register') {
    checkStrong(b.password); requireValue(!u,400,'Email đã được đăng ký trong hệ thống.');
    const id=randomUUID(),name=textField(b.name,150);
    insert('AppUser',{id,email,displayName:name,userName:email,normalizedEmail:normalized,normalizedUserName:normalized,passwordHash:passwordHash(b.password),
      securityStamp:randomUUID(),concurrencyStamp:randomUUID(),customerPersona:'guest',lockoutEnabled:1,shopName:optional(b.shopName,150),phone:optional(b.phone,30),version:version()});
    return {data:{id,name,email}};
  }
  if (action==='login') {
    requireValue(typeof b.password==='string' && b.password.length>0 && b.password.length<=128 && !(b.recoveryCode && b.twoFactorCode));
    return login(u,b,scope);
  }
  if (action==='forgot-password') {
    requireValue(process.env.RESEND_API_KEY && process.env.RESEND_FROM && /^https:\/\//.test(process.env.APP_ORIGIN || ''),503,'Dịch vụ email chưa sẵn sàng.');
    if (u && !u.disabledAt && (await profile(u)).isAdmin && !await one("SELECT 1 AS n FROM EmailNotification WHERE instr(EventKey,?)=1 AND julianday(CreatedAt)>julianday('now','-2 minutes')",'password-reset/'+u.id+'/')) {
      const link=new URL('/admin/reset-password',process.env.APP_ORIGIN);
      link.hash=new URLSearchParams({email:u.email,token:challenge(u,'reset',null,30)}).toString();
      insert('EmailNotification',{id:randomUUID(),eventKey:'password-reset/'+u.id+'/'+randomUUID(),recipient:u.email,subject:'Đặt lại mật khẩu quản trị Aura Coffee',
        html:'<p><a href="'+link.href.replaceAll('&','&amp;')+'">Đặt lại mật khẩu</a></p><p>Liên kết có hiệu lực trong 30 phút.</p>',createdAt:now(),nextAttemptAt:now(),attempts:0});
    }
    return {data:{},message:'Nếu email thuộc tài khoản quản trị đang hoạt động, bạn sẽ nhận được liên kết đặt lại mật khẩu.'};
  }
  requireValue(action==='reset-password',404);
  checkStrong(b.newPassword);
  requireValue(u && !u.disabledAt && (await profile(u)).isAdmin && await lookup(u,'reset',b.token),400,badReset);
  changePassword(u,b.newPassword);
  return {data:{}};
}

