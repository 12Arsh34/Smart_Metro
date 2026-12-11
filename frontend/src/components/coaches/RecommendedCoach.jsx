import { Compass, Sparkles } from 'lucide-react';
import { getDensityConfig } from '../../utils/densityUtils';

export default function RecommendedCoach({ recommendation, theme = 'light', isSampleFallback = false }) {
  const isDark = theme === 'dark';
  const density = recommendation ? getDensityConfig(recommendation.density_status) : null;

  return (
    <div
      className={`rounded-2xl border p-6 ${
        isDark
          ? 'border-sky-500/30 bg-gradient-to-br from-[#0f172a] to-[#112240] text-slate-100'
          : 'border-blue-100 bg-gradient-to-br from-white to-blue-50/70 text-slate-900 shadow-sm'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`grid h-8 w-8 place-items-center rounded-lg ${isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-blue-100 text-blue-700'}`}>
            <Compass className="h-4 w-4" />
          </span>
          <div>
            <div className={`text-[10px] font-bold uppercase tracking-[0.2em] ${isDark ? 'text-sky-300' : 'text-blue-700'}`}>
              Recommended Boarding Coach
            </div>
            <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Lowest occupancy across all 4 coaches
            </div>
          </div>
        </div>
        {isSampleFallback && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-100 text-amber-800'}`}>
            <Sparkles className="h-3 w-3" />
            SAMPLE DATA
          </span>
        )}
      </div>

      {recommendation ? (
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className={`text-4xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Coach C{recommendation.coach_id}
              </span>
              <span
                className="rounded-full px-3 py-1 text-xs font-black text-white"
                style={{ backgroundColor: density?.hex || '#10b981' }}
              >
                {recommendation.density_status}
              </span>
            </div>
            <p className={`mt-2 max-w-2xl text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {recommendation.reason ||
                `Coach C${recommendation.coach_id} currently has the lowest estimated occupancy (${recommendation.occupancy_percentage}%) and ${recommendation.available_capacity} free capacity.`}
            </p>
          </div>
          <div className="flex gap-4 text-right">
            <div>
              <div className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Occupancy
              </div>
              <div className={`text-xl font-black ${isDark ? 'text-sky-300' : 'text-blue-700'}`}>
                {recommendation.occupancy_percentage}%
              </div>
            </div>
            <div>
              <div className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Available
              </div>
              <div className={`text-xl font-black ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                {recommendation.available_capacity}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className={`mt-4 rounded-xl p-4 text-sm ${isDark ? 'bg-slate-900/70 text-slate-400' : 'bg-slate-100 text-slate-600'}`}>
          Recommendation unavailable until coach occupancy estimates are available.
        </div>
      )}
    </div>
  );
}
