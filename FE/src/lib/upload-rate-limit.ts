export async function allowUpload(db: D1Database, userId: string, now = Date.now()) {
  const windowStart = now - 60_000;
  const accepted = await db.prepare(
    'INSERT INTO UploadQuota(userId, started, count) VALUES (?, ?, 1) ' +
    'ON CONFLICT(userId) DO UPDATE SET ' +
    'count=CASE WHEN started<=? THEN 1 ELSE count+1 END, ' +
    'started=CASE WHEN started<=? THEN excluded.started ELSE started END ' +
    'WHERE started<=? OR count<10 RETURNING count'
  ).bind(userId, now, windowStart, windowStart, windowStart).first();
  return accepted !== null;
}
