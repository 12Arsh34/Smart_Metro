import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, Wifi } from 'lucide-react';
import SurveillanceView from './SurveillanceView';
import GroundTruthPanel from './GroundTruthPanel';
import AlertsPanel from './AlertsPanel';
import { getDensityConfig } from '../utils/densityUtils';

export default function VisionSection({ vision, evaluation, health, offline, onRefresh, readOnly = false }) {
  const coaches = vision?.coaches || {};
  const ids = Object.keys(coaches).sort();
  const [selected, setSelected] = useState('C1');
  useEffect(() => { if (ids.length && !ids.includes(selected)) setSelected(ids[0]); }, [ids.join(','), selected]);
  const coach = coaches[selected] || null;
  const analysis = vision?.analysis;
  const forecast = selected ? vision?.forecasts?.[selected] : null;
  const stateTone = analysis?.status === 'ok' ? 'text-emerald-700' : analysis?.status === 'error' ? 'text-red-700' : 'text-amber-700';
  const stateLabel = analysis?.status === 'ok' ? 'ANALYZER READY' : analysis?.status === 'error' ? 'ANALYSIS ERROR' : 'WAITING FOR TELEMETRY';
  const density = coach ? getDensityConfig(coach.density_status) : null;
  return <section className="space-y-4" id="vision">
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><div className="text-[10px] font-bold uppercase tracking-[.18em] text-blue-700">Computer Vision Monitoring</div><h2 className="mt-1 text-lg font-bold text-slate-900">Camera analysis & system diagnostics</h2><div className="mt-1 text-xs text-slate-500">Snapshot estimates only · no continuous tracking or seat occupancy claims</div></div>
        <div className={`inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-2 text-[9px] font-black tracking-wider ${stateTone}`}>
          {analysis?.status === 'ok' ? <CheckCircle2 className="h-3.5 w-3.5" /> : analysis?.status === 'error' ? <AlertCircle className="h-3.5 w-3.5" /> : <Clock3 className="h-3.5 w-3.5" />}{stateLabel}
        </div>
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <div className="rounded-lg bg-slate-50 p-3 text-xs"><div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Backend</div><div className="mt-1 font-bold text-slate-800">{offline ? 'Offline' : health?.status === 'ok' ? 'Online' : 'Checking'}</div></div>
        <div className="rounded-lg bg-slate-50 p-3 text-xs"><div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Vision Analysis Engine</div><div className="mt-1 font-bold text-slate-800">{vision?.any_live ? 'Analysis Service Available' : 'Waiting for analysis'}</div></div>
        <div className="rounded-lg bg-slate-50 p-3 text-xs"><div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Last analysis attempt</div><div className="mt-1 font-bold text-slate-800">{analysis?.timestamp || 'No attempt recorded'}</div></div>
      </div>
      {analysis?.message && <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">{String(analysis.message).replace(/groq|qwen(?:\/[^\s,;]+)?/ig, 'analysis service')}</div>}
      <div className="grid gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3"><SurveillanceView coachId={selected} live={!!coach?.live} hasFrame={!!coach?.has_frame} timestamp={coach?.timestamp} /></div>
        <div className="space-y-3 xl:col-span-2">
          <div className="flex flex-wrap gap-2">{ids.map((id) => <button key={id} onClick={() => setSelected(id)} className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${id === selected ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-200 bg-white text-slate-600'}`}>{id}</button>)}</div>
          {!coach ? <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5"><div className="flex items-center gap-2 text-sm font-bold text-slate-700"><Wifi className="h-4 w-4" />NO LIVE FEED</div><p className="mt-2 text-xs leading-relaxed text-slate-500">No validated image-based passenger estimate has been received. Coach counts, occupancy, density, and recommendations remain unavailable.</p>{analysis?.timestamp && <p className="mt-2 text-[10px] text-slate-500">Last analysis attempt · {analysis.timestamp}</p>}</div> : <div className={`rounded-xl border p-4 ${density.bgColor} ${density.borderColor}`}>
            <div className="flex items-start justify-between gap-2"><div><div className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Coach {coach.coach_id} · passenger estimate</div><div className={`mt-1 text-3xl font-black ${density.textColor}`}>{coach.total_people} <span className="text-sm font-semibold text-slate-500">/ {coach.max_passengers}</span></div></div><span className={`rounded-full border px-2 py-1 text-[9px] font-black ${coach.live ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>{coach.live ? 'CURRENT' : `STALE · ${coach.age_seconds}s`}</span></div>
            <div className="mt-1 text-xs text-slate-600">Occupancy {coach.occupancy_percentage}% · {coach.density_status}</div><div className="mt-3 h-2 rounded-full bg-white"><div className="h-2 rounded-full" style={{ width: `${Math.min(100, coach.occupancy_percentage)}%`, background: density.hex }} /></div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">{[['Seated estimate', coach.seated_people], ['Standing estimate', coach.standing_people], ['Unclassified', coach.unknown_people]].map(([label, value]) => <div key={label} className="rounded-lg bg-white/80 p-2"><div className="text-lg font-black text-slate-800">{value}</div><div className="text-[8px] font-semibold text-slate-500">{label}</div></div>)}</div>
            <div className="mt-3 text-[10px] text-slate-600">Last valid analysis · {coach.timestamp}</div>
            {coach.visibility_notes && <div className="mt-2 text-xs text-amber-800">Visibility · {coach.visibility_notes}</div>}
            {!coach.seat_data_available && <div className="mt-2 text-[10px] text-slate-500">Seat occupancy unavailable for this snapshot.</div>}
          </div>}
          {coach && forecast?.available && <div className="rounded-xl border border-slate-200 p-3 text-xs text-slate-700">Trend estimate in {forecast.horizon_seconds}s · <strong>{forecast.predicted_people} passengers · {forecast.predicted_density}</strong><div className="mt-1 text-[10px] text-slate-500">Forecast confidence is not available.</div></div>}
        </div>
      </div>
    </div>
    <div className="grid gap-4 xl:grid-cols-2"><GroundTruthPanel coachId={coach?.coach_id || 'C1'} seats={coach?.seats} evaluation={evaluation} onChanged={onRefresh} readOnly={readOnly} /><AlertsPanel alerts={vision?.alerts} /></div>
  </section>;
}
