// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../src/App';
import { api, setToken } from '../src/lib/api';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
window.confirm = () => true;
const text = () => document.body.textContent || '';
const until = (cond: () => boolean, what: string) => vi.waitFor(() => { if (!cond()) throw new Error('waiting for: ' + what); }, { timeout: 8000, interval: 50 });
const click = async (el: Element | null | undefined) => { if (!el) throw new Error('element not found'); await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); };
const byText = (sel: string, t: string) => [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').trim().startsWith(t));
const has = (sel: string, t: string) => [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').includes(t));
const setVal = async (el: any, v: string) => { const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }); };
const submit = async (selector = 'form') => act(async () => { document.querySelector(selector)!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
const inputs = () => [...document.querySelectorAll('form input:not([type=checkbox])')] as HTMLInputElement[];

// Needs a running backend (VITE_API_URL) with a database you do not mind adding test users to.
const tag = Date.now();
const ALEX = `alex+${tag}@example.com`, PRIYA = `priya+${tag}@example.com`;

describe('SplitMate UI against the real API', () => {
  it('runs the whole journey', async () => {
    // a second person who already has an account
    const priya = await api.register('Priya Sharma', PRIYA, 'password123');
    setToken(null);
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => { root.render(createElement(App)); });

    // --- sign up ---
    expect(text()).toContain('Sign in');
    await click(byText('button', 'Create account'));
    await setVal(inputs()[0], 'Alex Young'); await setVal(inputs()[1], ALEX); await setVal(inputs()[2], 'short');
    await submit(); await until(() => text().includes('at least 8 characters'), 'password error shown');
    await setVal(inputs()[2], 'password123'); await submit();
    await until(() => text().includes('Good') && text().includes('Alex'), 'dashboard greeting');
    expect(text()).toContain('No groups yet');
    expect(text()).toContain(`Signed in as ${ALEX}`);

    // --- create group (Add expense with no group opens the group form) ---
    await click(byText('button', 'Add expense'));
    expect(text()).toContain('Create a group first');
    await setVal(document.querySelector('input[placeholder^="e.g. Lisbon"]'), 'Lisbon getaway'); await submit();
    await until(() => !!has('.group-link', 'Lisbon getaway'), 'group in sidebar');

    // --- add a member by email ---
    await click(byText('.nav-item', 'Expenses'));
    await click(has('.group-link', 'Lisbon getaway'));
    await click(byText('button', '+ Add member'));
    await setVal(document.querySelector('input[type=email]'), 'ghost@example.com'); await submit();
    await until(() => text().includes('No SplitMate account'), 'unknown email rejected');
    await setVal(document.querySelector('input[type=email]'), PRIYA.toUpperCase()); await submit();
    await until(() => has('.group-link', 'Lisbon getaway')?.textContent?.includes('2') === true, 'two members');

    // --- add an expense: Alex pays 100, split between both ---
    await click(byText('button', 'Add expense'));
    await setVal(document.querySelector('input[placeholder^="e.g. Dinner"]'), 'Dinner'); await setVal(document.querySelector('input[placeholder="0.00"]'), '10.005'); await submit();
    expect(text()).toContain('max 2 decimals');
    await setVal(document.querySelector('input[placeholder="0.00"]'), '100'); await submit();
    await until(() => text().includes('Expense added'), 'expense saved');
    await click(byText('.nav-item', 'Overview'));
    await until(() => text().includes('+₹50') , 'net balance +50');
    expect(document.querySelector('.net-amount')?.textContent).toBe('+₹50.00');
    expect(text()).toContain('₹100.00');

    // --- settle: Priya pays Alex 50 ---
    await click(byText('.nav-item', 'Settlements'));
    await click(document.querySelector('.settle-panel .transfer-action button'));
    await until(() => text().includes('Payment of') && !text().includes('No payments recorded yet.'), 'payment recorded');
    await click(byText('.nav-item', 'Overview'));
    await until(() => document.querySelector('.net-amount')?.textContent === '₹0.00', 'net back to zero');
    // --- undo it ---
    await click(byText('.nav-item', 'Settlements'));
    await click(document.querySelector('button[aria-label="Remove this payment"]'));
    await until(() => text().includes('No payments recorded yet.'), 'payment removed');
    await click(byText('.nav-item', 'Overview'));
    await until(() => document.querySelector('.net-amount')?.textContent === '+₹50.00', 'balance restored');

    // --- sign out, wrong password, sign in as Priya ---
    await click(document.querySelector('.profile'));
    await until(() => text().includes('Sign in'), 'back to sign-in');
    await setVal(inputs()[0], PRIYA); await setVal(inputs()[1], 'wrongwrong'); await submit();
    await until(() => text().includes('Invalid email or password'), 'login error');
    await setVal(inputs()[1], 'password123'); await submit();
    await until(() => text().includes('Priya'), 'Priya dashboard');
    await until(() => document.querySelector('.net-amount')?.textContent === '−₹50.00', 'Priya owes 50');
    expect(text()).toContain('to Alex');

    // --- Priya (a member) deletes the expense ---
    await click(byText('.nav-item', 'Expenses'));
    await click(document.querySelector('button[aria-label="Delete Dinner"]'));
    await until(() => text().includes('Expense deleted'), 'expense deleted');
    await click(byText('.nav-item', 'Overview'));
    await until(() => document.querySelector('.net-amount')?.textContent === '₹0.00', 'all square');
    void priya;
  }, 60000);
});
