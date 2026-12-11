import { one,update,transaction,now,withDatabase } from './db.mjs';

// Both the frozen payload and the lease commit before contacting Resend.
export async function sendNext(db, env, send=fetch) {
  const key=env.RESEND_API_KEY, from=env.RESEND_FROM;
  if (!key || !from) return false;
  const row=await withDatabase(db, () => transaction(async () => {
    const r=await one("SELECT * FROM EmailNotification WHERE AcceptedAt IS NULL AND FailedAt IS NULL AND julianday(NextAttemptAt)<=julianday('now') ORDER BY CreatedAt,Id LIMIT 1");
    if (!r) return null;
    const to=r.eventKey.startsWith('contact/')?env.RESEND_INQUIRY_TO:r.recipient;
    const error=Date.parse(r.firstAttemptAt)<Date.now()-23*3600000?'idempotency_window_expired_review_required':(!r.payload && !to)?'missing_recipient':null;
    if(error) {update('EmailNotification',r.id,{failedAt:now(),lastError:error});return {done:true}}
    const payload=r.payload || JSON.stringify({from,to:[to],subject:r.subject,html:r.html});
    const attempts=r.attempts+1;
    update('EmailNotification',r.id,{payload,attempts,firstAttemptAt:r.firstAttemptAt || now(),nextAttemptAt:new Date(Date.now()+120000).toISOString()});
    return {id:r.id,payload,attempts};
  }));
  if (!row) return false;
  if (row.done) return true;
  const result={nextAttemptAt:new Date(Date.now()+1000*Math.min(3600,30*2**Math.min(7,row.attempts))).toISOString()};
  try {
    const r=await send('https://api.resend.com/emails',{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'notification/'+row.id},
      body:row.payload,redirect:'error',signal:AbortSignal.timeout(15000)});
    if(r.ok) {
      const {id}=await r.json();
      if (typeof id!=='string' || !id || id.length>100) throw new Error('Invalid provider response');
      Object.assign(result,{providerId:id,acceptedAt:now(),lastError:null});
    } else {
      result.lastError='resend_http_'+r.status;
      if(r.status>=400 && r.status<500 && ![408,409,429].includes(r.status)) result.failedAt=now();
    }
  } catch { result.lastError='provider_unavailable'; }
  await withDatabase(db, () => transaction(async () => {
    const current = await one('SELECT Attempts,AcceptedAt,FailedAt FROM EmailNotification WHERE Id=?',row.id);
    if (current?.attempts === row.attempts && !current.acceptedAt && !current.failedAt) update('EmailNotification',row.id,result);
  }));
  return true;
}

