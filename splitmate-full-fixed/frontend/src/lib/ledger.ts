import { splitEqual } from './money';

export type Person = { id: number; name: string; email: string; phone?: string | null };
export type Group = { id: number; name: string; kind: string; glyph: string; members: Person[] };
/** `shares` is what the server stored for each participant, in paise. */
export type Expense = { id: number; groupId: number; title: string; category: string; cents: number; payer: number; at: string; shares: Record<number, number> };
export type Settlement = { id: number; groupId: number; from: number; to: number; cents: number; at: string };
export type Transfer = { from: number; to: number; cents: number };

/** Paid minus share, per member, with recorded payments applied. Same rules as BalanceCalculator.java. */
export function balances(group: Group, expenses: Expense[], settlements: Settlement[]): Record<number, number> {
  const result: Record<number, number> = Object.fromEntries(group.members.map((m) => [m.id, 0]));
  for (const e of expenses) {
    if (e.groupId !== group.id) continue;
    result[e.payer] = (result[e.payer] ?? 0) + e.cents;
    for (const [user, share] of Object.entries(e.shares)) result[Number(user)] = (result[Number(user)] ?? 0) - share;
  }
  for (const s of settlements) {
    if (s.groupId !== group.id) continue;
    result[s.from] = (result[s.from] ?? 0) + s.cents;
    result[s.to] = (result[s.to] ?? 0) - s.cents;
  }
  return result;
}

/** Greedy creditor/debtor matching, same order as SettlementOptimizer.java (ids sorted as text, like its TreeMap<String>). */
export function optimize(bal: Record<number, number>): Transfer[] {
  const ids = Object.keys(bal).sort();
  const debtors = ids.filter((n) => bal[Number(n)] < 0).map((n) => ({ id: Number(n), v: -bal[Number(n)] }));
  const creditors = ids.filter((n) => bal[Number(n)] > 0).map((n) => ({ id: Number(n), v: bal[Number(n)] }));
  const plan: Transfer[] = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const cents = Math.min(debtors[i].v, creditors[j].v);
    if (cents > 0) plan.push({ from: debtors[i].id, to: creditors[j].id, cents });
    debtors[i].v -= cents; creditors[j].v -= cents;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return plan;
}

/** Equal split used only for previews; the server's stored shares are the source of truth. */
export const previewShares = (cents: number, ids: number[]) => { const sorted = [...ids].sort((a, b) => a - b); return splitEqual(cents, sorted.length).map((share, i) => [sorted[i], share] as const); };
