import { randomBytes } from 'node:crypto';
// Type-only, so this service still doesn't depend on express at runtime.
import type { Request, Response } from 'express';
import { db } from '../db';
import { baseUrl } from './google';

/** How long a freshly created invite link stays usable. */
export const INVITE_TTL_DAYS = 7;

export interface Invite {
  token: string;
  trip_id: number;
  created_by: number;
  expires_at: string;
  revoked_at: string | null;
  uses: number;
  created_at: string;
}

export interface InviteView extends Invite {
  url: string;
  tripName: string;
}

/** The URL an admin shares. Absolute, so it survives being pasted anywhere. */
export function inviteUrl(token: string): string {
  return `${baseUrl()}/invite/${token}`;
}

export function createInvite(tripId: number, createdBy: number): string {
  const token = randomBytes(16).toString('hex');
  db.prepare(`
    INSERT INTO trip_invites (token, trip_id, created_by, expires_at)
    VALUES (?, ?, ?, datetime('now', ?))
  `).run(token, tripId, createdBy, `+${INVITE_TTL_DAYS} days`);
  return token;
}

/**
 * Returns the invite only if it is still redeemable: not revoked, not expired,
 * and its trip still exists (a deleted trip cascades its invites away anyway).
 * Validity is re-checked at redemption time, not just when the page is opened.
 */
export function getValidInvite(token: string): (Invite & { tripName: string }) | null {
  if (!token || !/^[a-f0-9]{32}$/.test(token)) return null;
  const row = db.prepare(`
    SELECT i.*, t.name AS tripName
    FROM trip_invites i
    JOIN trips t ON t.id = i.trip_id
    WHERE i.token = ?
      AND i.revoked_at IS NULL
      AND i.expires_at > datetime('now')
  `).get(token) as (Invite & { tripName: string }) | undefined;
  return row ?? null;
}

/**
 * Adds `userId` to the invite's trip. Returns the trip id on success (including
 * when they were already a member — joining twice is a no-op, not an error) or
 * null if the invite is no longer valid.
 *
 * `uses` counts people actually added, so re-opening the link doesn't inflate it.
 */
export function redeemInvite(token: string, userId: number): number | null {
  const invite = getValidInvite(token);
  if (!invite) return null;

  const result = db.prepare(
    'INSERT OR IGNORE INTO trip_members (trip_id, user_id) VALUES (?, ?)'
  ).run(invite.trip_id, userId);

  if ((result.changes as number) > 0) {
    db.prepare('UPDATE trip_invites SET uses = uses + 1 WHERE token = ?').run(token);
  }

  return invite.trip_id;
}

export function revokeInvite(token: string): void {
  db.prepare("UPDATE trip_invites SET revoked_at = datetime('now') WHERE token = ? AND revoked_at IS NULL").run(token);
}

// ── Pending invite across the login round-trip ────────────────────────────
// Someone opening an invite link is usually logged out, and the Google
// callback has no way to know which invite they came from. Park the token in a
// short-lived cookie — same trick as oauth_state — and redeem it once they land
// back authenticated. If the cookie is lost, nothing breaks: they end up logged
// in, and clicking the link again adds them immediately.

export const INVITE_COOKIE = 'invite_token';
const INVITE_COOKIE_MAX_AGE = 30 * 60 * 1000; // 30 minutes

export function setPendingInvite(res: Response, token: string, secure: boolean): void {
  res.cookie(INVITE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge: INVITE_COOKIE_MAX_AGE,
  });
}

/**
 * Redeems a parked invite for a user who has just logged in, by any method.
 * Returns the trip path to land on, or null when there was nothing pending
 * (or the invite expired while they were signing in).
 */
export function consumePendingInvite(req: Request, res: Response, userId: number): string | null {
  const token = req.cookies?.[INVITE_COOKIE] as string | undefined;
  if (!token) return null;

  res.clearCookie(INVITE_COOKIE);
  const tripId = redeemInvite(token, userId);
  return tripId === null ? null : `/trip/${tripId}`;
}

/** Active (unrevoked, unexpired) invites for a trip — what the admin panel lists. */
export function listActiveInvites(tripId: number): InviteView[] {
  const rows = db.prepare(`
    SELECT i.*, t.name AS tripName
    FROM trip_invites i
    JOIN trips t ON t.id = i.trip_id
    WHERE i.trip_id = ?
      AND i.revoked_at IS NULL
      AND i.expires_at > datetime('now')
    ORDER BY i.created_at DESC
  `).all(tripId) as unknown as (Invite & { tripName: string })[];

  return rows.map(r => ({ ...r, url: inviteUrl(r.token) }));
}
