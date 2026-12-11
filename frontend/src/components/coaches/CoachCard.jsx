import { CheckCircle2, Users } from 'lucide-react';
import { getDensityConfig } from '../../utils/densityUtils';

export default function CoachCard({ coach, recommended = false, theme = 'light', showDetails = false }) {
  const isDark = theme === 'dark';
  const available = coach && Number.isFinite(coach.occupancy_percentage);
  const density = getDensityConfig(available ? coach.density_status : 'LOW');
  const pct = available ? Math.min(100, Math.max(0, coach.occupancy_percentage)) : 0;

  return (
    <article
      className={`rounded-2xl border p-5 transition-all ${
        isDark
          ? recommended
            ? 'border-sky-400/70 bg-[#111c33] shadow-lg shadow-sky-950/40 ring-1 ring-sky-400/30'
            : 'border-slate-800 bg-[#0f172a]'
          : recommended
          ? 'border-blue-500 bg-white shadow-md ring-2 ring-blue-100'
          : 'border-slate-200 bg-white shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className={`text-[10px] font-bold uppercase tracking-[0.18em] ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>
            Coach
          </div>
          <h3 className={`mt-0.5 text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
            C{coach?.id ?? '—'}
          </h3>
        </div>
        {recommended && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black tracking-wide ${
              isDark ? 'bg-sky-500 text-slate-950' : 'bg-blue-600 text-white'
            }`}
          >
            <CheckCircle2 className="h-3 w-3" />
            RECOMMENDED
          </span>
        )}
      </div>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span className={`text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
          {available ? coach.current_load : '—'}
        </span>
        <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          {available ? `/ ${coach.capacity} passengers` : 'unavailable'}
        </span>
      </div>

      <div className={`mt-1 text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
        Occupancy: {available ? `${coach.occupancy_percentage}%` : '—'}
      </div>

      <div className={`mt-3 h-2.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: available ? density.hex : '#64748b' }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span
          className="rounded-full px-2.5 py-0.5 text-[10px] font-black tracking-wider text-white"
          style={{ backgroundColor: available ? density.hex : '#64748b' }}
        >
          {available ? coach.density_status : 'NO DATA'}
        </span>
        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          <Users className="h-3.5 w-3.5" />
          {available ? `${coach.available_capacity} free` : '—'}
        </span>
      </div>

      {showDetails && available && (
        <div className={`mt-3 border-t pt-3 text-[11px] ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'}`}>
          <div className="flex justify-between">
            <span>Source</span>
            <span className="font-semibold">{coach.source === 'vision' ? 'Vision Analysis' : 'Sample Data'}</span>
          </div>
          {coach.movement !== undefined && coach.movement !== 0 && (
            <div className="mt-1 flex justify-between">
              <span>Station delta</span>
              <span className="font-semibold">{coach.movement > 0 ? `+${coach.movement}` : coach.movement}</span>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
