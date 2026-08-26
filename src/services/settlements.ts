import { db } from '../db';

export interface Balance {
  userId: number;
  name: string;
  paid: number;
  owes: number;
  net: number;
}

export interface Settlement {
  fromId: number;
  fromName: string;
  toId: number;
  toName: string;
  amount: number;
}

export interface SettlementConfirmation {
  fromId: number;
  toId: number;
  amountCents: number;
  debtorConfirmed: boolean;
  creditorConfirmed: boolean;
}

export function getSettlementConfirmations(tripId: number): SettlementConfirmation[] {
  const rows = db.prepare(`
    SELECT from_user_id, to_user_id, amount_cents,
      debtor_confirmed_at, creditor_confirmed_at
    FROM settlement_confirmations
    WHERE trip_id = ?
  `).all(tripId) as {
    from_user_id: number;
    to_user_id: number;
    amount_cents: number;
    debtor_confirmed_at: string | null;
    creditor_confirmed_at: string | null;
  }[];

  return rows.map(row => ({
    fromId: row.from_user_id,
    toId: row.to_user_id,
    amountCents: row.amount_cents,
    debtorConfirmed: Boolean(row.debtor_confirmed_at),
    creditorConfirmed: Boolean(row.creditor_confirmed_at),
  }));
}

export function getBalances(tripId: number): Balance[] {
  // Get all members of the trip
  const members = db.prepare(`
    SELECT u.id, u.name
    FROM trip_members tm
    JOIN users u ON u.id = tm.user_id
    WHERE tm.trip_id = ?
  `).all(tripId) as { id: number; name: string }[];

  const balances: Balance[] = members.map(m => ({
    userId: m.id,
    name: m.name,
    paid: 0,
    owes: 0,
    net: 0,
  }));

  const byId = new Map<number, Balance>(balances.map(b => [b.userId, b]));

  // Sum up what each person paid
  const paid = db.prepare(`
    SELECT paid_by, SUM(amount) as total
    FROM expenses
    WHERE trip_id = ?
    GROUP BY paid_by
  `).all(tripId) as { paid_by: number; total: number }[];

  for (const row of paid) {
    const b = byId.get(row.paid_by);
    if (b) b.paid += row.total;
  }

  // Sum up each person's split shares
  const splits = db.prepare(`
    SELECT es.user_id, SUM(es.share_amount) as total
    FROM expense_splits es
    JOIN expenses e ON e.id = es.expense_id
    WHERE e.trip_id = ?
    GROUP BY es.user_id
  `).all(tripId) as { user_id: number; total: number }[];

  for (const row of splits) {
    const b = byId.get(row.user_id);
    if (b) b.owes += row.total;
  }

  for (const b of balances) {
    b.net = Math.round((b.paid - b.owes) * 100) / 100;
    b.paid = Math.round(b.paid * 100) / 100;
    b.owes = Math.round(b.owes * 100) / 100;
  }

  return balances;
}

export function calculateSettlements(tripId: number): Settlement[] {
  const balances = getBalances(tripId);

  const creditors: { id: number; name: string; amount: number }[] = [];
  const debtors:   { id: number; name: string; amount: number }[] = [];

  for (const b of balances) {
    if (b.net > 0.01) {
      creditors.push({ id: b.userId, name: b.name, amount: b.net });
    } else if (b.net < -0.01) {
      debtors.push({ id: b.userId, name: b.name, amount: -b.net });
    }
  }

  // Sort descending
  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const settlements: Settlement[] = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const transfer = Math.min(creditors[ci].amount, debtors[di].amount);
    if (transfer > 0.01) {
      settlements.push({
        fromId:   debtors[di].id,
        fromName: debtors[di].name,
        toId:     creditors[ci].id,
        toName:   creditors[ci].name,
        amount:   Math.round(transfer * 100) / 100,
      });
    }
    creditors[ci].amount -= transfer;
    debtors[di].amount   -= transfer;
    if (creditors[ci].amount < 0.01) ci++;
    if (debtors[di].amount < 0.01)   di++;
  }

  return settlements;
}
