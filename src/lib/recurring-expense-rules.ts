export type PendingRecurringDebit = { id: string; accountId: string; dueDate: string; amountCents: number };
export type AccountBalance = { accountId: string; balanceCents: number };
export type PendingDebitRetryResult = { processedIds: string[]; remaining: PendingRecurringDebit[]; balances: AccountBalance[] };

function daysInMonth(year: number, month: number): number {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}
function parseMonth(value: string): [number, number] {
  const m = /^(\d{4})-(\d{2})$/.exec(value);
  if (!m) throw new RangeError("Month must use YYYY-MM");
  const y = Number(m[1]), n = Number(m[2]);
  if (y < 1 || y > 9999 || n < 1 || n > 12) throw new RangeError("Invalid month");
  return [y, n];
}
function validDate(value: string): boolean {
  if (typeof value !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const y = Number(m[1]), n = Number(m[2]), d = Number(m[3]);
  return y >= 1 && n >= 1 && n <= 12 && d >= 1 && d <= daysInMonth(y, n);
}

/** Clamps a nonexistent monthly day to the last day of that month. */
export function monthlyOccurrenceDate(month: string, dayOfMonth: number): string {
  const [year, n] = parseMonth(month);
  if (!Number.isSafeInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) throw new RangeError("Invalid day of month");
  return `${month}-${String(Math.min(dayOfMonth, daysInMonth(year, n))).padStart(2, "0")}`;
}

/** Returns monthly dates for an inclusive YYYY-MM range. */
export function listMonthlyOccurrenceDates(startMonth: string, endMonth: string, dayOfMonth: number): string[] {
  const [sy, sm] = parseMonth(startMonth), [ey, em] = parseMonth(endMonth);
  if (sy * 12 + sm > ey * 12 + em) throw new RangeError("Start month is after end month");
  const dates: string[] = [];
  for (let y = sy, n = sm; y * 12 + n <= ey * 12 + em; n++) {
    if (n === 13) { n = 1; y++; }
    const month = `${String(y).padStart(4, "0")}-${String(n).padStart(2, "0")}`;
    dates.push(monthlyOccurrenceDate(month, dayOfMonth));
  }
  return dates;
}

/** Retries due items oldest-first using balances after incoming money; never writes data or makes a balance negative. */
export function retryPendingRecurringDebits(
  pending: readonly PendingRecurringDebit[], accounts: readonly AccountBalance[], asOfDate: string,
): PendingDebitRetryResult {
  if (!Array.isArray(pending) || !Array.isArray(accounts) || !validDate(asOfDate)) throw new RangeError("Invalid retry input");
  const balances = accounts.map(a => ({ ...a })), byId = new Map<string, AccountBalance>();
  for (const a of balances) {
    if (!a || typeof a.accountId !== "string" || !a.accountId.trim() || byId.has(a.accountId) || !Number.isSafeInteger(a.balanceCents) || a.balanceCents < 0) throw new RangeError("Invalid account balance");
    byId.set(a.accountId, a);
  }
  const ids = new Set<string>();
  const ordered = pending.map((d, i) => {
    if (!d || typeof d.id !== "string" || !d.id.trim() || ids.has(d.id) || typeof d.accountId !== "string" || !d.accountId.trim() || !validDate(d.dueDate) || !Number.isSafeInteger(d.amountCents) || d.amountCents <= 0) throw new RangeError("Invalid pending debit");
    ids.add(d.id);
    return { d, i };
  }).sort((a, b) => a.d.dueDate.localeCompare(b.d.dueDate) || a.i - b.i);
  const processedIds: string[] = [], remaining: PendingRecurringDebit[] = [];
  for (const { d } of ordered) {
    const account = byId.get(d.accountId);
    if (d.dueDate > asOfDate || !account || account.balanceCents < d.amountCents) { remaining.push({ ...d }); continue; }
    account.balanceCents -= d.amountCents;
    processedIds.push(d.id);
  }
  return { processedIds, remaining, balances };
}
