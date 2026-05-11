// Date math + per-night share computation for accommodation expenses.
// Nights are the half-open interval [from_date, to_date) — checkout exclusive,
// matching standard hotel convention.

export function addDay(s: string): string {
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
}

export function listNights(fromDate: string, toDate: string): string[] {
  const out: string[] = [];
  let cur = fromDate;
  while (cur < toDate) {
    out.push(cur);
    cur = addDay(cur);
  }
  return out;
}

export interface NightShare {
  user_id: number;
  share_amount: number;
}

// Compute per-user totals from `amount` and a per-night attendee map.
// All math in cents; remainder cents are distributed deterministically to the
// first slots, matching the convention used for standard expenses elsewhere.
export function computeNightShares(
  amount: number,
  nights: string[],
  attendeesByNight: Map<string, number[]>,
): NightShare[] {
  if (nights.length === 0) return [];

  const amountCents = Math.round(amount * 100);
  const nightCents = Math.floor(amountCents / nights.length);
  const nightRemainder = amountCents - nightCents * nights.length;

  const totals = new Map<number, number>();
  nights.forEach((night, idx) => {
    const attendees = attendeesByNight.get(night) ?? [];
    if (attendees.length === 0) return;
    const cents = nightCents + (idx < nightRemainder ? 1 : 0);
    const each = Math.floor(cents / attendees.length);
    const rem  = cents - each * attendees.length;
    attendees.forEach((uid, i) => {
      const add = each + (i < rem ? 1 : 0);
      totals.set(uid, (totals.get(uid) ?? 0) + add);
    });
  });

  return [...totals.entries()].map(([user_id, cents]) => ({
    user_id,
    share_amount: cents / 100,
  }));
}
