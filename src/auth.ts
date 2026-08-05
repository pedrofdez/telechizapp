import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from './db';

export interface SessionData {
  userId: number;
  isAdmin: boolean;
  created: number;
}

export interface User {
  id: number;
  name: string;
  /** Google's stable subject id. NULL until the account is linked to Google. */
  google_sub: string | null;
  email: string | null;
  avatar_url: string | null;
  /** Break-glass PIN login only — NULL for accounts created via Google. */
  phone: string | null;
  pin_hash: string | null;
  is_admin: number;
  created_at: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
      sessionId?: string;
    }
  }
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const sessions = new Map<string, SessionData>();

export function createSession(userId: number, isAdmin: boolean): string {
  const id = randomUUID();
  sessions.set(id, { userId, isAdmin, created: Date.now() });
  return id;
}

export function destroySession(id: string): void {
  sessions.delete(id);
}

export function getSession(id: string): SessionData | undefined {
  const s = sessions.get(id);
  if (!s) return undefined;
  if (Date.now() - s.created > SESSION_TTL_MS) {
    sessions.delete(id);
    return undefined;
  }
  return s;
}

export function hashPin(pin: string): string {
  return bcrypt.hashSync(pin, 10);
}

export function verifyPin(pin: string, hash: string): boolean {
  return bcrypt.compareSync(pin, hash);
}

/**
 * Resolves the logged-in user without redirecting, for pages that are public
 * but behave differently when someone is already signed in (the invite page).
 */
export function currentUser(req: Request): User | undefined {
  const sid = req.cookies?.session as string | undefined;
  if (!sid) return undefined;

  const session = getSession(sid);
  if (!session) return undefined;

  return db.prepare('SELECT * FROM users WHERE id = ?').get(session.userId) as User | undefined;
}

export function requireLogin(req: Request, res: Response, next: NextFunction): void {
  const sid = req.cookies?.session as string | undefined;
  const user = currentUser(req);
  if (!sid || !user) { res.redirect('/login'); return; }

  req.user = user;
  req.sessionId = sid;
  next();
}

/** Is this user flagged as an admin of that specific trip? */
export function isTripAdmin(userId: number, tripId: number): boolean {
  const row = db.prepare(
    'SELECT is_trip_admin FROM trip_members WHERE trip_id = ? AND user_id = ?'
  ).get(tripId, userId) as { is_trip_admin: number } | undefined;
  return Boolean(row?.is_trip_admin);
}

/**
 * May this user manage the trip — its members, its invite links, and every
 * expense in it? True for global admins and for admins of that trip.
 * Assigning trip admins is a stricter action and stays global-admin only.
 */
export function canManageTrip(user: User, tripId: number): boolean {
  return Boolean(user.is_admin) || isTripAdmin(user.id, tripId);
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  requireLogin(req, res, () => {
    if (!req.user?.is_admin) {
      res.redirect('/login');
      return;
    }
    next();
  });
}
