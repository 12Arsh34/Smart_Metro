import { useEffect, useState } from 'react';
import useMetroState from './hooks/useMetroState';
import { getMe } from './services/api';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import UserDashboard from './pages/UserDashboard';

function Dashboard({ user }) {
  const metro = useMetroState(6000);
  if (!metro.systemState?.station) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d1a] p-10 text-sm font-semibold text-slate-300">
        Connecting to Mumbai Metro Line 1…
      </div>
    );
  }
  return user.role === 'ADMIN' ? (
    <AdminDashboard user={user} {...metro} />
  ) : (
    <UserDashboard user={user} {...metro} />
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    getMe()
      .then((me) => {
        setUser(me);
        const target = me.role === 'ADMIN' ? '/admin/dashboard' : '/user/dashboard';
        if (window.location.pathname === '/' || window.location.pathname === '/login') {
          window.location.replace(target);
        } else if (!window.location.pathname.startsWith(target)) {
          window.location.replace(target);
        }
      })
      .catch(() => {
        setUser(null);
        if (window.location.pathname !== '/login') {
          window.location.replace('/login');
        }
      })
      .finally(() => setChecking(false));
  }, []);

  if (window.location.pathname === '/login' && !user) {
    return <Login onLogin={setUser} />;
  }
  if (checking || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-10 text-sm text-slate-500">
        Checking SmartMetro session…
      </div>
    );
  }
  return <Dashboard user={user} />;
}
