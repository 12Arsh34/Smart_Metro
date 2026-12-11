import { ArrowLeft, ArrowRight, RotateCcw, Repeat2 } from 'lucide-react';

export default function SimulationControls({ station, onNext, onPrevious, onReset, onSelect, onDirection, disabled }) {
  const dirs = station.available_directions || [];
  const reverse = station.direction === 'VERSOVA_TO_GHATKOPAR';
  const opposite = dirs.find((direction) => direction !== station.direction);
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="text-[10px] font-bold uppercase tracking-[.2em] text-blue-700">Admin · monitoring position</div>
    <h2 className="mt-1 text-base font-bold text-slate-900">Line 1 route controls</h2>
    <p className="mt-1 text-xs text-slate-500">Changes the dashboard monitoring position only. It does not control or dispatch trains.</p>
    <div className="mt-4 grid grid-cols-3 gap-2">
      <button disabled={disabled || !station.previous} onClick={onPrevious} className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold disabled:opacity-40"><ArrowLeft className="h-3.5 w-3.5" />Previous</button>
      <button disabled={disabled || !station.next} onClick={onNext} className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-700 px-2 py-2 text-xs font-bold text-white disabled:opacity-40"><ArrowRight className="h-3.5 w-3.5" />Next</button>
      <button disabled={disabled} onClick={onReset} className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold disabled:opacity-40"><RotateCcw className="h-3.5 w-3.5" />Reset</button>
    </div>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Select monitoring station
        <select value={station.current} disabled={disabled} onChange={(e) => onSelect(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold normal-case text-slate-800">
          {station.available_stations.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <button disabled={disabled || !opposite} onClick={() => onDirection(opposite)} className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 disabled:opacity-40">
        <Repeat2 className="h-4 w-4" />Switch to {reverse ? 'Ghatkopar → Versova' : 'Versova → Ghatkopar'}
      </button>
    </div>
    {!station.next && <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">Route endpoint: {station.current}. Change direction to continue.</div>}
  </section>;
}
