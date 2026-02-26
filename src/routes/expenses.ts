import { Router } from 'express';
import { requireLogin } from '../auth';
import { db } from '../db';
import { render } from '../template';
import type { User } from '../auth';

const router = Router();

function getMembers(tripId: number, userId: number, isAdmin: boolean): { id: number; name: string }[] | null {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ?').get(tripId);
  if (!trip) return null;
  const membership = db.prepare('SELECT 1 FROM trip_members WHERE trip_id = ? AND user_id = ?').get(tripId, userId);
  if (!membership && !isAdmin) return null;
  return db.prepare(`
    SELECT u.id, u.name FROM trip_members tm
    JOIN users u ON u.id = tm.user_id
    WHERE tm.trip_id = ? ORDER BY u.name
  `).all(tripId) as { id: number; name: string }[];
}

router.get('/trip/:id/add', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);
  const members = getMembers(tripId, user.id, Boolean(user.is_admin));
  if (!members) { res.status(403).send('Access denied'); return; }
  const today = new Date().toISOString().split('T')[0];
  res.send(render('expense-form.html', { ...res.locals, user, tripId, members, today }));
});

router.post('/trip/:id/add', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);
  const { t } = res.locals;

  const members = getMembers(tripId, user.id, Boolean(user.is_admin));
  if (!members) { res.status(403).send('Access denied'); return; }

  const description = (req.body?.description  as string ?? '').trim();
  const amountStr   = (req.body?.amount        as string ?? '').trim();
  const expenseDate = (req.body?.expense_date  as string ?? '').trim();
  const paidByStr   = (req.body?.paid_by       as string ?? '').trim();

  let splitWith: number[] = [];
  const rawSplit = req.body?.split_with;
  if (Array.isArray(rawSplit)) splitWith = rawSplit.map(Number);
  else if (rawSplit != null) splitWith = [Number(rawSplit)];

  const amount = parseFloat(amountStr);
  const paidBy = parseInt(paidByStr, 10);
  const today  = new Date().toISOString().split('T')[0];

  if (!description || isNaN(amount) || amount <= 0 || !expenseDate || isNaN(paidBy) || splitWith.length === 0) {
    res.send(render('expense-form.html', { ...res.locals, user, tripId, members, today, error: t.expError }));
    return;
  }

  const n = splitWith.length;
  const share = Math.round((amount / n) * 100) / 100;
  const remainder = Math.round((amount - share * n) * 100) / 100;

  const result = db.prepare(
    'INSERT INTO expenses (trip_id, paid_by, description, amount, expense_date) VALUES (?, ?, ?, ?, ?)'
  ).run(tripId, paidBy, description, amount, expenseDate);
  const expenseId = result.lastInsertRowid as number;

  const insertSplit = db.prepare('INSERT INTO expense_splits (expense_id, user_id, share_amount) VALUES (?, ?, ?)');
  for (let i = 0; i < splitWith.length; i++) {
    insertSplit.run(expenseId, splitWith[i], i === 0 ? share + remainder : share);
  }

  res.redirect(`/trip/${tripId}`);
});

router.get('/expense/:id/delete', requireLogin, (req, res) => {
  const user = req.user as User;
  const expenseId = Number(req.params.id);

  const expense = db.prepare('SELECT * FROM expenses WHERE id = ?').get(expenseId) as {
    id: number; trip_id: number; paid_by: number;
  } | undefined;
  if (!expense) { res.status(404).send('Not found'); return; }
  if (expense.paid_by !== user.id && !user.is_admin) { res.status(403).send('Access denied'); return; }

  db.prepare('DELETE FROM expenses WHERE id = ?').run(expenseId);
  res.redirect(`/trip/${expense.trip_id}`);
});

export default router;
