import { LogOut, TrainFront } from 'lucide-react';
import { logout } from '../services/api';

const NAV_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'route', label: 'Line 1 Route' },
  { id: 'coaches', label: 'Coach Availability' },
  { id: 'crowd', label: 'Crowd Information' },
  { id: 'advisories', label: 'Travel Advisories' },
];

export default function UserLayout({ children }) {
  const handleSignOut = async () => {
    await logout();
    window.location.replace('/login');
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-blue-900/15 bg-[#0a2550] text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <a href="#home" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500 text-white shadow-sm">
              <TrainFront className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-black tracking-[0.18em]">SMARTMETRO</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-200">
                Passenger Information
              </span>
            </span>
          </a>

          <nav className="flex flex-wrap items-center gap-4 text-xs font-semibold text-blue-100 sm:gap-6">
            {NAV_LINKS.map((item) => (
              <a key={item.id} href={`#${item.id}`} className="transition hover:text-white">
                {item.label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/15"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      <footer className="mt-10 border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:px-6">
          <span>SmartMetro · Mumbai Metro Line 1 (Ghatkopar ↔ Versova)</span>
          <span>Crowd availability updates automatically</span>
        </div>
      </footer>
    </div>
  );
}
