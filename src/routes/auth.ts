import { Router } from 'express';
import type { Response } from 'express';
import { db, logAccess, upsertGoogleUser } from '../db';
import { createSession, destroySession, getSession, verifyPin, hashPin, requireLogin } from '../auth';
import { render } from '../template';
import * as google from '../services/google';
import { consumePendingInvite } from '../services/invites';
import type { User } from '../auth';

const router = Router();

const SESSION_MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 days
const isProd = () => process.env.NODE_ENV === 'production';

function setSessionCookie(res: Response, sid: string): void {
  res.cookie('session', sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd(),
    maxAge: SESSION_MAX_AGE,
  });
}

function clientIp(req: { headers: Record<string, unknown>; socket: { remoteAddress?: string } }): string {
  const fwd = req.headers['x-forwarded-for'] as string | undefined;
  return fwd?.split(',')[0].trim() ?? req.socket.remoteAddress ?? '';
}

function loginPage(res: Response, error: string | null) {
  return render('login.html', {
    ...res.locals,
    error,
    googleEnabled: google.isConfigured(),
  });
}

router.get('/login', (req, res) => {
  const sid = req.cookies?.session as string | undefined;
  if (sid && getSession(sid)) { res.redirect('/'); return; }
  const queryError = req.query.error as string | undefined;
  const { t } = res.locals;
  const errors: Record<string, string> = {
    oauth:      t.loginErrorGoogle,
    unverified: t.loginErrorUnverified,
    disabled:   t.loginErrorGoogleDisabled,
  };
  res.send(loginPage(res, queryError ? errors[queryError] ?? t.loginErrorGoogle : null));
});

// ── Google OAuth ──────────────────────────────────────────────────────────

router.get('/auth/google', (_req, res) => {
  if (!google.isConfigured()) { res.redirect('/login?error=disabled'); return; }

  const state = google.randomState();
  res.cookie('oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd(),
    maxAge: 10 * 60 * 1000,
  });
  res.redirect(google.buildAuthUrl(state));
});

router.get('/auth/google/callback', async (req, res) => {
  const expectedState = req.cookies?.oauth_state as string | undefined;
  res.clearCookie('oauth_state');

  if (!google.isConfigured()) { res.redirect('/login?error=disabled'); return; }
  if (req.query.error) { res.redirect('/login?error=oauth'); return; }

  const code  = req.query.code  as string | undefined;
  const state = req.query.state as string | undefined;

  // Guards against CSRF: the callback must carry back the state we just issued.
  if (!code || !state || !expectedState || state !== expectedState) {
    res.redirect('/login?error=oauth');
    return;
  }

  const ip = clientIp(req);
  try {
    const profile = await google.exchangeCode(code);

    // An unverified address could belong to someone else, and signup is open.
    if (!profile.emailVerified) {
      logAccess(profile.email, null, ip, false);
      res.redirect('/login?error=unverified');
      return;
    }

    const user = upsertGoogleUser(profile);
    logAccess(profile.email, user.name, ip, true);
    setSessionCookie(res, createSession(user.id, Boolean(user.is_admin)));
    // Signed up or in via a trip invite link — join that trip and land on it.
    res.redirect(consumePendingInvite(req, res, user.id) ?? '/');
  } catch (err) {
    console.error('Google sign-in failed:', err);
    res.redirect('/login?error=oauth');
  }
});

// ── Break-glass PIN login ─────────────────────────────────────────────────
// Kept so an admin can still get in if Google is unreachable or misconfigured.
// Restricted to admins in production; in dev every seeded fixture user can use
// it, since Google is usually not configured locally.

router.post('/login', (req, res) => {
  const phone = (req.body?.phone as string ?? '').trim();
  const pin   = (req.body?.pin   as string ?? '').trim();
  const { t } = res.locals;

  if (!phone || !pin) {
    res.send(loginPage(res, t.loginErrorRequired));
    return;
  }

  const ip = clientIp(req);
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as User | undefined;

  if (!user || !user.pin_hash || !verifyPin(pin, user.pin_hash)) {
    logAccess(phone, user?.name ?? null, ip, false);
    res.send(loginPage(res, t.loginErrorInvalid));
    return;
  }

  if (isProd() && !user.is_admin) {
    logAccess(phone, user.name, ip, false);
    res.send(loginPage(res, t.loginErrorAdminOnly));
    return;
  }

  logAccess(phone, user.name, ip, true);
  setSessionCookie(res, createSession(user.id, Boolean(user.is_admin)));
  res.redirect(consumePendingInvite(req, res, user.id) ?? '/');
});

// ── Settings (PIN change) ─────────────────────────────────────────────────
// Only meaningful for accounts that actually have a PIN.

function requirePin(req: { user?: User }, res: Response, next: () => void): void {
  if (!req.user?.pin_hash) { res.redirect('/'); return; }
  next();
}

router.get('/settings', requireLogin, requirePin, (req, res) => {
  res.send(render('settings.html', { ...res.locals, error: null, success: null }));
});

router.post('/settings', requireLogin, requirePin, (req, res) => {
  const { t } = res.locals;
  const user = req.user as User;
  const current = (req.body?.current_pin as string ?? '').trim();
  const newPin  = (req.body?.new_pin     as string ?? '').trim();
  const confirm = (req.body?.confirm_pin as string ?? '').trim();

  const renderErr = (error: string) =>
    render('settings.html', { ...res.locals, error, success: null });

  if (!/^\d{4,6}$/.test(newPin)) { res.send(renderErr(t.settingsErrorFormat)); return; }
  if (newPin !== confirm)         { res.send(renderErr(t.settingsErrorMatch));  return; }

  const fresh = db.prepare('SELECT pin_hash FROM users WHERE id = ?').get(user.id) as { pin_hash: string };
  if (!verifyPin(current, fresh.pin_hash)) { res.send(renderErr(t.settingsErrorCurrent)); return; }

  db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(hashPin(newPin), user.id);
  res.send(render('settings.html', { ...res.locals, error: null, success: t.settingsSuccess }));
});

router.get('/logout', (req, res) => {
  const sid = req.cookies?.session as string | undefined;
  if (sid) destroySession(sid);
  res.clearCookie('session');
  res.redirect('/login');
});

export default router;
