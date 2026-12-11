import CoachCard from '../coaches/CoachCard';
import RecommendedCoach from '../coaches/RecommendedCoach';

export default function CoachAvailability({ coaches, recommendation, isSampleFallback }) {
  return (
    <section id="coaches" className="scroll-mt-20 space-y-6">
      <div>
        <div className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-700">
          Boarding Guidance
        </div>
        <h2 className="mt-1 text-2xl font-black text-slate-900">Coach Availability (C1 – C4)</h2>
        <p className="mt-1 text-sm text-slate-500">
          Estimated passenger count, occupancy percentage, and remaining space per coach.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {coaches.map((coach) => (
          <CoachCard
            key={coach.id}
            coach={coach}
            theme="light"
            recommended={Number(recommendation?.coach_id) === Number(coach.id)}
          />
        ))}
      </div>

      <RecommendedCoach
        recommendation={recommendation}
        theme="light"
        isSampleFallback={isSampleFallback}
      />
    </section>
  );
}
