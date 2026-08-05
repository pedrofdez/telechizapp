import { Router } from 'express';
import { requireLogin, requireAdmin } from '../auth';
import { db } from '../db';
import { render } from '../template';
import { getBalances, calculateSettlements } from '../services/settlements';
import { listNights } from '../services/accommodation';
import { listActiveInvites } from '../services/invites';
import { canModifyExpense } from './expenses';
import type { User } from '../auth';

const router = Router();

router.get('/', requireLogin, (req, res) => {
  const user = req.user as User;

  const trips = db.prepare(`
    SELECT
      t.id, t.name, t.created_at,
      COUNT(DISTINCT e.id) AS expense_count,
      COALESCE(SUM(e.amount), 0) AS total_amount
    FROM trips t
    JOIN trip_members tm ON tm.trip_id = t.id AND tm.user_id = ?
    LEFT JOIN expenses e ON e.trip_id = t.id
    GROUP BY t.id
    ORDER BY t.created_at DESC
  `).all(user.id) as { id: number; name: string; created_at: string; expense_count: number; total_amount: number }[];

  res.send(render('dashboard.html', { ...res.locals, user, trips }));
});

router.get('/trip/new', requireLogin, (req, res) => {
  const user = req.user as User;
  const allUsers = db.prepare('SELECT id, name, phone FROM users ORDER BY name').all() as { id: number; name: string; phone: string }[];
  res.send(render('trip-form.html', { ...res.locals, user, allUsers }));
});

router.post('/trip/new', requireLogin, (req, res) => {
  const user = req.user as User;
  const { t } = res.locals;
  const name = (req.body?.name as string ?? '').trim();

  if (!name) {
    const allUsers = db.prepare('SELECT id, name, phone FROM users ORDER BY name').all() as { id: number; name: string; phone: string }[];
    res.send(render('trip-form.html', { ...res.locals, user, allUsers, error: t.tripFormErrorName }));
    return;
  }

  let members: number[] = [];
  const raw = req.body?.members;
  if (Array.isArray(raw)) members = raw.map(Number);
  else if (raw != null) members = [Number(raw)];
  if (!members.includes(user.id)) members.push(user.id);

  const result = db.prepare('INSERT INTO trips (name, created_by) VALUES (?, ?)').run(name, user.id);
  const tripId = result.lastInsertRowid as number;

  const insertMember = db.prepare('INSERT INTO trip_members (trip_id, user_id) VALUES (?, ?)');
  for (const uid of members) insertMember.run(tripId, uid);

  res.redirect(`/trip/${tripId}`);
});

router.get('/trip/:id', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);

  const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(tripId) as {
    id: number; name: string; created_by: number; is_active: number; created_at: string;
  } | undefined;
  if (!trip) { res.status(404).send('Trip not found'); return; }

  const membership = db.prepare('SELECT 1 FROM trip_members WHERE trip_id = ? AND user_id = ?').get(tripId, user.id);
  if (!membership && !user.is_admin) { res.status(403).send('Access denied'); return; }

  const members = db.prepare(`
    SELECT u.id, u.name FROM trip_members tm
    JOIN users u ON u.id = tm.user_id
    WHERE tm.trip_id = ? ORDER BY u.name
  `).all(tripId) as { id: number; name: string }[];

  const expenses = db.prepare(`
    SELECT e.id, e.description, e.amount, e.expense_date, e.paid_by, e.created_by,
      e.type, e.from_date, e.to_date,
      u.name AS paid_by_name, e.created_at,
      (SELECT GROUP_CONCAT(u2.name, ', ')
       FROM expense_splits es2 JOIN users u2 ON u2.id = es2.user_id
       WHERE es2.expense_id = e.id) AS split_names
    FROM expenses e
    JOIN users u ON u.id = e.paid_by
    WHERE e.trip_id = ?
    ORDER BY e.expense_date DESC, e.created_at DESC
  `).all(tripId) as {
    id: number; description: string; amount: number; expense_date: string;
    paid_by: number; created_by: number | null; paid_by_name: string;
    created_at: string; split_names: string;
    type: string; from_date: string | null; to_date: string | null;
  }[];

  const splitRows = db.prepare(`
    SELECT es.expense_id, es.share_amount, u.name
    FROM expense_splits es
    JOIN users u ON u.id = es.user_id
    JOIN expenses e ON e.id = es.expense_id
    WHERE e.trip_id = ?
    ORDER BY u.name
  `).all(tripId) as { expense_id: number; share_amount: number; name: string }[];
  const splitsByExpense = new Map<number, { name: string; share_amount: number }[]>();
  for (const r of splitRows) {
    if (!splitsByExpense.has(r.expense_id)) splitsByExpense.set(r.expense_id, []);
    splitsByExpense.get(r.expense_id)!.push({ name: r.name, share_amount: r.share_amount });
  }

  const expensesAnnotated = expenses.map(e => {
    const isAccommodation = e.type === 'accommodation';
    const nightsCount = isAccommodation && e.from_date && e.to_date
      ? listNights(e.from_date, e.to_date).length : 0;
    return {
      ...e,
      isAccommodation,
      nightsCount,
      splits: splitsByExpense.get(e.id) ?? [],
      canDelete: canModifyExpense(user, e),
      canEdit:   canModifyExpense(user, e),
    };
  });

  const rawBalances = getBalances(tripId);
  const balances = rawBalances.map(b => ({
    ...b,
    netClass: b.net > 0.005 ? 'positive' : b.net < -0.005 ? 'negative' : '',
  }));
  const settlements = calculateSettlements(tripId);

  // Only admins may add members after creation, so only they need the candidate list.
  const canManageMembers = Boolean(user.is_admin);
  const nonMembers = canManageMembers
    ? db.prepare(`
        SELECT id, name FROM users
        WHERE id NOT IN (SELECT user_id FROM trip_members WHERE trip_id = ?)
        ORDER BY name
      `).all(tripId) as { id: number; name: string }[]
    : [];

  const invites = canManageMembers ? listActiveInvites(tripId) : [];

  res.send(render('trip-detail.html', {
    ...res.locals,
    user, trip, members, memberCount: members.length,
    expenses: expensesAnnotated, balances, settlements,
    canManageMembers, nonMembers, invites,
  }));
});

/**
 * Adds members to an existing trip. Admin-only.
 *
 * Joining late is safe for the money: getBalances() derives its rows from
 * trip_members, so a new member starts at 0/0/0 and only appears in the
 * settlement plan once they're included in an expense split.
 */
router.post('/trip/:id/members/add', requireAdmin, (req, res) => {
  const tripId = Number(req.params.id);

  const trip = db.prepare('SELECT id FROM trips WHERE id = ?').get(tripId) as { id: number } | undefined;
  if (!trip) { res.status(404).send('Trip not found'); return; }

  // Checkbox arrays arrive as an array or a bare single value.
  const raw = req.body?.members;
  let ids: number[] = [];
  if (Array.isArray(raw)) ids = raw.map(Number);
  else if (raw != null) ids = [Number(raw)];

  // The SELECT drops ids that don't exist in users; OR IGNORE absorbs anyone
  // already on the trip, so a double submit is harmless.
  const add = db.prepare(
    'INSERT OR IGNORE INTO trip_members (trip_id, user_id) SELECT ?, id FROM users WHERE id = ?'
  );
  for (const uid of ids) {
    if (Number.isInteger(uid)) add.run(tripId, uid);
  }

  res.redirect(`/trip/${tripId}`);
});

export default router;
