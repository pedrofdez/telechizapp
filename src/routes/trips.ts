import { Router } from 'express';
import { requireLogin, requireAdmin, isTripAdmin, canManageTrip } from '../auth';
import { db } from '../db';
import { render } from '../template';
import { getBalances, calculateSettlements, getSettlementConfirmations } from '../services/settlements';
import { listNights } from '../services/accommodation';
import { listActiveInvites } from '../services/invites';
import { canModifyExpense } from './expenses';
import type { User } from '../auth';

const router = Router();

router.get('/', requireLogin, (req, res) => {
  const user = req.user as User;

  const trips = db.prepare(`
    SELECT
      t.id, t.name, t.is_active, t.created_at,
      COUNT(DISTINCT e.id) AS expense_count,
      COALESCE(SUM(e.amount), 0) AS total_amount
    FROM trips t
    JOIN trip_members tm ON tm.trip_id = t.id AND tm.user_id = ?
    LEFT JOIN expenses e ON e.trip_id = t.id
    GROUP BY t.id
    ORDER BY t.created_at DESC
  `).all(user.id) as { id: number; name: string; is_active: number; created_at: string; expense_count: number; total_amount: number }[];

  const tripRows = trips.map(trip => ({ ...trip, isClosed: !trip.is_active }));

  res.send(render('dashboard.html', { ...res.locals, user, trips: tripRows }));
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

  // The creator runs their own trip by default; more can be assigned later.
  const insertMember = db.prepare(
    'INSERT INTO trip_members (trip_id, user_id, is_trip_admin) VALUES (?, ?, ?)'
  );
  for (const uid of members) insertMember.run(tripId, uid, uid === user.id ? 1 : 0);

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
    SELECT u.id, u.name, tm.is_trip_admin FROM trip_members tm
    JOIN users u ON u.id = tm.user_id
    WHERE tm.trip_id = ? ORDER BY u.name
  `).all(tripId) as { id: number; name: string; is_trip_admin: number }[];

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

  // Resolved once here rather than per expense, and before the map below reads it.
  const tripAdmin = isTripAdmin(user.id, tripId);

  const expensesAnnotated = expenses.map(e => {
    const isAccommodation = e.type === 'accommodation';
    const nightsCount = isAccommodation && e.from_date && e.to_date
      ? listNights(e.from_date, e.to_date).length : 0;
    return {
      ...e,
      isAccommodation,
      nightsCount,
      splits: splitsByExpense.get(e.id) ?? [],
      canDelete: canModifyExpense(user, e, tripAdmin),
      canEdit:   canModifyExpense(user, e, tripAdmin),
    };
  });

  const rawBalances = getBalances(tripId);
  const balances = rawBalances.map(b => ({
    ...b,
    netClass: b.net > 0.005 ? 'positive' : b.net < -0.005 ? 'negative' : '',
  }));
  const confirmations = new Map(
    getSettlementConfirmations(tripId).map(c => [
      `${c.fromId}:${c.toId}:${c.amountCents}`,
      c,
    ])
  );
  const settlements = calculateSettlements(tripId).map(s => {
    const amountCents = Math.round(s.amount * 100);
    const confirmation = confirmations.get(`${s.fromId}:${s.toId}:${amountCents}`);
    const debtorConfirmed = confirmation?.debtorConfirmed ?? false;
    const creditorConfirmed = confirmation?.creditorConfirmed ?? false;
    return {
      ...s,
      amountCents,
      debtorConfirmed,
      creditorConfirmed,
      isDone: debtorConfirmed && creditorConfirmed,
      canConfirmPaid: !trip.is_active && s.fromId === user.id && !debtorConfirmed,
      canConfirmReceived: !trip.is_active && s.toId === user.id && !creditorConfirmed,
      canConfirmAsAdmin: !trip.is_active
        && tripAdmin
        && s.fromId !== user.id
        && s.toId !== user.id
        && !(debtorConfirmed && creditorConfirmed),
    };
  });

  // Trip admins manage the trip; only full admins may appoint other trip admins.
  const canManageMembers = Boolean(user.is_admin) || tripAdmin;
  const canManageStatus = canManageMembers;
  const canAssignTripAdmins = Boolean(user.is_admin);
  const memberRows = members.map(m => ({
    ...m,
    isTripAdmin: Boolean(m.is_trip_admin),
    isSelf: m.id === user.id,
  }));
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
    user, trip: { ...trip, isClosed: !trip.is_active }, members: memberRows, memberCount: members.length,
    expenses: expensesAnnotated, balances, settlements,
    canManageMembers, canManageStatus, canAssignTripAdmins, nonMembers, invites,
  }));
});

/** Closes or reopens a trip. Reopening invalidates payment acknowledgements. */
router.post('/trip/:id/status', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);
  const trip = db.prepare('SELECT id FROM trips WHERE id = ?').get(tripId) as { id: number } | undefined;
  if (!trip) { res.status(404).send('Trip not found'); return; }
  if (!canManageTrip(user, tripId)) { res.status(403).send('Access denied'); return; }

  const makeActive = req.body?.active === '1';
  db.exec('BEGIN');
  try {
    db.prepare('UPDATE trips SET is_active = ? WHERE id = ?').run(makeActive ? 1 : 0, tripId);
    if (makeActive) {
      db.prepare('DELETE FROM settlement_confirmations WHERE trip_id = ?').run(tripId);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  res.redirect(`/trip/${tripId}`);
});

/** Records one side of the debtor/creditor payment handshake. */
router.post('/trip/:id/settlement/:fromId/:toId/:amountCents/confirm', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);
  const fromId = Number(req.params.fromId);
  const toId = Number(req.params.toId);
  const amountCents = Number(req.params.amountCents);

  if (![tripId, fromId, toId, amountCents].every(Number.isInteger) || amountCents <= 0) {
    res.status(400).send('Bad request'); return;
  }

  const trip = db.prepare('SELECT is_active FROM trips WHERE id = ?').get(tripId) as
    { is_active: number } | undefined;
  if (!trip) { res.status(404).send('Trip not found'); return; }
  if (trip.is_active) { res.status(409).send('Trip must be closed first'); return; }
  const isParty = user.id === fromId || user.id === toId;
  const adminOverride = !isParty && isTripAdmin(user.id, tripId);
  if (!isParty && !adminOverride) { res.status(403).send('Access denied'); return; }

  const current = calculateSettlements(tripId).find(s =>
    s.fromId === fromId && s.toId === toId && Math.round(s.amount * 100) === amountCents
  );
  if (!current) { res.status(409).send('Settlement is no longer current'); return; }

  db.prepare(`
    INSERT OR IGNORE INTO settlement_confirmations
      (trip_id, from_user_id, to_user_id, amount_cents)
    VALUES (?, ?, ?, ?)
  `).run(tripId, fromId, toId, amountCents);

  if (adminOverride) {
    db.prepare(`
      UPDATE settlement_confirmations
      SET debtor_confirmed_at = datetime('now'), creditor_confirmed_at = datetime('now')
      WHERE trip_id = ? AND from_user_id = ? AND to_user_id = ? AND amount_cents = ?
    `).run(tripId, fromId, toId, amountCents);
  } else if (user.id === toId) {
    // Receipt proves the money was sent as well, so the creditor's stronger
    // confirmation completes both sides even if the debtor did not tap first.
    db.prepare(`
      UPDATE settlement_confirmations
      SET debtor_confirmed_at = COALESCE(debtor_confirmed_at, datetime('now')),
          creditor_confirmed_at = datetime('now')
      WHERE trip_id = ? AND from_user_id = ? AND to_user_id = ? AND amount_cents = ?
    `).run(tripId, fromId, toId, amountCents);
  } else {
    db.prepare(`
      UPDATE settlement_confirmations SET debtor_confirmed_at = datetime('now')
      WHERE trip_id = ? AND from_user_id = ? AND to_user_id = ? AND amount_cents = ?
    `).run(tripId, fromId, toId, amountCents);
  }

  res.redirect(`/trip/${tripId}`);
});

/**
 * Adds members to an existing trip. Admin-only.
 *
 * Joining late is safe for the money: getBalances() derives its rows from
 * trip_members, so a new member starts at 0/0/0 and only appears in the
 * settlement plan once they're included in an expense split.
 */
router.post('/trip/:id/members/add', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);

  const trip = db.prepare('SELECT id FROM trips WHERE id = ?').get(tripId) as { id: number } | undefined;
  if (!trip) { res.status(404).send('Trip not found'); return; }
  if (!canManageTrip(user, tripId)) { res.status(403).send('Access denied'); return; }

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

/**
 * Grants or revokes trip-admin on an existing member. Global admins only —
 * trip admins can run their trip but can't appoint peers, so the set of people
 * with power over a trip can only be widened by a full admin.
 */
router.post('/trip/:id/members/:uid/admin', requireAdmin, (req, res) => {
  const tripId = Number(req.params.id);
  const uid    = Number(req.params.uid);
  const grant  = req.body?.grant === '1' ? 1 : 0;

  if (!Number.isInteger(tripId) || !Number.isInteger(uid)) {
    res.status(400).send('Bad request'); return;
  }

  // No-op if the target isn't on this trip, so a hand-crafted id does nothing.
  db.prepare('UPDATE trip_members SET is_trip_admin = ? WHERE trip_id = ? AND user_id = ?')
    .run(grant, tripId, uid);

  res.redirect(`/trip/${tripId}`);
});

export default router;
