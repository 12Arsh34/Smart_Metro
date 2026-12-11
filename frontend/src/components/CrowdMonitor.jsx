import { AlertCircle, CheckCircle, Info, TrendingUp } from 'lucide-react';

const style = {
  CRITICAL: ['Critical', 'border-red-200 bg-red-50 text-red-700'],
  HIGH: ['High density', 'border-orange-200 bg-orange-50 text-orange-700'],
};

export default function CrowdMonitor({ coaches = [], recommendation, station }) {
  const measured = coaches.filter((coach) => coach.source === 'vision' && coach.vision?.live);
  const alerts = measured.filter((coach) => style[coach.density_status]).map((coach) => ({
    key: `density-${coach.id}`,
    title: style[coach.density_status][0],
    detail: `Coach ${coach.id}: ${coach.occupancy_percentage}% estimated occupancy at ${station.current}.`,
    className: style[coach.density_status][1],
    Icon: coach.density_status === 'CRITICAL' ? AlertCircle : TrendingUp,
  }));
  if (recommendation?.coach_id != null) {
    alerts.push({ key: 'recommendation', title: 'Coach recommendation',
      detail: recommendation.explanation || `Coach ${recommendation.coach_id} has the lowest measured crowd level among available coaches.`,
      className: 'border-emerald-200 bg-emerald-50 text-emerald-700', Icon: CheckCircle });
  }
  if (!alerts.length) alerts.push({ key: 'unavailable', title: 'No current crowd alerts',
    detail: measured.length ? 'No high or critical density alert is present in the current estimates.' : 'Alerts will appear when fresh, validated image analysis is available.',
    className: 'border-slate-200 bg-slate-50 text-slate-600', Icon: Info });

  return <section className="card p-5">
    <div className="section-label">Crowd monitor</div>
    <h2 className="section-title mb-4">Current alerts and recommendations</h2>
    <div className="space-y-2">{alerts.map(({ key, title, detail, className, Icon }) => <div key={key} className={`flex gap-3 rounded-lg border p-3 ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div><div className="text-xs font-bold">{title}</div><div className="mt-1 text-xs">{detail}</div></div>
    </div>)}</div>
  </section>;
}
