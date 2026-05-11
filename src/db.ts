import { DatabaseSync } from 'node:sqlite';
import * as fs from 'node:fs';
import * as path from 'node:path';
import bcrypt from 'bcryptjs';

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
      phone TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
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
      PRIMARY KEY (trip_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      paid_by INTEGER NOT NULL REFERENCES users(id),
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

    CREATE TABLE IF NOT EXISTS access_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL,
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
  ]) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }

  if (process.env.NODE_ENV === 'production') seedAdmin();
  else seedDevUsers();
}

const LOG_TTL_DAYS = 2;

export function logAccess(phone: string, userName: string | null, ip: string, success: boolean): void {
  db.prepare("DELETE FROM access_log WHERE created_at < datetime('now', ?)").run(`-${LOG_TTL_DAYS} days`);
  db.prepare('INSERT INTO access_log (phone, user_name, ip, success) VALUES (?, ?, ?, ?)').run(phone, userName, ip, success ? 1 : 0);
}

function seedAdmin(): void {
  const existing = db.prepare('SELECT id FROM users WHERE is_admin = 1').get() as { id: number } | undefined;
  if (existing) return;

  const phone = process.env.ADMIN_PHONE ?? '+1234567890';
  const name  = process.env.ADMIN_NAME  ?? 'Admin';
  const pin   = process.env.ADMIN_PIN   ?? '0000';
  const hash  = bcrypt.hashSync(pin, 10);

  db.prepare(
    'INSERT INTO users (phone, name, pin_hash, is_admin) VALUES (?, ?, ?, 1)'
  ).run(phone, name, hash);

  console.log(`Admin user created — phone: ${phone}, PIN: ${pin}`);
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
