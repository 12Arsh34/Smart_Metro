import { TrainFront, LogOut, CircleDot } from 'lucide-react';

export default function Header({ user, onLogout, health, visionStatus }) {
  const serviceConfigured = health?.data_source?.status === 'configured';
  const serviceReady = visionStatus === 'live';
  const statusLabel = serviceReady ? 'TELEMETRY LIVE' : visionStatus === 'stale' ? 'ANALYSIS DATA STALE' : serviceConfigured ? 'WAITING FOR FEED' : 'SERVICE UNAVAILABLE';
  const tone = serviceReady ? 'text-emerald-300' : visionStatus === 'stale' ? 'text-amber-300' : 'text-slate-300';
  return <header className="sticky top-0 z-40 border-b border-white/10 bg-[#071a35]/95 text-white backdrop-blur">
    <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500"><TrainFront className="h-5 w-5" /></div>
        <div><div className="text-sm font-black tracking-[.16em]">SMARTMETRO</div><div className="text-[9px] uppercase tracking-[.18em] text-blue-200">Crowd intelligence system</div></div>
      </div>
      <div className="hidden text-center md:block"><div className="text-xs font-bold tracking-widest">MUMBAI METRO · LINE 1</div><div className="text-[9px] text-slate-300">GHATKOPAR ↔ VERSOVA · BLUE LINE</div></div>
      <div className="flex flex-wrap items-center justify-end gap-2 text-[9px] font-bold tracking-wider">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2"><CircleDot className="h-3 w-3 text-emerald-300" />SYSTEM {health?.status === 'ok' ? 'ONLINE' : 'CHECKING'}</span>
        <span className={`rounded-full bg-white/10 px-3 py-2 ${tone}`}>VISION ENGINE · {statusLabel}</span>
        <span className="rounded-full bg-white/10 px-3 py-2">{user?.role || 'USER'}</span>
        <button onClick={async () => { await onLogout?.(); location.replace('/login'); }} className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10"><LogOut className="h-3 w-3" /> SIGN OUT</button>
      </div>
    </div>
  </header>;
}
