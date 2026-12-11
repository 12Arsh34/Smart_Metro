import { AlertCircle, CheckCircle2, CircleDashed } from 'lucide-react';
import { getDensityConfig } from '../utils/densityUtils';

export default function TrainVisualization({ coaches = [], coachIds = [], recommendation }) {
  const byId = new Map(coaches.map((coach) => [Number(coach.id), coach]));
  const ids = coachIds.length ? coachIds : [...byId.keys()];
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div><div className="text-[10px] font-bold uppercase tracking-[.18em] text-blue-700">Coach occupancy estimate</div><h2 className="mt-1 text-lg font-bold text-slate-900">Four-coach crowd distribution</h2></div>
      <div className="text-[10px] text-slate-500">Validated image-based passenger estimates · seat occupancy is not inferred</div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {ids.map((id) => {
        const coach = byId.get(Number(id));
        const vision = coach?.source === 'vision' ? coach.vision : null;
        const hasValue = !!coach && !!vision && Number.isFinite(coach.occupancy_percentage);
        const current = hasValue && vision.live;
        const density = hasValue ? getDensityConfig(coach.density_status) : null;
        const recommended = recommendation && Number(recommendation.coach_id) === Number(id);
        const statusText = !hasValue ? 'NO LIVE FEED' : current ? 'CURRENT ESTIMATE' : 'STALE · LAST VALID ESTIMATE';
        const Icon = current ? CheckCircle2 : hasValue ? AlertCircle : CircleDashed;
        return <article key={id} className={`rounded-xl border p-4 ${recommended ? 'border-blue-400 ring-2 ring-blue-100' : hasValue ? density.borderColor : 'border-slate-200'} ${hasValue ? density.bgColor : 'bg-slate-50'}`}>
          <div className="flex items-start justify-between gap-2"><div><div className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Coach</div><h3 className="text-xl font-black text-slate-900">C{id}</h3></div>{recommended && <span className="rounded-full bg-blue-700 px-2 py-1 text-[8px] font-bold tracking-widest text-white">RECOMMENDED</span>}</div>
          <div className="mt-4 flex items-end gap-2"><span className="text-3xl font-black text-slate-900">{hasValue ? coach.current_load : '—'}</span><span className="pb-1 text-xs text-slate-500">{hasValue ? `/ ${coach.capacity} people` : 'passengers'}</span></div>
          <div className="mt-1 text-xs font-semibold text-slate-600">Occupancy {hasValue ? `${coach.occupancy_percentage}%` : '—'}</div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/80"><div className="h-full rounded-full" style={{ width: hasValue ? `${Math.min(100, coach.occupancy_percentage)}%` : '0%', backgroundColor: density?.hex || '#cbd5e1' }} /></div>
          <div className="mt-3 flex items-center justify-between gap-2"><span className={`rounded-full border px-2 py-1 text-[9px] font-black tracking-wider ${hasValue ? `${density.bgColor} ${density.borderColor} ${density.textColor}` : 'border-slate-200 bg-white text-slate-500'}`}>{hasValue ? coach.density_status : 'UNAVAILABLE'}</span><span className="text-[10px] text-slate-600">Free {hasValue ? `${coach.available_capacity} people` : '—'}</span></div>
          <div className="mt-3 flex items-center gap-1.5 border-t border-slate-200/70 pt-2 text-[9px] font-bold tracking-wide text-slate-600"><Icon className="h-3.5 w-3.5" />{statusText}</div>
          <div className="mt-1 text-[9px] text-slate-500">{hasValue ? `Last analysis · ${vision.timestamp}` : 'Waiting for a validated frame analysis'}</div>
          {coach?.source === 'simulation' && <div className="mt-1 text-[9px] font-semibold text-amber-700">Development fixture data · not passenger telemetry</div>}
        </article>;
      })}
    </div>
  </section>;
}
