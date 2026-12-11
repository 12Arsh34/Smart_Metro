import { Bell, CheckCircle2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getDensityConfig } from '../../utils/densityUtils';

export default function CrowdAdvisory({ coaches, alerts = [], station }) {
  const chartData = coaches.map((c) => ({
    coach: `Coach C${c.id}`,
    occupancy: c.occupancy_percentage,
    fill: getDensityConfig(c.density_status).hex,
  }));

  const passengerAlerts = alerts.filter((a) => a.type === 'critical' || a.type === 'warning').slice(0, 4);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section id="crowd" className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-700">
          Crowd Information
        </div>
        <h2 className="mt-1 text-lg font-black text-slate-900">
          Coach Occupancy at {station?.current || 'Current Station'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">Lower bars indicate more comfortable boarding space.</p>

        <div className="mt-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="coach" stroke="#64748b" fontSize={12} />
              <YAxis domain={[0, 100]} unit="%" stroke="#64748b" fontSize={12} />
              <Tooltip />
              <Bar dataKey="occupancy" name="Occupancy %" radius={[8, 8, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.coach} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section id="advisories" className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-blue-700">
          <Bell className="h-4 w-4" />
          <span className="text-[11px] font-black uppercase tracking-[0.2em]">Travel Advisories</span>
        </div>
        <h2 className="mt-1 text-lg font-black text-slate-900">Passenger Crowd Notices</h2>

        {passengerAlerts.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {passengerAlerts.map((a) => (
              <li
                key={a.id}
                className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                  a.type === 'critical'
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {a.message}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>No high or critical crowd advisories at {station?.current || 'this station'}.</span>
          </div>
        )}
      </section>
    </div>
  );
}
