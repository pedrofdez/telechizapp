import { Router, Response } from 'express';
import { requireLogin, isTripAdmin } from '../auth';
import { db } from '../db';
import { render } from '../template';
import { listNights, computeNightShares } from '../services/accommodation';
import type { User } from '../auth';
import type { Translations } from '../i18n';

const router = Router();

interface Member { id: number; name: string }

interface ExpenseRow {
  id: number;
  trip_id: number;
  paid_by: number;
  created_by: number | null;
  description: string;
  amount: number;
  expense_date: string;
  type: string;
  from_date: string | null;
  to_date: string | null;
}

type ExpenseType = 'standard' | 'accommodation';

interface ExpenseDraft {
  id?: number;
  type: ExpenseType;
  description: string;
  amount: string;
  expense_date: string;
  from_date: string;
  to_date: string;
  paid_by: number | null;
  splitWith: Set<number>;
  nights: Map<string, Set<number>>;
}

/**
 * Who may edit or delete an expense: whoever paid for it, whoever entered it,
 * an admin of its trip, or a global admin. `created_by` is NULL only on rows
 * predating that column, which initDb backfills to paid_by.
 *
 * `tripAdmin` is passed in rather than looked up so the trip page can resolve
 * it once instead of once per expense.
 */
export function canModifyExpense(
  user: User,
  row: { paid_by: number; created_by: number | null },
  tripAdmin = false,
): boolean {
  return row.paid_by === user.id
    || row.created_by === user.id
    || tripAdmin
    || Boolean(user.is_admin);
}

function getMembers(tripId: number, userId: number, isAdmin: boolean): Member[] | null {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ?').get(tripId);
  if (!trip) return null;
  const member = db.prepare('SELECT 1 FROM trip_members WHERE trip_id = ? AND user_id = ?').get(tripId, userId);
  if (!member && !isAdmin) return null;
  return db.prepare(`
    SELECT u.id, u.name FROM trip_members tm
    JOIN users u ON u.id = tm.user_id
    WHERE tm.trip_id = ? ORDER BY u.name
  `).all(tripId) as unknown as Member[];
}

function loadDraft(id: number): {
  draft: ExpenseDraft; tripId: number; paid_by: number; created_by: number | null;
} | null {
  const e = db.prepare('SELECT * FROM expenses WHERE id = ?').get(id) as ExpenseRow | undefined;
  if (!e) return null;

  const splitWith = new Set<number>();
  const nights = new Map<string, Set<number>>();

  if (e.type === 'accommodation') {
    const rows = db.prepare(
      'SELECT user_id, night_date FROM expense_nights WHERE expense_id = ?'
    ).all(id) as { user_id: number; night_date: string }[];
    for (const r of rows) {
      if (!nights.has(r.night_date)) nights.set(r.night_date, new Set());
      nights.get(r.night_date)!.add(r.user_id);
    }
  } else {
    const rows = db.prepare(
      'SELECT user_id FROM expense_splits WHERE expense_id = ?'
    ).all(id) as { user_id: number }[];
    for (const r of rows) splitWith.add(r.user_id);
  }

  return {
    tripId: e.trip_id,
    paid_by: e.paid_by,
    created_by: e.created_by,
    draft: {
      id,
      type: e.type === 'accommodation' ? 'accommodation' : 'standard',
      description: e.description,
      amount: String(e.amount),
      expense_date: e.expense_date,
      from_date: e.from_date ?? '',
      to_date: e.to_date ?? '',
      paid_by: e.paid_by,
      splitWith,
      nights,
    },
  };
}

function parseNightCheckboxes(raw: unknown): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>();
  const arr: string[] = Array.isArray(raw)
    ? (raw as unknown[]).map(String)
    : raw == null ? [] : [String(raw)];
  for (const item of arr) {
    const idx = item.indexOf(':');
    if (idx < 0) continue;
    const date = item.slice(0, idx);
    const uid = Number(item.slice(idx + 1));
    if (!date || !Number.isFinite(uid)) continue;
    if (!out.has(date)) out.set(date, new Set());
    out.get(date)!.add(uid);
  }
  return out;
}

function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

interface FormViewCtx {
  user: User;
  tripId: number;
  members: Member[];
  draft: ExpenseDraft;
  mode: 'create' | 'edit';
  error?: string;
}

function renderForm(res: Response, ctx: FormViewCtx) {
  const { draft, members } = ctx;
  const nights = draft.type === 'accommodation' && draft.from_date && draft.to_date && draft.from_date < draft.to_date
    ? listNights(draft.from_date, draft.to_date)
    : [];

  const stdMembers = members.map(m => ({
    ...m,
    isInSplit: draft.splitWith.has(m.id),
    isPayer: m.id === draft.paid_by,
  }));

  const nightRows = nights.map(date => ({
    date,
    members: members.map(m => ({
      name: m.name,
      value: `${date}:${m.id}`,
      checked: draft.nights.get(date)?.has(m.id) ?? false,
    })),
  }));

  const action = ctx.mode === 'edit'
    ? `/expense/${draft.id}/edit`
    : `/trip/${ctx.tripId}/add`;

  const t = res.locals.t as Translations;
  return res.send(render('expense-form.html', {
    ...res.locals,
    user: ctx.user,
    tripId: ctx.tripId,
    members,
    stdMembers,
    nightRows,
    nights,
    hasMatrix: nights.length > 0,
    membersJson: JSON.stringify(members.map(m => ({ id: m.id, name: m.name }))),
    noDataMsgJson: JSON.stringify(t.expPickDatesFirst),
    mode: ctx.mode,
    draft,
    action,
    today: todayISO(),
    error: ctx.error ?? null,
    isAccommodation: draft.type === 'accommodation',
  }));
}

interface SaveResult {
  ok: boolean;
  error?: string;
  draft?: ExpenseDraft;
  expenseId?: number;
}

function saveExpense(
  body: Record<string, unknown>,
  tripId: number,
  editId: number | null,
  t: Translations,
  /** Who is entering it. Recorded on create; never reassigned on edit. */
  createdBy: number,
): SaveResult {
  const type: ExpenseType = body?.type === 'accommodation' ? 'accommodation' : 'standard';
  const description = String(body?.description ?? '').trim();
  const amountStr   = String(body?.amount      ?? '').trim();
  const paidByStr   = String(body?.paid_by     ?? '').trim();
  const amount = parseFloat(amountStr);
  const paidBy = parseInt(paidByStr, 10);

  if (type === 'accommodation') {
    const fromDate = String(body?.from_date ?? '').trim();
    const toDate   = String(body?.to_date   ?? '').trim();
    const attendees = parseNightCheckboxes(body?.night);

    const draft: ExpenseDraft = {
      id: editId ?? undefined,
      type: 'accommodation',
      description, amount: amountStr,
      expense_date: '',
      from_date: fromDate, to_date: toDate,
      paid_by: Number.isFinite(paidBy) ? paidBy : null,
      splitWith: new Set(),
      nights: attendees,
    };

    if (!description || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(paidBy) || !fromDate || !toDate) {
      return { ok: false, error: t.expError, draft };
    }
    if (fromDate >= toDate) {
      return { ok: false, error: t.expErrorDateRange, draft };
    }
    const nights = listNights(fromDate, toDate);
    for (const n of nights) {
      const a = attendees.get(n);
      if (!a || a.size === 0) return { ok: false, error: t.expErrorEmptyNight, draft };
    }

    const attendeesArrays = new Map<string, number[]>();
    for (const [date, set] of attendees) attendeesArrays.set(date, [...set].sort((a, b) => a - b));
    const shares = computeNightShares(amount, nights, attendeesArrays);

    let expenseId = editId ?? 0;
    if (editId) {
      // Note: expense_date is preserved on edit so list ordering stays stable.
      // It was set to today() at creation per the trip's sort convention.
      db.prepare(
        `UPDATE expenses SET description = ?, amount = ?, paid_by = ?,
           type = 'accommodation', from_date = ?, to_date = ?
         WHERE id = ?`
      ).run(description, amount, paidBy, fromDate, toDate, editId);
      db.prepare('DELETE FROM expense_nights WHERE expense_id = ?').run(editId);
      db.prepare('DELETE FROM expense_splits WHERE expense_id = ?').run(editId);
    } else {
      const r = db.prepare(
        `INSERT INTO expenses (trip_id, paid_by, created_by, description, amount, expense_date, type, from_date, to_date)
         VALUES (?, ?, ?, ?, ?, ?, 'accommodation', ?, ?)`
      ).run(tripId, paidBy, createdBy, description, amount, todayISO(), fromDate, toDate);
      expenseId = r.lastInsertRowid as number;
    }

    const insertNight = db.prepare(
      'INSERT INTO expense_nights (expense_id, user_id, night_date) VALUES (?, ?, ?)'
    );
    for (const [date, uids] of attendeesArrays) for (const uid of uids) insertNight.run(expenseId, uid, date);

    const insertSplit = db.prepare(
      'INSERT INTO expense_splits (expense_id, user_id, share_amount) VALUES (?, ?, ?)'
    );
    for (const s of shares) insertSplit.run(expenseId, s.user_id, s.share_amount);

    return { ok: true, expenseId };
  }

  // standard
  const expenseDate = String(body?.expense_date ?? '').trim();
  let splitWith: number[] = [];
  const rawSplit = body?.split_with;
  if (Array.isArray(rawSplit)) splitWith = (rawSplit as unknown[]).map(v => Number(v));
  else if (rawSplit != null) splitWith = [Number(rawSplit)];
  splitWith = splitWith.filter(Number.isFinite);

  const draft: ExpenseDraft = {
    id: editId ?? undefined,
    type: 'standard',
    description, amount: amountStr,
    expense_date: expenseDate,
    from_date: '', to_date: '',
    paid_by: Number.isFinite(paidBy) ? paidBy : null,
    splitWith: new Set(splitWith),
    nights: new Map(),
  };

  if (!description || !Number.isFinite(amount) || amount <= 0 || !expenseDate || !Number.isFinite(paidBy) || splitWith.length === 0) {
    return { ok: false, error: t.expError, draft };
  }

  const n = splitWith.length;
  const share = Math.round((amount / n) * 100) / 100;
  const remainder = Math.round((amount - share * n) * 100) / 100;

  let expenseId = editId ?? 0;
  if (editId) {
    db.prepare(
      `UPDATE expenses SET description = ?, amount = ?, expense_date = ?, paid_by = ?,
         type = 'standard', from_date = NULL, to_date = NULL
       WHERE id = ?`
    ).run(description, amount, expenseDate, paidBy, editId);
    db.prepare('DELETE FROM expense_nights WHERE expense_id = ?').run(editId);
    db.prepare('DELETE FROM expense_splits WHERE expense_id = ?').run(editId);
  } else {
    const r = db.prepare(
      `INSERT INTO expenses (trip_id, paid_by, created_by, description, amount, expense_date, type)
       VALUES (?, ?, ?, ?, ?, ?, 'standard')`
    ).run(tripId, paidBy, createdBy, description, amount, expenseDate);
    expenseId = r.lastInsertRowid as number;
  }

  const insertSplit = db.prepare(
    'INSERT INTO expense_splits (expense_id, user_id, share_amount) VALUES (?, ?, ?)'
  );
  for (let i = 0; i < splitWith.length; i++) {
    insertSplit.run(expenseId, splitWith[i], i === 0 ? share + remainder : share);
  }
  return { ok: true, expenseId };
}

// ── Routes ─────────────────────────────────────────────────────────

router.get('/trip/:id/add', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);
  const members = getMembers(tripId, user.id, Boolean(user.is_admin));
  if (!members) { res.status(403).send('Access denied'); return; }
  const trip = db.prepare('SELECT is_active FROM trips WHERE id = ?').get(tripId) as { is_active: number } | undefined;
  if (!trip?.is_active) { res.status(409).send(res.locals.t.tripClosedExpenseBlocked); return; }

  const draft: ExpenseDraft = {
    type: 'standard',
    description: '', amount: '',
    expense_date: todayISO(),
    from_date: '', to_date: '',
    paid_by: user.id,
    splitWith: new Set(members.map(m => m.id)),
    nights: new Map(),
  };

  renderForm(res, { user, tripId, members, draft, mode: 'create' });
});

router.post('/trip/:id/add', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);
  const { t } = res.locals;

  const members = getMembers(tripId, user.id, Boolean(user.is_admin));
  if (!members) { res.status(403).send('Access denied'); return; }
  const trip = db.prepare('SELECT is_active FROM trips WHERE id = ?').get(tripId) as { is_active: number } | undefined;
  if (!trip?.is_active) { res.status(409).send(t.tripClosedExpenseBlocked); return; }

  const result = saveExpense(req.body, tripId, null, t, user.id);
  if (!result.ok) {
    renderForm(res, { user, tripId, members, draft: result.draft!, mode: 'create', error: result.error });
    return;
  }
  res.redirect(`/trip/${tripId}`);
});

router.get('/expense/:id/edit', requireLogin, (req, res) => {
  const user = req.user as User;
  const expenseId = Number(req.params.id);
  const loaded = loadDraft(expenseId);
  if (!loaded) { res.status(404).send('Not found'); return; }
  if (!canModifyExpense(user, loaded, isTripAdmin(user.id, loaded.tripId))) {
    res.status(403).send('Access denied'); return;
  }

  const members = getMembers(loaded.tripId, user.id, Boolean(user.is_admin));
  if (!members) { res.status(403).send('Access denied'); return; }

  renderForm(res, { user, tripId: loaded.tripId, members, draft: loaded.draft, mode: 'edit' });
});

router.post('/expense/:id/edit', requireLogin, (req, res) => {
  const user = req.user as User;
  const expenseId = Number(req.params.id);
  const { t } = res.locals;

  const orig = db.prepare('SELECT trip_id, paid_by, created_by FROM expenses WHERE id = ?').get(expenseId) as
    { trip_id: number; paid_by: number; created_by: number | null } | undefined;
  if (!orig) { res.status(404).send('Not found'); return; }
  if (!canModifyExpense(user, orig, isTripAdmin(user.id, orig.trip_id))) {
    res.status(403).send('Access denied'); return;
  }

  const members = getMembers(orig.trip_id, user.id, Boolean(user.is_admin));
  if (!members) { res.status(403).send('Access denied'); return; }

  // createdBy is only consulted on insert, so the original creator is preserved.
  const result = saveExpense(req.body, orig.trip_id, expenseId, t, user.id);
  if (!result.ok) {
    renderForm(res, { user, tripId: orig.trip_id, members, draft: result.draft!, mode: 'edit', error: result.error });
    return;
  }
  res.redirect(`/trip/${orig.trip_id}`);
});

router.get('/expense/:id/delete', requireLogin, (req, res) => {
  const user = req.user as User;
  const expenseId = Number(req.params.id);

  const expense = db.prepare('SELECT id, trip_id, paid_by, created_by FROM expenses WHERE id = ?').get(expenseId) as {
    id: number; trip_id: number; paid_by: number; created_by: number | null;
  } | undefined;
  if (!expense) { res.status(404).send('Not found'); return; }
  if (!canModifyExpense(user, expense, isTripAdmin(user.id, expense.trip_id))) {
    res.status(403).send('Access denied'); return;
  }

  db.prepare('DELETE FROM expenses WHERE id = ?').run(expenseId);
  res.redirect(`/trip/${expense.trip_id}`);
});

export default router;
