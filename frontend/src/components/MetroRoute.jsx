import { ArrowLeftRight, MapPin } from 'lucide-react';

export default function MetroRoute({ station, line }) {
  const stations = station?.stations || [];
  const reverse = station?.direction === 'VERSOVA_TO_GHATKOPAR';
  return (
    <section className="rounded-2xl overflow-hidden bg-[#071a35] text-white shadow-lg" aria-label="Line 1 station progression">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
        <div>
          <div className="text-[10px] uppercase tracking-[.22em] text-blue-200 font-bold">Line 1 station progression</div>
          <h2 className="text-lg font-bold">{line?.display_name || 'Mumbai Metro · Line 1 · Blue Line'}</h2>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-blue-100">
          <ArrowLeftRight className="w-4 h-4" />{station?.direction_label || (reverse ? 'Versova to Ghatkopar' : 'Ghatkopar to Versova')}
        </div>
      </div>
      <div className="overflow-x-auto no-scrollbar px-5 py-8">
        <ol className="flex min-w-[1050px] items-start">
          {stations.map((name, i) => {
            const active = i === station.index;
            const completed = reverse ? i > station.index : i < station.index;
            const segmentCompleted = reverse ? i >= station.index : i < station.index;
            return <li key={name} className="relative flex-1 text-center">
              {i < stations.length - 1 && <span className={`absolute left-1/2 top-[13px] h-[3px] w-full ${segmentCompleted ? 'bg-blue-500' : 'bg-slate-600'}`} />}
              <span className={`relative z-10 mx-auto flex h-7 w-7 items-center justify-center rounded-full border-2 text-[9px] font-black transition-all ${active ? 'h-9 w-9 -mt-1 bg-sky-400 border-white text-[#071a35] shadow-[0_0_18px_rgba(56,189,248,.8)]' : completed ? 'bg-blue-600 border-blue-300 text-white' : 'bg-[#071a35] border-slate-500 text-slate-400'}`}>
                {active ? <MapPin className="w-4 h-4" /> : String(i + 1).padStart(2, '0')}
              </span>
              <span className={`mx-auto mt-3 block max-w-24 px-1 text-[10px] leading-tight ${active ? 'font-bold text-white' : completed ? 'text-blue-200' : 'text-slate-400'}`}>{name}</span>
              {active && <span className="mt-1 block text-[8px] uppercase tracking-widest text-sky-300">Current</span>}
            </li>;
          })}
        </ol>
      </div>
      <div className="grid grid-cols-3 border-t border-white/10 bg-white/[.03] text-xs">
        <div className="p-4"><div className="text-[9px] uppercase tracking-widest text-slate-400">Previous</div><div className="mt-1 font-semibold">{station.previous || '—'}</div></div>
        <div className="border-x border-white/10 p-4"><div className="text-[9px] uppercase tracking-widest text-sky-300">Current · {station.index + 1} of {station.total}</div><div className="mt-1 font-bold">{station.current}</div></div>
        <div className="p-4"><div className="text-[9px] uppercase tracking-widest text-slate-400">Next</div><div className="mt-1 font-semibold">{station.next || 'Route endpoint'}</div></div>
      </div>
    </section>
  );
}
