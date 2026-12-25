import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes, randomUUID } from 'node:crypto';

const context = new AsyncLocalStorage();
export const now = () => new Date().toISOString();
export const version = () => randomBytes(8).toString('base64');
export const withDatabase = (db, fn) => context.run({ db }, fn);

function statement(sql, args) {
  const stmt = context.getStore().db.prepare(sql);
  return args.length ? stmt.bind(...args.map(bind)) : stmt;
}

// D1 batches are atomic, but cannot hold an interactive transaction across awaits.
// Reader decisions and queued writes are valid only while the business revision matches.
// Quota counters are independent and never participate in business decisions.
export async function transaction(fn) {
  const { db } = context.getStore();
  for (let attempt = 0; attempt < 4; attempt++) {
    const { revision } = await db.prepare('SELECT revision FROM BusinessRevision WHERE id=1').first();
    const writes = [];
    let result;
    try {
      result = await context.run({ db, writes }, fn);
    } catch (error) {
      if (error instanceof ApiError && (await db.prepare('SELECT revision FROM BusinessRevision WHERE id=1').first()).revision !== revision) continue;
      throw error;
    }
    if (!writes.length) {
      if ((await db.prepare('SELECT revision FROM BusinessRevision WHERE id=1').first()).revision === revision) return result;
      continue;
    }
    const guard = db.prepare('UPDATE BusinessRevision SET revision=CASE WHEN revision=? THEN revision+1 ELSE -1 END WHERE id=1').bind(revision);
    try {
      await db.batch([guard, ...writes]);
      return result;
    } catch (error) {
      if (!String(error.message).includes('stale_business_revision')) throw error;
    }
  }
  throw new ApiError(503, 'Dữ liệu đang được cập nhật. Vui lòng thử lại.');
}

// Project SQLite defaults for a new editor row before its atomic insert and audit.
export async function projectedRow(table, id, values, existing) {
  if (existing) return { ...await byId(table, id), ...values };
  const columns = await all('PRAGMA table_info(' + identifier(table) + ')');
  const defaults = columns.map(c => (c.dflt_value || 'NULL') + ' AS ' + identifier(c.name));
  return { ...await one('SELECT ' + defaults.join(',')), ...values };
}

const camel = name => name[0].toLowerCase() + name.slice(1);
export function fields(row) {
  if (!row) return null;
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [camel(k), /^(Is[A-Z]|InStock$|VerifiedPurchase$)/.test(k) ? Boolean(v) : v]));
}
export async function one(sql, ...args) {
  return fields(await statement(sql, args).first());
}
export async function all(sql, ...args) {
  const { results } = await statement(sql, args).all();
  return results.map(fields);
}
export function run(sql, ...args) {
  const batch = context.getStore()?.writes;
  if (!batch) throw new Error('Write outside a D1 transaction');
  batch.push(statement(sql, args));
}
const bind = value => typeof value === 'boolean' ? Number(value) : value ?? null;

// Only server-defined table and field names reach these helpers.
function identifier(name) {
  if (!/^[a-z][a-z0-9_]*$/i.test(name)) throw new Error('Invalid database identifier');
  return '[' + name + ']';
}
export const byId = (table, id) => one('SELECT * FROM ' + identifier(table) + ' WHERE Id=?', id);
export function insert(table, values) {
  const keys = Object.keys(values);
  run('INSERT INTO ' + identifier(table) + ' (' + keys.map(identifier) + ') VALUES (' + keys.map(() => '?') + ')', ...Object.values(values).map(bind));
}
export function update(table, id, values) {
  run('UPDATE ' + identifier(table) + ' SET ' + Object.keys(values).map(k => identifier(k) + '=?').join(',') + ' WHERE Id=?', ...Object.values(values).map(bind), id);
}
export class ApiError extends Error {
  constructor(status, message = 'Yêu cầu không hợp lệ.') { super(message); this.status = status; }
}
export function requireValue(value, status = 400, message) {
  if (!value) throw new ApiError(status, message);
  return value;
}
export const needed = value => requireValue(value, 404, 'Không tìm thấy dữ liệu.');
export function checkVersion(row, supplied) {
  requireValue(typeof supplied === 'string' && /^[A-Za-z0-9+/]{11}=$/.test(supplied), 400, 'Phiên bản không hợp lệ.');
  requireValue(row.version === supplied, 409, 'Dữ liệu đã thay đổi. Hãy tải lại trang.');
}
export async function page(query, sql, args = [], map = x => x, defaultSize = 20) {
  requireValue(['asc','desc'].includes(query.get('sortDir') || 'desc') && (query.get('keyword')?.length || 0)<=250);
  const page = Number(query.get('page') ?? 1), pageSize = Number(query.get('pageSize') ?? defaultSize);
  requireValue(Number.isInteger(page) && page > 0 && page <= 1e6 && Number.isInteger(pageSize) && pageSize > 0 && pageSize <= 100);
  const totalItems = (await one('SELECT COUNT(*) AS n FROM (' + sql + ')', ...args)).n;
  const rows = await all(sql + ' LIMIT ? OFFSET ?', ...args, pageSize, (page - 1) * pageSize);
  const items = await Promise.all(rows.map(map));
  return { items, totalItems, totalPages: Math.ceil(totalItems / pageSize), page, pageSize };
}
export function audit(session, action, table, id, before, after) {
  insert('AuditLog', { id: randomUUID(), userId: session.user.id, userEmail: session.user.email, action, entityType: table,
    entityId: id, oldValuesJson: before == null ? null : JSON.stringify(before), newValuesJson: after == null ? null : JSON.stringify(after), createdAt: now() });
}
export function textField(value, max, min = 1, message) {
  requireValue(typeof value === 'string' && value.trim().length >= min && value.length <= max, 400, message);
  return value.trim();
}
export const optional = (value, max, message) => value == null ? null : textField(value, max, 0, message);
export function choice(value, choices, message) { requireValue(choices.includes(value), 400, message); return value; }
export function jsonList(value, max, message) {
  let items;
  try { items = typeof value === 'string' ? JSON.parse(value) : value; }
  catch { requireValue(false, 400, message); }
  requireValue(Array.isArray(items) && items.length <= max, 400, message);
  return items;
}
export const pick = (row, keys) => Object.fromEntries(keys.map(k => [k, row[k] ?? null]));

