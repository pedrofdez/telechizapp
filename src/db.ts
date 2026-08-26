import { DatabaseSync } from 'node:sqlite';
import * as fs from 'node:fs';
import * as path from 'node:path';
import bcrypt from 'bcryptjs';
// Type-only: erased at compile time, so this doesn't create a cycle with auth.ts.
import type { User } from './auth';

const dbPath = process.env.DB_PATH ?? './data/expenses.db';

// Ensure data directory exists
const dir = path.dirname(dbPath);
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

export const db = new DatabaseSync(dbPath);

export function initDb(): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      google_sub TEXT,
      email TEXT,
      avatar_url TEXT,
      phone TEXT,
      pin_hash TEXT,
      is_admin INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_by INTEGER NOT NULL REFERENCES users(id),
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trip_members (
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      -- Per-trip admin: may edit/delete any expense in this trip and manage its
      -- members and invites. Unrelated to users.is_admin, which is global.
      is_trip_admin INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (trip_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      paid_by INTEGER NOT NULL REFERENCES users(id),
      -- Who entered the expense, which is not always who paid for it.
      created_by INTEGER REFERENCES users(id),
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      expense_date TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'standard',
      from_date TEXT,
      to_date TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS expense_splits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      share_amount REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expense_nights (
      expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      night_date TEXT NOT NULL,
      PRIMARY KEY (expense_id, user_id, night_date)
    );

    CREATE TABLE IF NOT EXISTS trip_invites (
      token TEXT PRIMARY KEY,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      created_by INTEGER NOT NULL REFERENCES users(id),
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      uses INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_trip_invites_trip ON trip_invites(trip_id);

    CREATE TABLE IF NOT EXISTS settlement_confirmations (
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      debtor_confirmed_at TEXT,
      creditor_confirmed_at TEXT,
      PRIMARY KEY (trip_id, from_user_id, to_user_id, amount_cents),
      CHECK (from_user_id != to_user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_settlement_confirmations_trip
      ON settlement_confirmations(trip_id);

    -- Any ledger change can alter the computed payment plan. Drop its old
    -- acknowledgements so a previously confirmed amount never resurfaces as
    -- paid after an edit, delete, or later correction.
    CREATE TRIGGER IF NOT EXISTS clear_settlements_after_expense_insert
    AFTER INSERT ON expenses BEGIN
      DELETE FROM settlement_confirmations WHERE trip_id = NEW.trip_id;
    END;
    CREATE TRIGGER IF NOT EXISTS clear_settlements_after_expense_update
    AFTER UPDATE ON expenses BEGIN
      DELETE FROM settlement_confirmations WHERE trip_id = NEW.trip_id;
    END;
    CREATE TRIGGER IF NOT EXISTS clear_settlements_after_expense_delete
    AFTER DELETE ON expenses BEGIN
      DELETE FROM settlement_confirmations WHERE trip_id = OLD.trip_id;
    END;

    CREATE TABLE IF NOT EXISTS access_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identifier TEXT NOT NULL,
      user_name TEXT,
      ip TEXT,
      success INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Idempotent schema upgrades for existing DBs created before these columns existed.
  for (const sql of [
    "ALTER TABLE expenses ADD COLUMN type TEXT NOT NULL DEFAULT 'standard'",
    "ALTER TABLE expenses ADD COLUMN from_date TEXT",
    "ALTER TABLE expenses ADD COLUMN to_date TEXT",
    'ALTER TABLE expenses ADD COLUMN created_by INTEGER REFERENCES users(id)',
    'ALTER TABLE users ADD COLUMN google_sub TEXT',
    'ALTER TABLE users ADD COLUMN email TEXT',
    'ALTER TABLE users ADD COLUMN avatar_url TEXT',
    'ALTER TABLE access_log RENAME COLUMN phone TO identifier',
  ]) {
    try { db.exec(sql); } catch { /* already applied */ }
  }

  // UNIQUE lives in indexes rather than the column definitions so the same
  // statements work on a fresh DB and on one upgraded via ALTER TABLE above.
  // SQLite treats NULLs as distinct, so unlinked rows don't collide.
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email      ON users(email);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone      ON users(phone);
  `);

  // Rows predating created_by: assume the payer entered them. This grants no
  // new rights — paid_by could already edit — it just keeps the column uniform.
  db.exec('UPDATE expenses SET created_by = paid_by WHERE created_by IS NULL');

  // Runs only on the boot that first adds the column, so a full admin
  // un-assigning a creator later isn't silently undone on the next restart.
  try {
    db.exec('ALTER TABLE trip_members ADD COLUMN is_trip_admin INTEGER NOT NULL DEFAULT 0');
    db.exec(`
      UPDATE trip_members SET is_trip_admin = 1
      WHERE user_id = (SELECT created_by FROM trips WHERE trips.id = trip_members.trip_id)
    `);
  } catch { /* column already present — leave existing assignments alone */ }

  assertUsersSchemaIsGoogleReady();

  if (process.env.NODE_ENV === 'production') seedAdmin();
  else seedDevUsers();
}

/**
 * Pre-Google DBs declared users.phone and users.pin_hash NOT NULL, and SQLite
 * cannot drop a NOT NULL constraint with ALTER TABLE. A Google signup has
 * neither value, so every insert would fail at runtime — fail loudly at boot
 * instead, with the fix.
 */
function assertUsersSchemaIsGoogleReady(): void {
  const cols = db.prepare('PRAGMA table_info(users)').all() as { name: string; notnull: number }[];
  const legacy = cols.filter(c => (c.name === 'phone' || c.name === 'pin_hash') && c.notnull === 1);
  if (legacy.length === 0) return;

  const names = legacy.map(c => c.name).join(' and ');
  throw new Error(
    `Legacy users schema: ${names} still NOT NULL, so Google signups cannot be inserted.\n` +
    `SQLite can't drop NOT NULL, so this DB must be recreated:\n` +
    `  systemctl stop telechizapp && rm -f ${dbPath}* && systemctl start telechizapp\n` +
    `(this deletes all users, trips and expenses)`
  );
}

const LOG_TTL_DAYS = 2;

/** `identifier` is the email for Google logins, the phone for PIN logins. */
export function logAccess(identifier: string, userName: string | null, ip: string, success: boolean): void {
  db.prepare("DELETE FROM access_log WHERE created_at < datetime('now', ?)").run(`-${LOG_TTL_DAYS} days`);
  db.prepare('INSERT INTO access_log (identifier, user_name, ip, success) VALUES (?, ?, ?, ?)').run(identifier, userName, ip, success ? 1 : 0);
}

/**
 * Resolves a Google profile to a user row, creating one if needed (signup is
 * open). Matching by google_sub first, then by email, lets a pre-seeded row —
 * notably the break-glass admin — keep its id and is_admin flag when its owner
 * first signs in with Google.
 */
export function upsertGoogleUser(p: {
  sub: string; email: string; name: string; picture: string | null;
}): User {
  const reload = (id: number | bigint): User => {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as User | undefined;
    if (!row) throw new Error(`user ${id} vanished during Google sign-in`);
    return row;
  };

  const bySub = db.prepare('SELECT * FROM users WHERE google_sub = ?').get(p.sub) as User | undefined;
  if (bySub) {
    // `name` is deliberately not refreshed from Google: it is set once at signup
    // and owned by the user thereafter (/settings), so a later login must not
    // overwrite what they chose.
    db.prepare('UPDATE users SET email = ?, avatar_url = ? WHERE id = ?')
      .run(p.email, p.picture, bySub.id);
    return reload(bySub.id);
  }

  const byEmail = db.prepare('SELECT * FROM users WHERE email = ?').get(p.email) as User | undefined;
  if (byEmail) {
    db.prepare('UPDATE users SET google_sub = ?, avatar_url = ? WHERE id = ?')
      .run(p.sub, p.picture, byEmail.id);
    return reload(byEmail.id);
  }

  const info = db.prepare(
    'INSERT INTO users (name, google_sub, email, avatar_url, is_admin) VALUES (?, ?, ?, ?, 0)'
  ).run(p.name, p.sub, p.email, p.picture);

  return reload(info.lastInsertRowid);
}

function seedAdmin(): void {
  const existing = db.prepare('SELECT id FROM users WHERE is_admin = 1').get() as { id: number } | undefined;
  if (existing) return;

  const phone = process.env.ADMIN_PHONE ?? '+1234567890';
  const name  = process.env.ADMIN_NAME  ?? 'Admin';
  const pin   = process.env.ADMIN_PIN   ?? '0000';
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
  const hash  = bcrypt.hashSync(pin, 10);

  db.prepare(
    'INSERT INTO users (phone, name, pin_hash, email, is_admin) VALUES (?, ?, ?, ?, 1)'
  ).run(phone, name, hash, email);

  console.log(`Admin user created — phone: ${phone}, PIN: ${pin}`);
  if (email) console.log(`Admin will be linked to Google account ${email} on first sign-in`);
  else console.log('No ADMIN_EMAIL set — signing in with Google will create a separate non-admin user');
}

function seedDevUsers(): void {
  const DEV_PIN = '0000';

  const devUsers = [
    { name: 'Pedro',  phone: '600000000', isAdmin: 1 },
    { name: 'Alvaro', phone: '600000001', isAdmin: 0 },
    { name: 'Bruno',  phone: '600000002', isAdmin: 0 },
    { name: 'Lucia',  phone: '600000003', isAdmin: 0 },
    { name: 'Juan',   phone: '600000004', isAdmin: 0 },
    { name: 'Sofia',  phone: '600000005', isAdmin: 0 },
    { name: 'Marta',  phone: '600000006', isAdmin: 0 },
    { name: 'Elena',  phone: '600000007', isAdmin: 0 },
  ];

  const upsert = db.prepare(`
    INSERT INTO users (phone, name, pin_hash, is_admin)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(phone) DO NOTHING
  `);

  let created = 0;
  for (const u of devUsers) {
    const result = upsert.run(u.phone, u.name, bcrypt.hashSync(DEV_PIN, 10), u.isAdmin);
    if ((result.changes as number) > 0) created++;
  }

  if (created > 0) console.log(`Dev users seeded (${created} new) — PIN: ${DEV_PIN}`);
}
