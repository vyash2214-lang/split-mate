import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { api, setToken, type User } from './lib/api';

/** Sign-in / sign-up, built from the existing modal styles. */
export default function Auth({ onAuth }: { onAuth: (user: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const result = mode === 'login' ? await api.login(form.email, form.password) : await api.register(form.name, form.email, form.password);
      setToken(result.token);
      onAuth(result.user);
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setBusy(false); }
  }

  return <div className="modal-backdrop">
    <form className="modal" onSubmit={submit}>
      <div className="brand"><span className="brand-mark"><ArrowLeftRight size={20} /></span><span>splitmate<span className="brand-dot">.</span></span></div>
      <div className="modal-head"><div><span className="eyebrow">{mode === 'login' ? 'WELCOME BACK' : 'CREATE YOUR ACCOUNT'}</span><h2>{mode === 'login' ? 'Sign in' : 'Join SplitMate'}</h2></div></div>
      {mode === 'register' && <label>Your name<input autoFocus autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}
      <label>Email<input type="email" autoComplete="email" autoFocus={mode === 'login'} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
      <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'register' ? 'At least 8 characters' : ''} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
      {error && <div className="empty-state" role="alert" style={{ color: '#e0a3a3', padding: '14px 0 0' }}>{error}</div>}
      <div className="modal-foot">
        <button type="button" className="btn btn-quiet" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Create account' : 'I have an account'}</button>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Sign up'}</button>
      </div>
    </form>
  </div>;
}
