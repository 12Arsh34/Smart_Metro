import { getStationImageAsset } from './stationImageMapping';

export const COACH_CAPACITY = 100;

export const LINE1_STATIONS = [
  'Ghatkopar',
  'Jagruti Nagar',
  'Asalpha',
  'Saki Naka',
  'Marol Naka',
  'Airport Road',
  'Chakala (JB Nagar)',
  'Western Express Highway (WEH)',
  'Andheri',
  'Azad Nagar',
  'D.N. Nagar',
  'Versova',
];

/**
 * Deterministic prepared sample passenger counts for Mumbai Metro Line 1.
 * Illustrative synthetic values only (capacity = 100 per coach).
 */
const STATION_COACH_COUNTS = {
  Ghatkopar: [32, 24, 41, 55],
  'Jagruti Nagar': [38, 46, 29, 61],
  Asalpha: [44, 35, 53, 68],
  'Saki Naka': [57, 62, 46, 74],
  'Marol Naka': [49, 58, 42, 70],
  'Airport Road': [36, 30, 47, 59],
  'Chakala (JB Nagar)': [61, 52, 69, 81],
  'Western Express Highway (WEH)': [55, 43, 64, 76],
  Andheri: [72, 65, 78, 88],
  'Azad Nagar': [48, 39, 56, 67],
  'D.N. Nagar': [42, 34, 50, 63],
  Versova: [31, 26, 38, 51],
};

const DEMO_TIMESTAMP = '2026-12-11T18:00:00Z';

export function classifyDensity(occupancyPercentage) {
  if (occupancyPercentage <= 40) return 'LOW';
  if (occupancyPercentage <= 65) return 'MODERATE';
  if (occupancyPercentage <= 85) return 'HIGH';
  return 'CRITICAL';
}

export function recommendFromCoaches(coaches) {
  if (!coaches || coaches.length === 0) return null;
  const best = coaches.reduce((minCoach, candidate) =>
    candidate.occupancy_percentage < minCoach.occupancy_percentage ? candidate : minCoach
  );
  return {
    coach_id: best.id,
    occupancy_percentage: best.occupancy_percentage,
    available_capacity: best.available_capacity,
    density_status: best.density_status,
    reason: `Coach C${best.id} has the lowest estimated occupancy (${best.occupancy_percentage}%) with ${best.available_capacity} capacity available.`,
  };
}

function buildDemoCoaches(stationName, previousStationName) {
  const counts = STATION_COACH_COUNTS[stationName] || [32, 24, 41, 55];
  const prevCounts = previousStationName ? STATION_COACH_COUNTS[previousStationName] : null;
  return counts.map((count, idx) => {
    const id = idx + 1;
    const occupancy = Math.round((count / COACH_CAPACITY) * 1000) / 10;
    const available = Math.max(0, COACH_CAPACITY - count);
    const density = classifyDensity(occupancy);
    const movement = prevCounts ? count - prevCounts[idx] : 0;
    return {
      id,
      coach_id: `C${id}`,
      current_load: count,
      capacity: COACH_CAPACITY,
      occupancy_percentage: occupancy,
      available_capacity: available,
      density_status: density,
      movement,
      unit: 'people',
      source: 'sample_demo',
      seated_people: null,
      standing_people: null,
      unknown_people: null,
      vision: {
        live: false,
        sample: true,
        timestamp: DEMO_TIMESTAMP,
      },
    };
  });
}

function buildDemoAlerts(stationName, coaches) {
  const alerts = [];
  for (const coach of coaches) {
    if (coach.density_status === 'CRITICAL') {
      alerts.push({
        id: `demo-${stationName}-C${coach.id}-critical`,
        type: 'critical',
        coach_id: `C${coach.id}`,
        station: stationName,
        timestamp: DEMO_TIMESTAMP,
        message: `Coach C${coach.id} at ${stationName} is at CRITICAL crowd level (${coach.occupancy_percentage}% estimated occupancy).`,
      });
    } else if (coach.density_status === 'HIGH') {
      alerts.push({
        id: `demo-${stationName}-C${coach.id}-warning`,
        type: 'warning',
        coach_id: `C${coach.id}`,
        station: stationName,
        timestamp: DEMO_TIMESTAMP,
        message: `Coach C${coach.id} at ${stationName} has HIGH crowd density (${coach.occupancy_percentage}% estimated occupancy).`,
      });
    }
  }
  return alerts;
}

export function buildDemoStationRecord(stationName, direction = 'GHATKOPAR_TO_VERSOVA') {
  const idx = Math.max(0, LINE1_STATIONS.indexOf(stationName));
  const step = direction === 'VERSOVA_TO_GHATKOPAR' ? -1 : 1;
  const prevIdx = idx - step;
  const nextIdx = idx + step;
  const previousStation = prevIdx >= 0 && prevIdx < LINE1_STATIONS.length ? LINE1_STATIONS[prevIdx] : null;
  const nextStation = nextIdx >= 0 && nextIdx < LINE1_STATIONS.length ? LINE1_STATIONS[nextIdx] : null;
  const coaches = buildDemoCoaches(LINE1_STATIONS[idx], previousStation);
  const recommendation = recommendFromCoaches(coaches);
  const imageAsset = getStationImageAsset(LINE1_STATIONS[idx]);
  const alerts = buildDemoAlerts(LINE1_STATIONS[idx], coaches);

  return {
    stationId: `L1-S${String(idx + 1).padStart(2, '0')}`,
    stationName: LINE1_STATIONS[idx],
    stationNumber: idx + 1,
    previousStation,
    nextStation,
    imageId: imageAsset.imageId,
    imageAsset,
    coaches,
    recommendation,
    alerts,
    dataSource: 'SAMPLE DATA',
    analysisAvailable: false,
    timestamp: DEMO_TIMESTAMP,
  };
}

export const ALL_STATION_DEMO_RECORDS = LINE1_STATIONS.map((name) =>
  buildDemoStationRecord(name, 'GHATKOPAR_TO_VERSOVA')
);
