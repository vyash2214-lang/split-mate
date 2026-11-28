import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, CarFront, Check, ChevronDown, CircleHelp, Copy, CreditCard, Ellipsis, Film, House, KeyRound, LayoutDashboard, Link, LogOut, Menu, Plus, Receipt, Search, Settings, ShoppingBag, SlidersHorizontal, Sparkles, Trash2, Utensils, Wallet, X } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import Auth from './Auth';
import { ApiError, api, getToken, setToken, type AppState, type User } from './lib/api';
import { categories, colorFor, initialsOf, kinds, type Directory } from './lib/data';
import { balances, optimize, type Expense, type Settlement } from './lib/ledger';
import { fmt, toCents } from './lib/money';

type Page = 'Overview' | 'Expenses' | 'Settlements' | 'Activity' | 'Settings';
type Pick = number | 'all';
const EMPTY: AppState = { groups: [], expenses: [], settlements: [] };
const pageFromHash = (hash: string): Page => ({ '#expenses': 'Expenses', '#settlements': 'Settlements', '#activity': 'Activity', '#settings': 'Settings' } as Record<string, Page>)[hash] ?? 'Overview';
const Dir = createContext<Directory>(new Map());
const iconFor = (category: string) => ({ 'Food & drink': ['food', Utensils], Transport: ['car', CarFront], Stay: ['home', House], Groceries: ['shop', ShoppingBag], Activities: ['activity', Film] } as const)[category as 'Stay'] ?? (['', Receipt] as const);

function when(iso: string) {
  const d = new Date(iso), now = new Date(), days = Math.round((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 864e5);
  if (days === 0) return `Today, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  return days === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function Big({ cents }: { cents: number }) { const s = fmt(Math.abs(cents)), i = s.lastIndexOf('.'); return <>{s.slice(0, i)}<span>{s.slice(i)}</span></>; }
function Avatar({ id, size = 'normal' }: { id: number; size?: string }) {
  const person = useContext(Dir).get(id);
  return <span className={`avatar ${size}`} style={{ background: colorFor(id) }}>{initialsOf(person?.name ?? '?')}</span>;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(() => !!getToken());
  useEffect(() => {
    if (!getToken()) return;
    api.me().then(setUser).catch((e) => { if (e instanceof ApiError && e.status === 401) setToken(null); }).finally(() => setBooting(false));
  }, []);
  if (booting) return <div className="modal-backdrop"><div className="empty-state">Loading…</div></div>;
  if (!user) return <Auth onAuth={setUser} />;
  return <Dashboard user={user} onUserChange={setUser} onSignOut={() => { api.logout().catch(() => undefined); setToken(null); setUser(null); }} />;
}

function Dashboard({ user, onUserChange, onSignOut }: { user: User; onUserChange: (user: User) => void; onSignOut: () => void }) {
  const [data, setData] = useState<AppState | null>(null);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState<Page>(() => pageFromHash(window.location.hash));
  const [group, setGroup] = useState<Pick>('all');
  const [modal, setModal] = useState<'expense' | 'group' | 'member' | 'invite' | 'accept-invite' | null>(null);
  const [memberGroup, setMemberGroup] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [expenseForm, setExpenseForm] = useState({ title: '', amount: '', category: categories[0], groupId: 0, payer: user.id, participants: [] as number[] });
  const [groupForm, setGroupForm] = useState({ name: '', kind: kinds[0] });
  const [email, setEmail] = useState('');
  const [profileForm, setProfileForm] = useState({ name: user.name, email: user.email, phone: user.phone ?? '' });
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '' });
  const [inviteLink, setInviteLink] = useState('');
  const [invitePreview, setInvitePreview] = useState<{ groupId: number; groupName: string; expiresAt: string } | null>(null);
  const [pendingInvite, setPendingInvite] = useState('');
  const { groups, expenses, settlements } = data ?? EMPTY;

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2800); };
  const failed = (e: unknown) => { if (e instanceof ApiError && e.status === 401) { onSignOut(); return; } notify(e instanceof Error ? e.message : 'Something went wrong'); };
  const load = async () => { try { setData(await api.overview()); setLoadError(''); } catch (e) { if (e instanceof ApiError && e.status === 401) onSignOut(); else setLoadError(e instanceof Error ? e.message : 'Could not load your data'); } };
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const onHashChange = () => setPage(pageFromHash(window.location.hash)); window.addEventListener('hashchange', onHashChange); return () => window.removeEventListener('hashchange', onHashChange); }, []);
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('invite');
    if (!token) return;
    setPendingInvite(token);
    setModal('accept-invite');
    api.previewInvitation(token).then(setInvitePreview).catch((e) => failed(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** Runs an API call, reloads the data from the server, and reports the result. */
  async function act(call: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    try { await call(); await load(); notify(success); return true; } catch (e) { failed(e); return false; } finally { setBusy(false); }
  }

  const directory = useMemo<Directory>(() => new Map([[user.id, user], ...groups.flatMap((g) => g.members.map((m) => [m.id, m] as const))]), [groups, user]);
  const nameOf = (id: number) => directory.get(id)?.name ?? 'Someone';
  const first = (id: number) => (id === user.id ? 'You' : nameOf(id).split(' ')[0]);

  const rows = useMemo(() => groups.map((g) => {
    const bal = balances(g, expenses, settlements);
    return { g, bal, plan: optimize(bal), spent: expenses.filter((e) => e.groupId === g.id).reduce((s, e) => s + e.cents, 0) };
  }), [groups, expenses, settlements]);
  const plans = rows.flatMap((d) => d.plan.map((t) => ({ ...t, groupId: d.g.id, group: d.g.name })));
  const mine = rows.map((d) => d.bal[user.id] ?? 0);
  const owed = mine.filter((v) => v > 0).reduce((s, v) => s + v, 0);
  const owe = -mine.filter((v) => v < 0).reduce((s, v) => s + v, 0);
  const owedBy = [...new Set(plans.filter((t) => t.to === user.id).map((t) => t.from))];
  const oweTo = [...new Set(plans.filter((t) => t.from === user.id).map((t) => t.to))];
  const totalSpent = expenses.reduce((s, e) => s + e.cents, 0);
  const net = owed - owe;
  const groupName = (id: number) => groups.find((g) => g.id === id)?.name ?? 'Group';

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const day = new Date(); day.setDate(day.getDate() - (6 - i));
    const cents = expenses.filter((e) => new Date(e.at).toDateString() === day.toDateString()).reduce((s, e) => s + e.cents, 0);
    return { day: day.toLocaleDateString('en-US', { weekday: 'short' }), value: cents / 100, cents };
  }), [expenses]);
  const weekTotal = week.reduce((s, d) => s + d.cents, 0);

  const filtered = useMemo(() => expenses.filter((e) => (group === 'all' || e.groupId === group) && `${e.title} ${nameOf(e.payer)} ${e.category}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.at.localeCompare(a.at)), [expenses, group, query, directory]); // eslint-disable-line react-hooks/exhaustive-deps
  const feed = useMemo(() => [
    ...expenses.map((e) => ({ id: `e${e.id}`, at: e.at, icon: iconFor(e.category), text: <><b>{first(e.payer)}</b> paid for {e.title}</>, sub: `${groupName(e.groupId)} · ${fmt(e.cents)}` })),
    ...settlements.map((s) => ({ id: `s${s.id}`, at: s.at, icon: ['', ArrowLeftRight] as const, text: <><b>{first(s.from)}</b> paid {first(s.to).toLowerCase()}</>, sub: `${groupName(s.groupId)} · ${fmt(s.cents)} settlement` })),
  ].sort((a, b) => b.at.localeCompare(a.at)), [expenses, settlements, directory, groups]); // eslint-disable-line react-hooks/exhaustive-deps

  const membersOf = (groupId: number) => groups.find((g) => g.id === groupId)?.members ?? [];
  const openExpense = () => {
    if (groups.length === 0) { notify('Create a group first, then add expenses to it.'); setModal('group'); return; }
    const g = groups.find((x) => x.id === group) ?? groups[0];
    setExpenseForm({ title: '', amount: '', category: categories[0], groupId: g.id, payer: user.id, participants: g.members.map((m) => m.id) });
    setModal('expense');
  };
  const changeGroup = (groupId: number) => { const m = membersOf(groupId).map((x) => x.id); setExpenseForm({ ...expenseForm, groupId, participants: m, payer: m.includes(expenseForm.payer) ? expenseForm.payer : m[0] }); };
  const toggleParticipant = (id: number) => setExpenseForm({ ...expenseForm, participants: expenseForm.participants.includes(id) ? expenseForm.participants.filter((n) => n !== id) : [...expenseForm.participants, id] });
  const openMember = (groupId: number) => { setMemberGroup(groupId); setEmail(''); setModal('member'); };
  const openSettings = () => { setProfileForm({ name: user.name, email: user.email, phone: user.phone ?? '' }); setPage('Settings'); setMenu(false); };
  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!profileForm.name.trim() || !profileForm.email.trim()) return notify('Name and email are required.');
    await act(async () => {
      const updated = await api.updateProfile({ name: profileForm.name.trim(), email: profileForm.email.trim(), phone: profileForm.phone.trim() });
      onUserChange(updated);
      setProfileForm({ name: updated.name, email: updated.email, phone: updated.phone ?? '' });
    }, 'Profile updated.');
  }
  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    if (passwordForm.next.length < 8) return notify('New password must be at least 8 characters.');
    if (await act(() => api.changePassword(passwordForm.current, passwordForm.next), 'Password changed.')) setPasswordForm({ current: '', next: '' });
  }
  async function openInvite(groupId: number) {
    setInviteLink(''); setModal('invite'); setBusy(true);
    try { const invitation = await api.createInvitation(groupId); setInviteLink(`${window.location.origin}/?invite=${encodeURIComponent(invitation.token)}`); }
    catch (e) { failed(e); setModal(null); }
    finally { setBusy(false); }
  }
  async function acceptInvite() {
    if (!pendingInvite) return;
    if (await act(() => api.acceptInvitation(pendingInvite), 'You joined the group.')) {
      window.history.replaceState({}, '', window.location.pathname);
      setPendingInvite(''); setInvitePreview(null); setModal(null);
    }
  }
  async function copyInvite() {
    if (!inviteLink) return;
    try { await navigator.clipboard.writeText(inviteLink); notify('Invitation link copied.'); }
    catch { notify('Copy failed. Select the link and copy it manually.'); }
  }

  async function addExpense(event: React.FormEvent) {
    event.preventDefault();
    const f = expenseForm, cents = toCents(f.amount);
    if (!f.title.trim()) return notify('Enter an expense name.');
    if (cents === null) return notify('Enter an amount like 120 or 120.50 (max 2 decimals).');
    if (f.participants.length === 0) return notify('Choose at least one person to split with.');
    if (await act(() => api.addExpense(f.groupId, { title: f.title.trim(), category: f.category, cents, payer: f.payer, participants: f.participants }), 'Expense added and balances updated.')) setModal(null);
  }
  async function addGroup(event: React.FormEvent) {
    event.preventDefault();
    if (!groupForm.name.trim()) return notify('Enter a group name.');
    try { setBusy(true); const created = await api.createGroup(groupForm.name.trim(), groupForm.kind); await load(); setGroup(created.id); setModal(null); setGroupForm({ name: '', kind: kinds[0] }); notify('Group created. Add people by their email.'); } catch (e) { failed(e); } finally { setBusy(false); }
  }
  async function addMember(event: React.FormEvent) {
    event.preventDefault();
    if (memberGroup !== null && await act(() => api.addMember(memberGroup, email.trim()), 'Member added.')) setModal(null);
  }
  const removeExpense = async (e: Expense) => { if (window.confirm(`Delete "${e.title}"? Balances will be recalculated.`)) await act(() => api.deleteExpense(e.id), 'Expense deleted.'); };
  const record = (t: { from: number; to: number; cents: number; groupId: number }) => act(() => api.addSettlement(t.groupId, t), `Payment of ${fmt(t.cents)} recorded.`);
  const undo = (s: Settlement) => act(() => api.deleteSettlement(s.id), 'Payment removed; balances restored.');
  function exportCsv() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const out = [['Date', 'Group', 'Title', 'Category', 'Paid by', 'Amount (INR)', 'Split between'], ...expenses.map((e) => [e.at.slice(0, 10), groupName(e.groupId), e.title, e.category, nameOf(e.payer), (e.cents / 100).toFixed(2), Object.keys(e.shares).map((id) => nameOf(Number(id))).join('; ')])];
    const url = URL.createObjectURL(new Blob([out.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'splitmate-expenses.csv'; a.click(); URL.revokeObjectURL(url);
    notify('Expenses exported as CSV.');
  }
  const go = (p: Page) => { setPage(p); setMenu(false); const url = new URL(window.location.href); url.hash = p === 'Overview' ? '' : p.toLowerCase(); window.history.replaceState({}, '', url); };
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const nav = [{ label: 'Overview', icon: LayoutDashboard }, { label: 'Expenses', icon: Receipt }, { label: 'Settlements', icon: ArrowLeftRight }, { label: 'Activity', icon: Activity }, { label: 'Settings', icon: Settings }] as const;

  const expenseList = (list: Expense[], withDelete: boolean) => <div className="expense-list">
    {list.map((e) => { const [cls, Icon] = iconFor(e.category); return <div className="expense-row" key={e.id}>
      <span className={`expense-icon ${cls}`}><Icon size={17} /></span>
      <span className="expense-main"><b>{e.title}</b><small>{groupName(e.groupId)}<i> · </i>{when(e.at)}</small></span>
      <span className="expense-payer"><Avatar id={e.payer} size="mini" /><span>{first(e.payer)}</span></span>
      <span className="expense-amount">{fmt(e.cents)}</span>
      {withDelete ? <button className="row-more" aria-label={`Delete ${e.title}`} onClick={() => removeExpense(e)}><Trash2 size={16} /></button> : <button className="row-more" aria-label="Open expenses" onClick={() => go('Expenses')}><Ellipsis size={17} /></button>}
    </div>; })}
    {list.length === 0 && <div className="empty-state">{groups.length === 0 ? 'No groups yet. Create one to start splitting.' : 'No expenses match this view.'}</div>}
  </div>;

  const transferList = (list: typeof plans, showGroup: boolean) => <div className="transfer-list">
    {list.map((t) => <div className="transfer-row" key={`${t.groupId}-${t.from}-${t.to}`}>
      <div className="transfer-avatars"><Avatar id={t.from} /><span className="transfer-arrow">→</span><Avatar id={t.to} /></div>
      <div className="transfer-copy"><b>{first(t.from)} <span>pays</span> {first(t.to).toLowerCase()}</b>{showGroup && <small>{t.group}</small>}</div>
      <div className="transfer-action"><strong>{fmt(t.cents)}</strong><button disabled={busy} onClick={() => record(t)} title="Record this payment" aria-label="Record this payment"><Check size={14} /></button></div>
    </div>)}
    {list.length === 0 && <div className="empty-state">All settled up. Lovely.</div>}
  </div>;

  const tabRow = <div className="tabs">{[{ key: 'all' as Pick, label: 'All expenses' }, ...groups.map((g) => ({ key: g.id as Pick, label: g.name }))].map((t) => <button key={String(t.key)} className={group === t.key ? 'tab active-tab' : 'tab'} onClick={() => setGroup(t.key)}>{t.label}</button>)}</div>;
  const selectedGroup = group === 'all' ? null : groups.find((g) => g.id === group) ?? null;
  const createGroupPrompt = () => { setModal('group'); };

  if (!data && !loadError) return <div className="modal-backdrop"><div className="empty-state">Loading your groups…</div></div>;
  if (!data) return <div className="modal-backdrop"><div className="modal"><div className="empty-state" role="alert">{loadError}</div><div className="modal-foot"><button className="btn btn-quiet" onClick={onSignOut}>Sign out</button><button className="btn btn-primary" onClick={() => { setLoadError(''); void load(); }}>Try again</button></div></div></div>;

  return <Dir.Provider value={directory}><div className="app">
    <aside className={`sidebar ${menu ? 'open' : ''}`}>
      <div className="brand"><span className="brand-mark"><ArrowLeftRight size={20} /></span><span>splitmate<span className="brand-dot">.</span></span></div>
      <button className="workspace"><span className="workspace-icon">✳</span><span><b>Weekend crew</b><small>Personal workspace</small></span><ChevronDown size={15} /></button>
      <div className="side-label">WORKSPACE</div>
      <nav>{nav.map((n) => <button key={n.label} className={`nav-item ${page === n.label ? 'active' : ''}`} onClick={() => go(n.label)}><n.icon size={18} />{n.label}{n.label === 'Settlements' && plans.length > 0 && <span className="nav-count">{plans.length}</span>}</button>)}</nav>
      <div className="group-head"><span className="side-label">YOUR GROUPS</span><button aria-label="Add group" onClick={createGroupPrompt}><Plus size={15} /></button></div>
      {groups.map((g) => <button key={g.id} className={`group-link ${group === g.id ? 'selected' : ''}`} onClick={() => { setGroup(g.id); go('Expenses'); }}><span className={`group-emoji ${g.kind === 'Home' ? 'house' : ''}`}>{g.glyph}</span>{g.name}<span className="group-badge">{g.members.length}</span></button>)}
      <button className="new-group" onClick={createGroupPrompt}><Plus size={15} /> New group</button>
      <div className="sidebar-bottom">
        <div className="help-card"><span className="help-icon"><CircleHelp size={17} /></span><span><b>Add friends</b><small>Use the email they signed up with</small></span></div>
        <button className="profile" onClick={openSettings}><Avatar id={user.id} /><span><b>{user.name}</b><small>Account settings</small></span><Ellipsis size={18} /></button>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        <button className="mobile-menu" aria-label="Menu" onClick={() => setMenu(!menu)}><Menu /></button>
        <div className="breadcrumb">Workspace <span>/</span> <b>{page}</b></div>
        <div className="top-actions">
          <button className="icon-btn" aria-label="Search expenses" onClick={() => go('Expenses')}><Search size={18} /></button>
          <button className="icon-btn notification" aria-label="Activity" onClick={() => go('Activity')}><Bell size={18} /><i /></button>
          <span className="top-divider" /><Avatar id={user.id} size="small" /><span className="top-name">{user.name}</span><ChevronDown size={14} />
        </div>
      </header>
      <div className="content">
        <div className="welcome-row">
          <div>
            <div className="eyebrow"><span className="live-dot" /> {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()} <span className="eyebrow-sep">·</span> YOUR FINANCES</div>
            <h1>{page === 'Overview' ? `${greeting}, ${user.name.split(' ')[0]}` : page}</h1>
            <p className="subhead">{page === 'Overview' ? 'Here’s what’s happening with your shared expenses.' : 'Everything here is calculated from your expense list.'}</p>
          </div>
          <div className="welcome-actions">
            <button className="btn btn-quiet" onClick={exportCsv}><ArrowDownLeft size={16} /> Export CSV</button>
            <button className="btn btn-primary" onClick={openExpense}><Plus size={17} /> Add expense</button>
          </div>
        </div>

        {page === 'Overview' && <>
          <section className="summary-grid">
            <article className="summary-card net-card">
              <div className="card-top"><span>YOUR NET BALANCE</span><span className="tiny-icon"><Wallet size={16} /></span></div>
              <div className="net-amount">{net < 0 ? '−' : net > 0 ? '+' : ''}<Big cents={net} /></div>
              <div className="net-caption"><span className="positive-pill"><ArrowUpRight size={13} /> {net > 0 ? 'You’re owed' : net < 0 ? 'You owe' : 'All square'}</span><span>across {groups.length} {groups.length === 1 ? 'group' : 'groups'}</span></div>
              <div className="balance-bar"><i style={{ flex: owed || 1 }} /><i style={{ flex: owe || 1 }} /></div>
              <div className="bar-labels"><span>{fmt(owed)} owed to you</span><span>{fmt(owe)} you owe</span></div>
            </article>
            <article className="summary-card">
              <div className="card-top"><span>YOU ARE OWED</span><span className="stat-icon green"><ArrowDownLeft size={16} /></span></div>
              <div className="stat-value green-text"><Big cents={owed} /></div>
              <div className="stat-foot"><span className="mini-avatars">{owedBy.slice(0, 3).map((n) => <Avatar key={n} id={n} size="mini" />)}</span><span>{owedBy.length ? `from ${owedBy.length} ${owedBy.length === 1 ? 'person' : 'people'}` : 'nobody owes you'}</span></div>
            </article>
            <article className="summary-card">
              <div className="card-top"><span>YOU OWE</span><span className="stat-icon red"><ArrowUpRight size={16} /></span></div>
              <div className="stat-value red-text"><Big cents={owe} /></div>
              <div className="stat-foot">{oweTo[0] !== undefined && <Avatar id={oweTo[0]} size="mini" />}<span>{oweTo.length ? `to ${oweTo.map(first).join(', ')}` : 'you’re all clear'}</span></div>
            </article>
            <article className="summary-card">
              <div className="card-top"><span>TOTAL SPENDING</span><span className="stat-icon neutral"><CreditCard size={16} /></span></div>
              <div className="stat-value">{fmt(totalSpent)}</div>
              <div className="stat-foot"><span>across all groups</span><span className="muted-tail">· {expenses.length} expenses</span></div>
            </article>
          </section>

          <section className="middle-grid">
            <article className="panel spending-panel">
              <div className="panel-heading"><div><h2>Spending activity</h2><p>The last 7 days, from your expenses</p></div></div>
              <div className="chart-legend"><span><i className="legend-dot" />Group expenses</span><b><Big cents={weekTotal} /></b></div>
              <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={week} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                <defs><linearGradient id="greenFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8bcb91" stopOpacity={0.22} /><stop offset="100%" stopColor="#8bcb91" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="#ffffff0b" vertical={false} /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#87958a', fontSize: 11 }} dy={10} />
                <Tooltip contentStyle={{ background: '#202d24', border: '1px solid #344136', borderRadius: 10, color: '#f2ebdd' }} formatter={(v) => fmt(Math.round(Number(v) * 100))} />
                <Area type="monotone" dataKey="value" stroke="#8bcb91" strokeWidth={2} fill="url(#greenFill)" /></AreaChart></ResponsiveContainer></div>
            </article>
            <article className="panel groups-panel">
              <div className="panel-heading"><div><h2>Your groups</h2><p>Shared plans, shared tabs</p></div></div>
              {rows.map(({ g, bal, spent }) => { const m = bal[user.id] ?? 0; return <div className="group-card" key={g.id}>
                <span className={`group-art ${g.kind === 'Home' ? 'living' : 'travel'}`}>{g.glyph}</span>
                <div className="group-info"><b>{g.name}</b><span>{g.members.length} {g.members.length === 1 ? 'member' : 'members'} <i>·</i> {g.kind}</span><div className="avatar-stack">{g.members.map((n) => <Avatar key={n.id} id={n.id} size="mini" />)}</div></div>
                <div className="group-total"><b>{fmt(spent)}</b><span>total spent</span><strong className={m >= 0 ? 'green-text' : 'red-text'}>{m === 0 ? 'Settled up' : `${m > 0 ? '+' : '−'}${fmt(Math.abs(m))}`}</strong></div>
              </div>; })}
              {groups.length === 0 && <div className="empty-state">No groups yet.<br /><button className="text-link" onClick={createGroupPrompt}>Create your first group</button></div>}
            </article>
          </section>

          <section className="lower-grid">
            <article className="panel expenses-panel">
              <div className="panel-heading"><div><h2>Recent expenses</h2><p>The latest from your groups</p></div><button className="text-link" onClick={() => go('Expenses')}>View all <span>↗</span></button></div>
              <div className="expense-toolbar">{tabRow}</div>
              {expenseList(filtered.slice(0, 5), false)}
            </article>
            <article className="panel settle-panel">
              <div className="panel-heading"><div><h2>Settle up</h2><p>Fewer transfers, less fuss</p></div><span className="sparkle"><Sparkles size={16} /></span></div>
              <div className="settle-note"><Sparkles size={14} /><span>Calculated from your expenses; tap ✓ once a payment is made.</span></div>
              {transferList(plans, true)}
              <button className="settle-all" onClick={() => go('Settlements')}><ArrowLeftRight size={15} /> View settlement plan <span>→</span></button>
            </article>
          </section>
        </>}

        {page === 'Expenses' && <article className="panel expenses-panel">
          <div className="panel-heading"><div><h2>All expenses</h2><p>{filtered.length} shown · newest first</p></div>{selectedGroup && <div className="panel-actions"><button className="text-link" onClick={() => openMember(selectedGroup.id)}>+ Add member</button><button className="text-link" onClick={() => openInvite(selectedGroup.id)}><Link size={14} /> Invite link</button></div>}</div>
          <div className="expense-toolbar">{tabRow}<span className="filter-btn" aria-hidden><SlidersHorizontal size={15} /></span></div>
          <input className="page-search" placeholder="Search by name, person or category" aria-label="Search expenses" value={query} onChange={(e) => setQuery(e.target.value)} />
          {expenseList(filtered, true)}
        </article>}

        {page === 'Settlements' && <div className="stack">
          {rows.map(({ g, plan }) => <article className="panel settle-panel" key={g.id}>
            <div className="panel-heading"><div><h2>{g.name}</h2><p>{plan.length ? `${plan.length} payment${plan.length === 1 ? '' : 's'} to settle everything` : 'Nothing left to pay'}</p></div><div className="panel-actions"><button className="text-link" onClick={() => openMember(g.id)}>+ Add member</button><button className="text-link" onClick={() => openInvite(g.id)}><Link size={14} /> Invite link</button></div></div>
            {transferList(plan.map((t) => ({ ...t, groupId: g.id, group: g.name })), false)}
          </article>)}
          <article className="panel settle-panel">
            <div className="panel-heading"><div><h2>Payments recorded</h2><p>Remove one to restore the balance</p></div></div>
            <div className="transfer-list">{settlements.map((s) => <div className="transfer-row" key={s.id}>
              <div className="transfer-avatars"><Avatar id={s.from} /><span className="transfer-arrow">→</span><Avatar id={s.to} /></div>
              <div className="transfer-copy"><b>{first(s.from)} <span>paid</span> {first(s.to).toLowerCase()}</b><small>{groupName(s.groupId)} · {when(s.at)}</small></div>
              <div className="transfer-action"><strong>{fmt(s.cents)}</strong><button disabled={busy} onClick={() => undo(s)} title="Remove this payment" aria-label="Remove this payment"><X size={14} /></button></div>
            </div>)}{settlements.length === 0 && <div className="empty-state">No payments recorded yet.</div>}</div>
          </article>
        </div>}

        {page === 'Activity' && <article className="panel expenses-panel">
          <div className="panel-heading"><div><h2>Activity</h2><p>Expenses and payments, newest first</p></div></div>
          <div className="expense-list">{feed.map((f) => { const [cls, Icon] = f.icon; return <div className="expense-row" key={f.id}>
            <span className={`expense-icon ${cls}`}><Icon size={17} /></span>
            <span className="expense-main"><b>{f.text}</b><small>{f.sub}<i> · </i>{when(f.at)}</small></span>
          </div>; })}{feed.length === 0 && <div className="empty-state">No activity yet.</div>}</div>
        </article>}

        {page === 'Settings' && <div className="settings-grid">
          <article className="panel settings-panel"><div className="panel-heading"><div><h2>Profile</h2><p>Keep your SplitMate details up to date.</p></div><Settings size={18} /></div>
            <form className="settings-form" onSubmit={saveProfile}><label>Full name<input value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} /></label><label>Email address<input type="email" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} /></label><label>Phone number <span className="muted-tail">(optional)</span><input type="tel" placeholder="+91 98765 43210" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} /></label><div className="modal-foot"><button className="btn btn-primary" disabled={busy} type="submit">Save profile</button></div></form>
          </article>
          <article className="panel settings-panel"><div className="panel-heading"><div><h2>Change password</h2><p>Use a unique password of at least 8 characters.</p></div><KeyRound size={18} /></div>
            <form className="settings-form" onSubmit={savePassword}><label>Current password<input type="password" autoComplete="current-password" value={passwordForm.current} onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })} /></label><label>New password<input type="password" autoComplete="new-password" minLength={8} value={passwordForm.next} onChange={(e) => setPasswordForm({ ...passwordForm, next: e.target.value })} /></label><div className="modal-foot"><button className="btn btn-primary" disabled={busy} type="submit">Update password</button></div></form>
          </article>
          <article className="panel settings-panel danger-panel"><div><h2>Sign out</h2><p>End this session on this device.</p></div><button className="btn btn-quiet" onClick={onSignOut}><LogOut size={16} /> Sign out</button></article>
        </div>}
        <footer><span>Made for the good times<span className="footer-heart"> ♥</span></span><span>SplitMate <i>·</i> Signed in as {user.email}</span></footer>
      </div>
    </main>

    {modal === 'expense' && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
      <form className="modal" onSubmit={addExpense}>
        <div className="modal-head"><div><span className="eyebrow">NEW SHARED EXPENSE</span><h2>What did you spend?</h2></div><button type="button" className="close-btn" aria-label="Close" onClick={() => setModal(null)}><X size={18} /></button></div>
        <label>Expense name<input autoFocus placeholder="e.g. Dinner at Barrafina" value={expenseForm.title} onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })} /></label>
        <label>Amount (₹)<input required inputMode="decimal" type="number" min="0.01" max="99999999.99" step="0.01" placeholder="0.00" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} /></label>
        <div className="form-row">
          <label>Group<select value={expenseForm.groupId} onChange={(e) => changeGroup(Number(e.target.value))}>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          <label>Paid by<select value={expenseForm.payer} onChange={(e) => setExpenseForm({ ...expenseForm, payer: Number(e.target.value) })}>{membersOf(expenseForm.groupId).map((m) => <option key={m.id} value={m.id}>{m.id === user.id ? 'You' : m.name}</option>)}</select></label>
        </div>
        <label>Category<select value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Split equally between</label>
        <div className="chip-row">{membersOf(expenseForm.groupId).map((m) => <label key={m.id} className={`chip-check ${expenseForm.participants.includes(m.id) ? 'on' : ''}`}><input type="checkbox" checked={expenseForm.participants.includes(m.id)} onChange={() => toggleParticipant(m.id)} />{first(m.id)}</label>)}</div>
        <div className="modal-foot"><button type="button" className="btn btn-quiet" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" type="submit" disabled={busy}><Plus size={16} /> Add expense</button></div>
      </form>
    </div>}
    {modal === 'group' && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
      <form className="modal" onSubmit={addGroup}>
        <div className="modal-head"><div><span className="eyebrow">NEW GROUP</span><h2>Who are you splitting with?</h2></div><button type="button" className="close-btn" aria-label="Close" onClick={() => setModal(null)}><X size={18} /></button></div>
        <label>Group name<input autoFocus placeholder="e.g. Lisbon getaway" value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} /></label>
        <label>Type<select value={groupForm.kind} onChange={(e) => setGroupForm({ ...groupForm, kind: e.target.value })}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></label>
        <div className="modal-foot"><button type="button" className="btn btn-quiet" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" type="submit" disabled={busy}><Plus size={16} /> Create group</button></div>
      </form>
    </div>}
    {modal === 'member' && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
      <form className="modal" onSubmit={addMember}>
        <div className="modal-head"><div><span className="eyebrow">ADD A MEMBER</span><h2>{memberGroup !== null ? groupName(memberGroup) : 'Group'}</h2></div><button type="button" className="close-btn" aria-label="Close" onClick={() => setModal(null)}><X size={18} /></button></div>
        <label>Their SplitMate email<input type="email" autoFocus placeholder="friend@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <div className="modal-foot"><button type="button" className="btn btn-quiet" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" type="submit" disabled={busy}><Plus size={16} /> Add member</button></div>
      </form>
    </div>}
    {modal === 'invite' && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}><div className="modal">
      <div className="modal-head"><div><span className="eyebrow">SECURE INVITATION</span><h2>Invite someone to {selectedGroup?.name ?? 'this group'}</h2></div><button className="close-btn" aria-label="Close" onClick={() => setModal(null)}><X size={18} /></button></div>
      <p className="modal-copy">This link expires in 7 days and can only be accepted once.</p>
      {busy ? <div className="empty-state">Creating a secure link…</div> : <div className="invite-link-box"><input readOnly value={inviteLink} aria-label="Invitation link" /><button className="btn btn-primary" onClick={() => void copyInvite()}><Copy size={15} /> Copy</button></div>}
      <div className="modal-foot"><button className="btn btn-quiet" onClick={() => setModal(null)}>Done</button></div>
    </div></div>}
    {modal === 'accept-invite' && <div className="modal-backdrop"><div className="modal">
      <div className="modal-head"><div><span className="eyebrow">GROUP INVITATION</span><h2>Join {invitePreview?.groupName ?? 'this group'}?</h2></div><button className="close-btn" aria-label="Close" onClick={() => setModal(null)}><X size={18} /></button></div>
      {invitePreview ? <p className="modal-copy">You have been invited to share expenses in this group. The invitation expires {new Date(invitePreview.expiresAt).toLocaleDateString()}.</p> : <div className="empty-state">Checking invitation…</div>}
      <div className="modal-foot"><button className="btn btn-quiet" onClick={() => setModal(null)}>Not now</button><button className="btn btn-primary" disabled={!invitePreview || busy} onClick={() => void acceptInvite()}><Check size={16} /> Accept invitation</button></div>
    </div></div>}
    {toast && <div className="toast" role="status"><span><Check size={15} /></span>{toast}</div>}
  </div></Dir.Provider>;
}
