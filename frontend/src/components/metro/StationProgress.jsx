import { LINE1_STATIONS } from '../../data/line1DemoData';

export default function StationProgress({ station, theme = 'light', onSelectStation = null }) {
  const isDark = theme === 'dark';
  const stations = station?.stations || LINE1_STATIONS;
  const current = station?.current || stations[0];
  const currentIdx = stations.indexOf(current);
  const progressPct = stations.length > 1 ? Math.round((Math.max(0, currentIdx) / (stations.length - 1)) * 100) : 0;

  return (
    <div
      className={`rounded-2xl border p-5 ${
        isDark ? 'border-slate-800 bg-[#0f172a] text-slate-100' : 'border-slate-200 bg-white text-slate-900 shadow-sm'
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className={`text-[10px] font-bold uppercase tracking-[0.2em] ${isDark ? 'text-sky-300' : 'text-blue-700'}`}>
            Mumbai Metro Line 1 · Blue Line
          </div>
          <div className={`mt-0.5 text-sm font-bold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
            {station?.direction_label || 'Ghatkopar To Versova'} · Station {Math.max(1, currentIdx + 1)} of {stations.length}
          </div>
        </div>
        <div className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          {progressPct}% Route Progress
        </div>
      </div>

      <div className={`relative mb-4 h-2 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
        <div
          className={`h-full rounded-full transition-all duration-500 ${isDark ? 'bg-sky-400' : 'bg-blue-600'}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {stations.map((name, idx) => {
          const isCurrent = name === current;
          const isPassed = idx < currentIdx;
          const Tag = onSelectStation ? 'button' : 'div';
          return (
            <Tag
              key={name}
              type={onSelectStation ? 'button' : undefined}
              onClick={onSelectStation ? () => onSelectStation(name) : undefined}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                isCurrent
                  ? isDark
                    ? 'border-sky-400 bg-sky-500/20 font-bold text-white'
                    : 'border-blue-600 bg-blue-50 font-bold text-blue-900'
                  : isPassed
                  ? isDark
                    ? 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  : isDark
                  ? 'border-slate-800 bg-[#0b1324] text-slate-300 hover:border-slate-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                  isCurrent
                    ? isDark
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-blue-600 text-white'
                    : isPassed
                    ? isDark
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-emerald-100 text-emerald-700'
                    : isDark
                    ? 'bg-slate-800 text-slate-400'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {idx + 1}
              </span>
              <span className="truncate">{name}</span>
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
