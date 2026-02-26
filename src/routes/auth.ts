import { Router } from 'express';
import { db } from '../db';
import { createSession, destroySession, getSession, verifyPin } from '../auth';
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

  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as User | undefined;
  if (!user || !verifyPin(pin, user.pin_hash)) {
    res.send(render('login.html', { ...res.locals, error: t.loginErrorInvalid }));
    return;
  }

  const sid = createSession(user.id, Boolean(user.is_admin));
  res.cookie('session', sid, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 24 * 60 * 60 * 1000 });
  res.redirect('/');
});

router.get('/logout', (req, res) => {
  const sid = req.cookies?.session as string | undefined;
  if (sid) destroySession(sid);
  res.clearCookie('session');
  res.redirect('/login');
});

export default router;
