import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { emailAddress, passwordHash } from '../server/auth.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const option = name => {
  const index = args.indexOf(name);
  if (index >= 0 && args[index + 1] && !args[index + 1].startsWith('--')) return args[index + 1];
  const prefix = `${name}=`;
  return args.find(arg => arg.startsWith(prefix))?.slice(prefix.length);
};

if (flag('--help') || flag('-h')) {
  console.log([
    'Usage: npm run admin:set -- --email <email> [--name "Quản trị viên trưởng"] [--reset-mfa] [--remote|--local]',
    'Pass password via AURA_ADMIN_PASSWORD env var or enter it interactively when prompted.',
  ].join('\n'));
  process.exit(0);
}

const remote = flag('--remote');
const resetMfa = flag('--reset-mfa');
const rawEmail = option('--email') || process.env.AURA_ADMIN_EMAIL || '';
const displayName = (option('--name') || process.env.AURA_ADMIN_NAME || 'Quản trị viên trưởng').trim();

async function promptLine(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

const emailInput = rawEmail || await promptLine('Email quản trị viên: ');
const email = emailAddress(emailInput);
const normalized = email.toUpperCase();

let password = process.env.AURA_ADMIN_PASSWORD || '';
if (!password) {
  password = await promptLine('Mật khẩu mới (8-128 ký tự, ít nhất 5 ký tự khác nhau): ');
}
if (password.length < 8 || password.length > 128 || new Set(password).size < 5 || /password|123456|qwerty|auracoffee/i.test(password)) {
  console.error('Lỗi: Mật khẩu cần 8–128 ký tự, ít nhất 5 ký tự khác nhau và không chứa chuỗi phổ biến (password, 123456, qwerty, auracoffee).');
  process.exit(1);
}
if (!displayName || displayName.length > 150) {
  console.error('Lỗi: Tên hiển thị cần từ 1 đến 150 ký tự.');
  process.exit(1);
}

const sqlQuote = value => `'${String(value).replaceAll("'", "''")}'`;
const hashed = passwordHash(password);
const userId = randomUUID();
const roleId = randomUUID();
const stamp = randomUUID();
const concurrency = randomUUID();
const rowVersion = randomBytes(8).toString('base64');
const timestamp = new Date().toISOString();

const statements = [
  `INSERT INTO AspNetRoles (Id, Name, NormalizedName, ConcurrencyStamp)
   SELECT ${sqlQuote(roleId)}, 'SuperAdmin', 'SUPERADMIN', ${sqlQuote(randomUUID())}
   WHERE NOT EXISTS (SELECT 1 FROM AspNetRoles WHERE NormalizedName = 'SUPERADMIN' OR Name = 'SuperAdmin');`,

  `INSERT INTO AppUser (
     Id, DisplayName, Email, CustomerPersona, DisabledAt, Version, CreatedAt,
     UserName, NormalizedUserName, NormalizedEmail, EmailConfirmed,
     PasswordHash, SecurityStamp, ConcurrencyStamp,
     TwoFactorEnabled, LockoutEnd, LockoutEnabled, AccessFailedCount
   )
   SELECT
     ${sqlQuote(userId)}, ${sqlQuote(displayName)}, ${sqlQuote(email)}, 'owner', NULL, ${sqlQuote(rowVersion)}, ${sqlQuote(timestamp)},
     ${sqlQuote(email)}, ${sqlQuote(normalized)}, ${sqlQuote(normalized)}, 1,
     ${sqlQuote(hashed)}, ${sqlQuote(stamp)}, ${sqlQuote(concurrency)},
     0, NULL, 1, 0
   WHERE NOT EXISTS (SELECT 1 FROM AppUser WHERE NormalizedEmail = ${sqlQuote(normalized)} OR upper(Email) = ${sqlQuote(normalized)});`,

  `UPDATE AppUser
   SET PasswordHash = ${sqlQuote(hashed)},
       SecurityStamp = ${sqlQuote(stamp)},
       ConcurrencyStamp = ${sqlQuote(concurrency)},
       EmailConfirmed = 1,
       DisabledAt = NULL,
       LockoutEnd = NULL,
       LockoutEnabled = 1,
       AccessFailedCount = 0,
       Version = ${sqlQuote(rowVersion)}${resetMfa ? ', TwoFactorEnabled = 0' : ''}
   WHERE NormalizedEmail = ${sqlQuote(normalized)} OR upper(Email) = ${sqlQuote(normalized)};`,

  `UPDATE AuthSession
   SET RevokedAt = ${sqlQuote(timestamp)}
   WHERE RevokedAt IS NULL
     AND UserId IN (SELECT Id FROM AppUser WHERE NormalizedEmail = ${sqlQuote(normalized)} OR upper(Email) = ${sqlQuote(normalized)});`,

  `DELETE FROM AuthChallenge
   WHERE userId IN (SELECT Id FROM AppUser WHERE NormalizedEmail = ${sqlQuote(normalized)} OR upper(Email) = ${sqlQuote(normalized)});`,

  ...(resetMfa ? [
    `DELETE FROM AspNetUserTokens
     WHERE LoginProvider = '[AspNetUserStore]'
       AND Name IN ('AuthenticatorKey', 'RecoveryCodes')
       AND UserId IN (SELECT Id FROM AppUser WHERE NormalizedEmail = ${sqlQuote(normalized)} OR upper(Email) = ${sqlQuote(normalized)});`,
    `DELETE FROM AuthMfaState
     WHERE UserId IN (SELECT Id FROM AppUser WHERE NormalizedEmail = ${sqlQuote(normalized)} OR upper(Email) = ${sqlQuote(normalized)});`,
  ] : []),

  `INSERT OR IGNORE INTO AspNetUserRoles (UserId, RoleId)
   SELECT u.Id, r.Id
   FROM AppUser u
   JOIN AspNetRoles r ON (r.NormalizedName = 'SUPERADMIN' OR r.Name = 'SuperAdmin')
   WHERE u.NormalizedEmail = ${sqlQuote(normalized)} OR upper(u.Email) = ${sqlQuote(normalized)};`,

  `UPDATE BusinessRevision SET revision = revision + 1 WHERE id = 1;`,

  `SELECT u.Id, u.Email, u.DisplayName, u.TwoFactorEnabled, r.Name AS Role
   FROM AppUser u
   JOIN AspNetUserRoles ur ON ur.UserId = u.Id
   JOIN AspNetRoles r ON r.Id = ur.RoleId
   WHERE u.NormalizedEmail = ${sqlQuote(normalized)} OR upper(u.Email) = ${sqlQuote(normalized)};`,
];

const tempDir = mkdtempSync(join(tmpdir(), 'aura-admin-'));
const sqlFile = join(tempDir, 'provision.sql');
try {
  writeFileSync(sqlFile, statements.join('\n\n'), { encoding: 'utf8', mode: 0o600 });
  const wranglerBin = resolve(root, 'node_modules/wrangler/bin/wrangler.js');
  const output = execFileSync(
    process.execPath,
    [wranglerBin, 'd1', 'execute', 'DB', remote ? '--remote' : '--local', '--file', sqlFile, '--json'],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const jsonStart = output.indexOf('[');
  const parsed = jsonStart >= 0 ? JSON.parse(output.slice(jsonStart)) : [];
  const summary = parsed.at(-1)?.results ?? [];
  console.log(`Đã cấu hình SuperAdmin (${remote ? 'Cloudflare D1 production' : 'D1 local'}):`, JSON.stringify(summary, null, 2));
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
