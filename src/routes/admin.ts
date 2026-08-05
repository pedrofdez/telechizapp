import { Router } from 'express';
import { requireAdmin, hashPin } from '../auth';
import { db } from '../db';
import { render } from '../template';
import type { User } from '../auth';

const router = Router();

function getAdminData() {
  const users = db.prepare('SELECT id, phone, email, name, is_admin, created_at FROM users ORDER BY name').all() as {
    id: number; phone: string | null; email: string | null; name: string; is_admin: number; created_at: string;
  }[];
  const trips = db.prepare(`
    SELECT t.id, t.name, t.created_at, u.name AS created_by_name,
      COUNT(DISTINCT tm.user_id) AS member_count,
      COUNT(DISTINCT e.id) AS expense_count,
      COALESCE(SUM(e.amount), 0) AS total_amount
    FROM trips t
    JOIN users u ON u.id = t.created_by
    LEFT JOIN trip_members tm ON tm.trip_id = t.id
    LEFT JOIN expenses e ON e.trip_id = t.id
    GROUP BY t.id ORDER BY t.created_at DESC
  `).all() as {
    id: number; name: string; created_at: string; created_by_name: string;
    member_count: number; expense_count: number; total_amount: number;
  }[];
  const accessLog = db.prepare(
    'SELECT identifier, user_name, ip, success, created_at FROM access_log ORDER BY created_at DESC LIMIT 100'
  ).all() as { identifier: string; user_name: string | null; ip: string; success: number; created_at: string }[];
  return { users, trips, accessLog };
}

router.get('/admin', requireAdmin, (req, res) => {
  const user = req.user as User;
  const { users, trips, accessLog } = getAdminData();
  const errorMsg   = (req.query.error   as string | undefined) ?? null;
  const successMsg = (req.query.success as string | undefined) ?? null;
  res.send(render('admin.html', {
    ...res.locals, user, users, userCount: users.length,
    trips, tripCount: trips.length, accessLog, error: errorMsg, success: successMsg,
  }));
});

router.post('/admin/user/add', requireAdmin, (req, res) => {
  const user = req.user as User;
  const { t } = res.locals;
  const phone = (req.body?.phone as string ?? '').trim();
  const name  = (req.body?.name  as string ?? '').trim();
  const pin   = (req.body?.pin   as string ?? '').trim();
  const email = (req.body?.email as string ?? '').trim().toLowerCase() || null;

  const renderErr = (error: string) => {
    const { users, trips } = getAdminData();
    return render('admin.html', {
      ...res.locals, user, users, userCount: users.length,
      trips, tripCount: trips.length, error, success: null,
    });
  };

  if (!phone || !name || !pin) { res.send(renderErr(t.adminErrorAllFields)); return; }
  if (!/^\d{4,6}$/.test(pin))  { res.send(renderErr(t.adminErrorPin)); return; }

  try {
    db.prepare('INSERT INTO users (phone, name, pin_hash, email) VALUES (?, ?, ?, ?)')
      .run(phone, name, hashPin(pin), email);
    res.redirect('/admin?success=1');
  } catch {
    res.send(renderErr(t.adminErrorPhone));
  }
});

router.post('/admin/user/:id/edit', requireAdmin, (req, res) => {
  const uid   = Number(req.params.id);
  const name  = (req.body?.name  as string ?? '').trim();
  const phone = (req.body?.phone as string ?? '').trim();
  const pin   = (req.body?.pin   as string ?? '').trim();
  const email = (req.body?.email as string ?? '').trim().toLowerCase();
  if (name)  db.prepare('UPDATE users SET name  = ? WHERE id = ?').run(name,  uid);
  if (phone) db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, uid);
  if (email) db.prepare('UPDATE users SET email = ? WHERE id = ?').run(email, uid);
  if (pin && /^\d{4,6}$/.test(pin)) db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(hashPin(pin), uid);
  res.redirect('/admin?success=1');
});

router.post('/admin/user/:id/delete', requireAdmin, (req, res) => {
  const { t } = res.locals;
  const uid = Number(req.params.id);
  const target = db.prepare('SELECT is_admin FROM users WHERE id = ?').get(uid) as { is_admin: number } | undefined;
  if (!target || target.is_admin) { res.redirect('/admin?error=1'); return; }
  const hasTrips = db.prepare('SELECT 1 FROM trips WHERE created_by = ? LIMIT 1').get(uid);
  if (hasTrips) {
    const { users, trips } = getAdminData();
    const user = req.user as User;
    res.send(render('admin.html', {
      ...res.locals, user, users, userCount: users.length,
      trips, tripCount: trips.length, error: t.adminErrorUserHasTrips, success: null,
    }));
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(uid);
  res.redirect('/admin?success=1');
});

router.post('/admin/trip/:id/delete', requireAdmin, (req, res) => {
  const tid = Number(req.params.id);
  db.prepare('DELETE FROM trips WHERE id = ?').run(tid);
  res.redirect('/admin?success=1');
});

router.post('/admin/expense/:id/edit', requireAdmin, (req, res) => {
  const eid         = Number(req.params.id);
  const description = (req.body?.description as string ?? '').trim();
  const amountStr   = (req.body?.amount       as string ?? '').trim();
  const expenseDate = (req.body?.expense_date as string ?? '').trim();

  const expense = db.prepare('SELECT * FROM expenses WHERE id = ?').get(eid) as {
    id: number; trip_id: number; amount: number;
  } | undefined;
  if (!expense) { res.redirect('/admin'); return; }

  const amount = amountStr ? parseFloat(amountStr) : expense.amount;
  if (description) db.prepare('UPDATE expenses SET description = ? WHERE id = ?').run(description, eid);
  if (expenseDate) db.prepare('UPDATE expenses SET expense_date = ? WHERE id = ?').run(expenseDate, eid);

  if (amountStr && !isNaN(amount)) {
    db.prepare('UPDATE expenses SET amount = ? WHERE id = ?').run(amount, eid);
    const splits = db.prepare('SELECT user_id FROM expense_splits WHERE expense_id = ? ORDER BY id').all(eid) as { user_id: number }[];
    const n = splits.length;
    if (n > 0) {
      const share = Math.round((amount / n) * 100) / 100;
      const remainder = Math.round((amount - share * n) * 100) / 100;
      db.prepare('DELETE FROM expense_splits WHERE expense_id = ?').run(eid);
      const ins = db.prepare('INSERT INTO expense_splits (expense_id, user_id, share_amount) VALUES (?, ?, ?)');
      splits.forEach((s, i) => ins.run(eid, s.user_id, i === 0 ? share + remainder : share));
    }
  }

  res.redirect(`/trip/${expense.trip_id}`);
});

export default router;
