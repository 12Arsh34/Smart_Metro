import { Info } from 'lucide-react';

export default function PrototypeInfo({ sourceStatus }) {
  return <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
    <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
    <div><div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Measurement notes</div>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">Passenger counts and occupancy are shown only from validated image analysis. Camera snapshots do not provide persistent tracking IDs, measured frame rate, or seat-by-seat occupancy. Current feed status: <strong>{sourceStatus || 'waiting for telemetry'}</strong>.</p>
    </div>
  </div>;
}
