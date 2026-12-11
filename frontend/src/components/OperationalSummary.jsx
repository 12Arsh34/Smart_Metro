import { MapPin, Gauge, Activity, Navigation } from 'lucide-react';
import { getDensityConfig } from '../utils/densityUtils';

export default function OperationalSummary({ station, coaches, recommendation, dataSource }) {
  const reporting = coaches.filter((coach) => coach.source === 'vision' && coach.vision?.live && Number.isFinite(coach.occupancy_percentage));
  const average = reporting.length ? Math.round(reporting.reduce((sum, coach) => sum + coach.occupancy_percentage, 0) / reporting.length * 10) / 10 : null;
  const density = reporting.length ? getDensityConfig(reporting.reduce((max, coach) => {
    const level = { LOW: 0, MODERATE: 1, HIGH: 2, CRITICAL: 3 };
    return level[coach.density_status] > level[max] ? coach.density_status : max;
  }, 'LOW')) : null;
  const sourceMode = String(dataSource?.mode || 'VISION').toLowerCase() === 'groq' ? 'VISION' : String(dataSource?.mode || 'VISION').toUpperCase();
  const sourceStatus = String(dataSource?.status || 'WAITING FOR TELEMETRY').replace(/groq|qwen(?:\/[^\s,;]+)?/ig, 'analysis service').replaceAll('_', ' ').toUpperCase();
  const items = [
    { icon: MapPin, label: 'CURRENT STATION', value: station.current, detail: `Station ${station.index + 1} of ${station.total} · Previous ${station.previous || '—'} · Next ${station.next || '—'}` },
    { icon: Gauge, label: 'OVERALL COACH OCCUPANCY', value: average == null ? '—' : `${average}%`, detail: `${reporting.length} of ${station.coach_count || 4} coaches reporting current telemetry` },
    { icon: Activity, label: 'NETWORK CROWD LEVEL', value: density?.badge || 'UNAVAILABLE', detail: reporting.length ? 'Highest current coach density' : 'Waiting for current validated coach data', tone: density?.textColor || 'text-slate-400' },
    { icon: Navigation, label: 'RECOMMENDED BOARDING', value: recommendation ? `COACH ${recommendation.coach_id}` : 'UNAVAILABLE', detail: recommendation?.reason || 'Recommendation appears when current coach telemetry is available', tone: 'text-blue-700' },
  ];
  return <section className="border-b border-slate-200 bg-white">
    <div className="mx-auto grid max-w-[1600px] grid-cols-1 divide-y divide-slate-100 px-4 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x lg:px-6">
      {items.map(({ icon: Icon, label, value, detail, tone = 'text-slate-900' }) => <div key={label} className="flex gap-3 py-4 sm:px-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon className="h-4 w-4" /></span>
        <div className="min-w-0"><div className="text-[9px] font-bold tracking-[.16em] text-slate-400">{label}</div><div className={`mt-1 truncate text-sm font-black ${tone}`}>{value}</div><div className="mt-1 text-[10px] leading-relaxed text-slate-500">{detail}</div></div>
      </div>)}
    </div>
    <div className="border-t border-slate-100 bg-slate-50/70 py-2 text-center text-[9px] font-bold tracking-[.18em] text-slate-500">CROWD DATA SOURCE · {sourceMode} · {sourceStatus}</div>
  </section>;
}
