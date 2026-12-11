import { LogOut, Menu, TrainFront, X } from 'lucide-react';
import { useState } from 'react';
import { logout } from '../services/api';

export default function AdminLayout({
  user,
  navItems,
  activeSection,
  onSelectSection,
  health,
  dataSourceBadge,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await logout();
    window.location.replace('/login');
  };

  return (
    <div className="min-h-screen bg-[#070d1a] text-slate-100 lg:flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800/90 bg-[#0a1222] transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800/90 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/20">
              <TrainFront className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-black tracking-[0.18em] text-white">SMARTMETRO</div>
              <div className="text-[10px] font-bold tracking-[0.16em] text-sky-400">ADMIN CONTROL</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSection(id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  active
                    ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${active ? 'text-sky-400' : 'text-slate-500'}`} />
                  {label}
                </span>
                {badge !== undefined && badge > 0 && (
                  <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/90 p-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Operator Session
          </div>
          <div className="mt-1 truncate text-xs font-medium text-slate-300">{user.email}</div>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-[#070d1a]/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="text-[10px] font-bold tracking-[0.2em] text-sky-400">
                MUMBAI METRO LINE 1 · OPERATIONS & ANALYTICS CONTROL CENTRE
              </div>
              <h1 className="text-base font-black text-white sm:text-lg">
                {navItems.find((n) => n.id === activeSection)?.label || 'Operations Overview'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[10px] font-bold tracking-wider text-sky-300">
              {dataSourceBadge}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[10px] font-bold tracking-wider ${
                health?.status === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
              }`}
            >
              BACKEND {health?.status === 'ok' ? 'ONLINE' : 'CHECKING'}
            </span>
          </div>
        </header>

        <main className="flex-1 space-y-6 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
