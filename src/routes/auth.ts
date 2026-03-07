import { Router } from 'express';
import { db } from '../db';
import { createSession, destroySession, getSession, verifyPin, hashPin, requireLogin } from '../auth';
import { logAccess } from '../db';
import { render } from '../template';
import type { User } from '../auth';

const router = Router();

router.get('/login', (req, res) => {
  const sid = req.cookies?.session as string | undefined;
  if (sid && getSession(sid)) { res.redirect('/'); return; }
  res.send(render('login.html', { ...res.locals, error: null }));
});

router.post('/login', (req, res) => {
  const phone = (req.body?.phone as string ?? '').trim();
  const pin   = (req.body?.pin   as string ?? '').trim();
  const { t } = res.locals;

  if (!phone || !pin) {
    res.send(render('login.html', { ...res.locals, error: t.loginErrorRequired }));
    return;
  }

  const ip = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0].trim() ?? req.socket.remoteAddress ?? '';
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as User | undefined;
  if (!user || !verifyPin(pin, user.pin_hash)) {
    logAccess(phone, user?.name ?? null, ip, false);
    res.send(render('login.html', { ...res.locals, error: t.loginErrorInvalid }));
    return;
  }

  logAccess(phone, user.name, ip, true);
  const sid = createSession(user.id, Boolean(user.is_admin));
  res.cookie('session', sid, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 24 * 60 * 60 * 1000 });
  res.redirect('/');
});

router.get('/settings', requireLogin, (req, res) => {
  res.send(render('settings.html', { ...res.locals, error: null, success: null }));
});

router.post('/settings', requireLogin, (req, res) => {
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
