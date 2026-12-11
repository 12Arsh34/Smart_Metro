import { useMemo } from 'react';
import UserLayout from '../layouts/UserLayout';
import PassengerOverview from '../components/user/PassengerOverview';
import CoachAvailability from '../components/user/CoachAvailability';
import CrowdAdvisory from '../components/user/CrowdAdvisory';
import { selectActiveMetroData } from '../services/visionService';

export default function UserDashboard({ systemState, visionState, error, refresh }) {
  const station = systemState?.station;
  const activeData = useMemo(
    () => selectActiveMetroData({ systemState, visionState, dataMode: 'auto' }),
    [systemState, visionState]
  );

  return (
    <UserLayout>
      {error && (
        <div className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>Using prepared station information while reconnecting to backend.</span>
          <button
            type="button"
            onClick={refresh}
            className="rounded-lg bg-amber-200 px-3 py-1 font-bold hover:bg-amber-300"
          >
            Retry
          </button>
        </div>
      )}

      <PassengerOverview
        station={station}
        lastUpdated={activeData.lastUpdated}
        isSampleFallback={activeData.isSampleFallback}
      />

      <CoachAvailability
        coaches={activeData.coaches}
        recommendation={activeData.recommendation}
        isSampleFallback={activeData.isSampleFallback}
      />

      <CrowdAdvisory
        coaches={activeData.coaches}
        alerts={activeData.alerts}
        station={station}
      />
    </UserLayout>
  );
}
