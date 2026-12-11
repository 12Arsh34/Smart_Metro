import { useState } from 'react';
import { login } from '../services/api';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const user = await login(email, password);
      onLogin(user);
      location.replace(user.role === 'ADMIN' ? '/admin/dashboard' : '/user/dashboard');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
    <form onSubmit={submit} className="w-full max-w-md bg-white rounded-2xl shadow p-8 space-y-4">
      <div className="text-xs tracking-widest font-bold text-blue-700">SMARTMETRO</div>
      <h1 className="text-2xl font-black text-slate-900">Sign in to your dashboard</h1>
      <label className="block text-sm font-semibold">Email<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
      <label className="block text-sm font-semibold">Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-blue-700 text-white font-bold py-2.5 disabled:opacity-50">{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </main>;
}
