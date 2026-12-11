import { Camera, Image, BrainCircuit, ShieldCheck, Monitor } from 'lucide-react';

const STEPS = [
  { icon: Camera, name: 'Camera / video', detail: 'Configured edge source' },
  { icon: Image, name: 'OpenCV sampling', detail: 'Compressed snapshots' },
  { icon: BrainCircuit, name: 'Computer Vision Engine', detail: 'Server-side image analysis' },
  { icon: ShieldCheck, name: 'Backend validation', detail: 'Counts, density, alerts' },
  { icon: Monitor, name: 'Shared dashboards', detail: 'Same station and coach state' },
];

export default function SystemPipeline({ dataSource }) {
  const available = dataSource?.status === 'live';
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="text-[10px] font-bold uppercase tracking-[.18em] text-blue-700">Data integrity</div>
    <h2 className="mt-1 text-base font-bold text-slate-900">Validated crowd data path</h2>
    <p className="mt-1 text-xs text-slate-500">{available ? 'Current coach estimates are coming from validated vision telemetry.' : 'No CSV fallback is shown in the production crowd dashboard.'}</p>
    <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{STEPS.map(({ icon: Icon, name, detail }, i) => <div key={name} className="relative flex gap-3 rounded-xl bg-slate-50 p-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700"><Icon className="h-4 w-4" /></span><div><div className="text-xs font-bold text-slate-800">{i + 1}. {name}</div><div className="mt-0.5 text-[10px] text-slate-500">{detail}</div></div>
    </div>)}</div>
  </section>;
}
