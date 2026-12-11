import { Clock, MapPin } from 'lucide-react';
import StationProgress from '../metro/StationProgress';

export default function PassengerOverview({ station, lastUpdated, isSampleFallback }) {
  return (
    <div className="space-y-6">
      <section
        id="home"
        className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b2b58] via-[#124285] to-[#1d63c6] p-6 text-white shadow-xl sm:p-10"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-blue-100">
              Mumbai Metro Line 1 · Blue Line
            </div>
            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
              {station?.current || 'Ghatkopar'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-blue-100 sm:text-base">
              Ghatkopar ↔ Versova · Check live coach crowd levels and board the most comfortable coach.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <span className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white">
              Station {(station?.index ?? 0) + 1} of {station?.total ?? 12}
            </span>
            {isSampleFallback && (
              <span className="rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-bold text-amber-100">
                SAMPLE DATA
              </span>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-white/15 pt-4 text-xs text-blue-100">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" />
            Direction: {station?.direction_label || 'Ghatkopar To Versova'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            Last updated: {lastUpdated ? new Date(lastUpdated).toLocaleTimeString() : 'Just now'}
          </span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <StationMarker label="Previous Station" value={station?.previous || 'Route Origin'} />
        <StationMarker label="Current Station" value={station?.current || '—'} active />
        <StationMarker label="Next Station" value={station?.next || 'Route Terminal'} />
      </section>

      <section id="route" className="scroll-mt-20">
        <StationProgress station={station} theme="light" />
      </section>
    </div>
  );
}

function StationMarker({ label, value, active = false }) {
  return (
    <div
      className={`rounded-2xl border p-5 transition ${
        active
          ? 'border-blue-500 bg-blue-50/80 shadow-sm'
          : 'border-slate-200 bg-white shadow-sm'
      }`}
    >
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">{label}</div>
      <div className={`mt-2 text-2xl font-black ${active ? 'text-blue-800' : 'text-slate-800'}`}>
        {value}
      </div>
    </div>
  );
}
