import { glyphFor } from './data';
import type { Expense, Group, Person, Settlement } from './ledger';

export type User = Person;
const BASE: string = import.meta.env.VITE_API_URL ?? '';
const TOKEN_KEY = 'splitmate.token';
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
export const setToken = (token: string | null) => { try { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked: stay signed in for this tab only */ } };

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError(0, 'Cannot reach the SplitMate server. Check that the backend is running.'); }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (data && data.error) || `Request failed (${res.status})`);
  return data as T;
}

// ---- wire types (money is a decimal string such as "120.50") ----
type WireGroup = { id: number; name: string; kind: string; members: Person[] };
type WireExpense = { id: number; groupId: number; title: string; category: string; amount: string; payerId: number; createdAt: string; shares: Record<string, string> };
type WireSettlement = { id: number; groupId: number; fromId: number; toId: number; amount: string; createdAt: string };
type WireOverview = { groups: WireGroup[]; expenses: WireExpense[]; settlements: WireSettlement[] };
type AuthResponse = { token: string; user: User };
export type Invitation = { groupId: number; groupName: string; token: string; expiresAt: string };
export type InvitationPreview = { groupId: number; groupName: string; expiresAt: string };

export const centsOf = (amount: string) => { const [whole, frac = ''] = amount.split('.'); return Number(whole) * 100 + Number(frac.padEnd(2, '0').slice(0, 2)); };
export const asState = (o: WireOverview) => ({
  groups: o.groups.map((g): Group => ({ ...g, glyph: glyphFor(g.kind) })),
  expenses: o.expenses.map((e): Expense => ({ id: e.id, groupId: e.groupId, title: e.title, category: e.category, cents: centsOf(e.amount), payer: e.payerId, at: e.createdAt, shares: Object.fromEntries(Object.entries(e.shares).map(([u, s]) => [Number(u), centsOf(s)])) })),
  settlements: o.settlements.map((s): Settlement => ({ id: s.id, groupId: s.groupId, from: s.fromId, to: s.toId, cents: centsOf(s.amount), at: s.createdAt })),
});
export type AppState = ReturnType<typeof asState>;
const money = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;

export const api = {
  register: (name: string, email: string, password: string) => request<AuthResponse>('POST', '/api/auth/register', { name, email, password }),
  login: (email: string, password: string) => request<AuthResponse>('POST', '/api/auth/login', { email, password }),
  logout: () => request<void>('POST', '/api/auth/logout'),
  me: () => request<User>('GET', '/api/me'),
  updateProfile: (profile: { name: string; email: string; phone: string }) => request<User>('PATCH', '/api/me', profile),
  changePassword: (currentPassword: string, newPassword: string) => request<void>('POST', '/api/me/password', { currentPassword, newPassword }),
  overview: async () => asState(await request<WireOverview>('GET', '/api/overview')),
  createGroup: (name: string, kind: string) => request<WireGroup>('POST', '/api/groups', { name, kind }),
  addMember: (groupId: number, email: string) => request<WireGroup>('POST', `/api/groups/${groupId}/members`, { email }),
  addExpense: (groupId: number, e: { title: string; category: string; cents: number; payer: number; participants: number[] }) =>
    request<WireExpense>('POST', `/api/groups/${groupId}/expenses`, { title: e.title, category: e.category, amount: money(e.cents), payerId: e.payer, participantIds: e.participants }),
  deleteExpense: (id: number) => request<void>('DELETE', `/api/expenses/${id}`),
  addSettlement: (groupId: number, t: { from: number; to: number; cents: number }) => request<WireSettlement>('POST', `/api/groups/${groupId}/settlements`, { fromId: t.from, toId: t.to, amount: money(t.cents) }),
  deleteSettlement: (id: number) => request<void>('DELETE', `/api/settlements/${id}`),
  createInvitation: (groupId: number) => request<Invitation>('POST', `/api/groups/${groupId}/invitations`),
  previewInvitation: (token: string) => request<InvitationPreview>('GET', `/api/invitations/${encodeURIComponent(token)}`),
  acceptInvitation: (token: string) => request<WireGroup>('POST', `/api/invitations/${encodeURIComponent(token)}/accept`),
};
