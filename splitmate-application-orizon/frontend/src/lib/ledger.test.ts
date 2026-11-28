import { describe, expect, it } from 'vitest';
import { balances, optimize, previewShares, type Expense, type Group } from './ledger';
import { splitEqual, toCents } from './money';
import { centsOf } from './api';

const member = (id: number, name: string) => ({ id, name, email: `${name.toLowerCase()}@example.com` });
const group: Group = { id: 1, name: 'Trip', kind: 'Travel', glyph: '✈', members: [member(1, 'Alex'), member(2, 'Marcus'), member(3, 'Priya')] };
const expense = (id: number, payer: number, cents: number, ids: number[]): Expense => ({ id, groupId: 1, title: 't', category: 'Other', cents, payer, at: '', shares: Object.fromEntries(previewShares(cents, ids)) });

describe('money', () => {
  it('parses only valid amounts with at most 2 decimals', () => {
    expect(toCents('120.5')).toBe(12050);
    for (const bad of ['10.005', '0', '-5', '1e3', '', '100000000']) expect(toCents(bad)).toBeNull();
    expect(toCents('99999999.99')).toBe(9999999999);
  });
  it('splits cents without losing any', () => { expect(splitEqual(10000, 3)).toEqual([3334, 3333, 3333]); });
  it('reads server decimal strings exactly', () => { expect(centsOf('33.34')).toBe(3334); expect(centsOf('1170.8')).toBe(117080); expect(centsOf('7')).toBe(700); });
});

describe('ledger (mirrors the Java BalanceCalculator / SettlementOptimizer)', () => {
  it('keeps the group balanced to zero and settles in at most members-1 payments', () => {
    const list = [expense(1, 1, 10000, [1, 2, 3]), expense(2, 2, 6000, [1, 2])];
    const bal = balances(group, list, []);
    expect(Object.values(bal).reduce((a, b) => a + b, 0)).toBe(0);
    const plan = optimize(bal);
    expect(plan.length).toBeLessThanOrEqual(2);
    const paid = plan.map((t, i) => ({ id: i, groupId: 1, from: t.from, to: t.to, cents: t.cents, at: '' }));
    expect(Object.values(balances(group, list, paid)).every((v) => v === 0)).toBe(true);
  });
  it('only charges the people the server put in the split', () => {
    expect(balances(group, [expense(1, 2, 3000, [1, 2])], [])).toEqual({ 1: -1500, 2: 1500, 3: 0 });
  });
  it('recording a payment moves money from payer to receiver', () => {
    const bal = balances(group, [expense(1, 1, 3000, [1, 2, 3])], [{ id: 1, groupId: 1, from: 2, to: 1, cents: 1000, at: '' }]);
    expect(bal).toEqual({ 1: 1000, 2: 0, 3: -1000 });
  });
});
