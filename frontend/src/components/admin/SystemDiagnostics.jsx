import { Activity, Database, Server, ShieldCheck } from 'lucide-react';
import { mapVisionStatus, sanitizeProviderText } from '../../services/visionService';

export default function SystemDiagnostics({ health, engineStatus, frames = [], offline }) {
  const statusInfo = mapVisionStatus(engineStatus?.status || 'not_tested');
  const cache = engineStatus?.cache || {};
  const totalRequests = (engineStatus?.success_count || 0) + (engineStatus?.failure_count || 0);
  const recentErrors = frames
    .filter((f) => f.status === 'FAILED' && f.error)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DiagCard
          icon={Server}
          label="Flask Backend"
          value={offline ? 'OFFLINE' : health?.status === 'ok' ? 'ONLINE' : 'CHECKING'}
          sub={health?.line || 'Mumbai Metro Line 1'}
        />
        <DiagCard
          icon={ShieldCheck}
          label="Vision Service Config"
          value={engineStatus?.configured ? 'CONFIGURED' : 'NOT CONFIGURED'}
          sub="Credentials stored server-side only"
        />
        <DiagCard
          icon={Activity}
          label="Last Connection Test"
          value={statusInfo.label}
          sub={
            engineStatus?.last_response_ms != null
              ? `${engineStatus.last_response_ms} ms response`
              : 'No test recorded'
          }
        />
        <DiagCard
          icon={Database}
          label="Image Cache Status"
          value={`${cache.cached_unique_images ?? 0} Cached Assets`}
          sub={`${cache.total_frames ?? frames.length} total frame records`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
          <h3 className="text-sm font-black text-white">API Request & Rate-Limit Counters</h3>
          <div className="mt-4 space-y-2.5 text-xs">
            <Row label="Total Recorded Requests" value={totalRequests} />
            <Row label="Successful Analyses" value={engineStatus?.success_count ?? 0} tone="text-emerald-300" />
            <Row label="Failed Analyses" value={engineStatus?.failure_count ?? 0} tone="text-rose-300" />
            <Row
              label="Rate-Limit Status"
              value={statusInfo.code === 'RATE LIMITED' ? 'RATE LIMITED (Auto-retry paused)' : 'NORMAL'}
              tone={statusInfo.code === 'RATE LIMITED' ? 'text-amber-300' : 'text-emerald-300'}
            />
            <Row
              label="Last Success"
              value={engineStatus?.last_success_at ? new Date(engineStatus.last_success_at).toLocaleString() : 'None'}
            />
            <Row
              label="Last Failure"
              value={engineStatus?.last_failure_at ? new Date(engineStatus.last_failure_at).toLocaleString() : 'None'}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
          <h3 className="text-sm font-black text-white">Recent Service Errors</h3>
          {engineStatus?.latest_error && (
            <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              <strong>Latest:</strong> {sanitizeProviderText(engineStatus.latest_error)}
            </div>
          )}
          {recentErrors.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
              No failed frame analysis errors recorded.
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {recentErrors.map((f) => (
                <li
                  key={f.frame_id}
                  className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-200"
                >
                  <div className="font-bold">
                    {f.filename} ({f.coach_id})
                  </div>
                  <div className="text-[11px] text-rose-300/80">{sanitizeProviderText(f.error)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function DiagCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-4">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <Icon className="h-3.5 w-3.5 text-sky-400" />
        {label}
      </div>
      <div className="mt-2 text-lg font-black text-white">{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-400">{sub}</div>
    </div>
  );
}

function Row({ label, value, tone = 'text-white' }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
      <span className="text-slate-400">{label}</span>
      <span className={`font-bold ${tone}`}>{value}</span>
    </div>
  );
}
