import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ALL_STATION_DEMO_RECORDS } from '../../data/line1DemoData';
import { getDensityConfig } from '../../utils/densityUtils';

const TOOLTIP_STYLE = {
  backgroundColor: '#0b1324',
  border: '1px solid #1e293b',
  borderRadius: '10px',
  fontSize: '12px',
  color: '#f8fafc',
};

export default function AdminAnalytics({ station, coaches, frames = [] }) {
  const coachChartData = coaches.map((c) => ({
    name: `C${c.id}`,
    passengers: c.current_load,
    occupancy: c.occupancy_percentage,
    capacity: c.capacity,
    fill: getDensityConfig(c.density_status).hex,
  }));

  const densityCounts = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'].map((level) => ({
    name: level,
    value: coaches.filter((c) => c.density_status === level).length,
    color: getDensityConfig(level).hex,
  })).filter((d) => d.value > 0);

  const networkLineData = ALL_STATION_DEMO_RECORDS.map((rec) => {
    const total = rec.coaches.reduce((s, c) => s + c.current_load, 0);
    const avgOcc = Math.round((rec.coaches.reduce((s, c) => s + c.occupancy_percentage, 0) / rec.coaches.length) * 10) / 10;
    const shortName = rec.stationName.replace('Western Express Highway (WEH)', 'WEH').replace('Chakala (JB Nagar)', 'Chakala');
    return {
      station: shortName,
      totalPassengers: total,
      avgOccupancy: avgOcc,
      C1: rec.coaches[0].current_load,
      C2: rec.coaches[1].current_load,
      C3: rec.coaches[2].current_load,
      C4: rec.coaches[3].current_load,
      recommended: `C${rec.recommendation.coach_id}`,
      recOcc: rec.recommendation.occupancy_percentage,
    };
  });

  const processingDurations = frames
    .filter((f) => typeof f.processing_ms === 'number' && f.processing_ms > 0)
    .slice(0, 12)
    .map((f, i) => ({
      name: `#${i + 1} (${f.coach_id})`,
      ms: Math.round(f.processing_ms),
    }));

  return (
    <div className="space-y-6">
      {/* Station-specific header */}
      <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-4 text-xs text-slate-300">
        Showing station-level analytics for <strong className="text-sky-300">{station?.current}</strong> and network-wide comparison across all 12 Mumbai Metro Line 1 stations.
      </div>

      {/* Row 1: Coach-wise passenger count + Coach occupancy comparison + Density donut */}
      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard title="Coach-wise Passenger Count" subtitle={`Current station: ${station?.current}`}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={coachChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="passengers" name="Passengers" radius={[6, 6, 0, 0]}>
                {coachChartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Coach Occupancy Comparison (%)" subtitle={`Capacity benchmark: ${coaches[0]?.capacity || 100} per coach`}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={coachChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
              <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="occupancy" name="Occupancy %" fill="#38bdf8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Density Distribution" subtitle="Coaches by density threshold">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={densityCounts}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={4}
              >
                {densityCounts.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '11px', color: '#cbd5e1' }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 2: 12-station line chart + Grouped bar chart */}
      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard title="Passenger Variation Across All 12 Stations" subtitle="Total train passenger load (Ghatkopar → Versova)">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={networkLineData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="station" stroke="#94a3b8" fontSize={10} angle={-25} textAnchor="end" height={60} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Line
                type="monotone"
                dataKey="totalPassengers"
                name="Total Passengers"
                stroke="#38bdf8"
                strokeWidth={3}
                dot={{ r: 4, fill: '#38bdf8' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Coach-wise Crowd Distribution Across Stations" subtitle="C1–C4 passenger load comparison">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={networkLineData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="station" stroke="#94a3b8" fontSize={10} angle={-25} textAnchor="end" height={60} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="C1" fill="#38bdf8" />
              <Bar dataKey="C2" fill="#34d399" />
              <Bar dataKey="C3" fill="#fbbf24" />
              <Bar dataKey="C4" fill="#f87171" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 3: Recommended coach across stations + Processing duration + Detection confidence */}
      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard title="Recommended Coach Across Stations" subtitle="Lowest-occupancy coach per station">
          <div className="max-h-[250px] space-y-2 overflow-y-auto pr-1">
            {networkLineData.map((row) => (
              <div
                key={row.station}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0b1324] px-3 py-2 text-xs"
              >
                <span className="truncate font-semibold text-slate-200">{row.station}</span>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 font-black text-sky-300">
                    {row.recommended}
                  </span>
                  <span className="w-12 text-right font-mono text-slate-400">{row.recOcc}%</span>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard title="Analysis Processing Duration" subtitle="Measured backend inference duration (ms)">
          {processingDurations.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={processingDurations}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="ms" name="Duration (ms)" fill="#a78bfa" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
              No measured processing durations recorded yet. Run an image analysis in Vision Monitor or Image Gallery to record real timings.
            </div>
          )}
        </ChartCard>

        <ChartCard title="Detection Confidence Distribution" subtitle="Per-object confidence histogram">
          <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
            CONFIDENCE HISTOGRAM UNAVAILABLE — Snapshot vision estimates do not emit per-detection bounding-box confidence scores. Values are never fabricated.
          </div>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
      <div className="mb-4">
        <h3 className="text-sm font-black text-white">{title}</h3>
        <div className="text-[11px] text-slate-400">{subtitle}</div>
      </div>
      {children}
    </div>
  );
}
