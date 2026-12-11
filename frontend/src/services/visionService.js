import { buildDemoStationRecord, recommendFromCoaches } from '../data/line1DemoData';
import { getStationImageAsset } from '../data/stationImageMapping';

/**
 * Provider-neutral presentation adapter for Vision Analysis responses.
 * Maps backend statuses and messages without exposing provider or model names.
 */

const STATUS_MAP = {
  not_configured: {
    code: 'NOT CONFIGURED',
    label: 'NOT CONFIGURED',
    description: 'Vision service credentials are not configured on the backend.',
    tone: 'amber',
  },
  connected: {
    code: 'CONNECTED',
    label: 'CONNECTED',
    description: 'Analysis Service Available',
    tone: 'emerald',
  },
  authentication_failed: {
    code: 'AUTHENTICATION FAILED',
    label: 'AUTHENTICATION FAILED',
    description: 'Backend rejected the configured vision service credentials.',
    tone: 'rose',
  },
  model_unavailable: {
    code: 'MODEL UNAVAILABLE',
    label: 'MODEL UNAVAILABLE',
    description: 'Configured vision engine is currently unavailable.',
    tone: 'rose',
  },
  rate_limited: {
    code: 'RATE LIMITED',
    label: 'RATE LIMITED',
    description: 'Rate limit reached. Automatic retries are paused; retry manually later.',
    tone: 'amber',
  },
  api_error: {
    code: 'SERVICE ERROR',
    label: 'SERVICE ERROR',
    description: 'Analysis Service Error',
    tone: 'rose',
  },
  not_tested: {
    code: 'NOT TESTED',
    label: 'NOT TESTED',
    description: 'Run an administrator connection test to verify service availability.',
    tone: 'slate',
  },
};

export function sanitizeProviderText(text) {
  if (!text) return '';
  return String(text)
    .replace(/groq\s*vision/gi, 'Computer Vision Analysis')
    .replace(/groq\s*api/gi, 'Vision Analysis Service')
    .replace(/groq/gi, 'Vision Analysis Service')
    .replace(/qwen(?:\/[^\s,;)]+)?/gi, 'Vision Engine')
    .replace(/llama(?:[-/][^\s,;)]+)?/gi, 'Vision Engine');
}

export function mapVisionStatus(rawStatus) {
  const key = String(rawStatus || 'not_tested').toLowerCase();
  return STATUS_MAP[key] || STATUS_MAP.api_error;
}

export function mapDataSourceLabel(dataSource) {
  const mode = String(dataSource?.mode || '').toLowerCase();
  const status = String(dataSource?.status || '').toLowerCase();
  if (mode === 'sample_demo' || status === 'sample_demo') {
    return { mode: 'SAMPLE DATA', status: 'PREPARED DEMONSTRATION' };
  }
  if (mode === 'simulation') {
    return { mode: 'DEVELOPMENT FIXTURE', status: 'SIMULATION MODE' };
  }
  if (status === 'live') {
    return { mode: 'COMPUTER VISION', status: 'ANALYSIS SERVICE AVAILABLE' };
  }
  if (status === 'stale') {
    return { mode: 'COMPUTER VISION', status: 'ANALYSIS DATA STALE' };
  }
  return { mode: 'COMPUTER VISION', status: 'WAITING FOR IMAGE ANALYSIS' };
}

/**
 * Selects the active metro dataset for the current station.
 * Prefers valid backend vision results when available (unless admin explicitly selects sample mode),
 * and falls back cleanly to the deterministic 12-station demonstration dataset.
 */
export function selectActiveMetroData({ systemState, visionState, dataMode = 'auto' }) {
  const station = systemState?.station;
  const stationName = station?.current || 'Ghatkopar';
  const direction = station?.direction || 'GHATKOPAR_TO_VERSOVA';
  const demoRecord = buildDemoStationRecord(stationName, direction);
  const imageAsset = getStationImageAsset(stationName);

  const backendCoaches = systemState?.coaches || [];
  const validBackendVision = backendCoaches.filter(
    (c) => c.source === 'vision' && Number.isFinite(c.occupancy_percentage)
  );
  const hasLiveBackend = validBackendVision.some((c) => c.vision?.live);

  const useBackend =
    dataMode === 'vision' ||
    (dataMode === 'auto' && validBackendVision.length > 0 && hasLiveBackend);

  if (useBackend && validBackendVision.length > 0) {
    const recommendation =
      systemState?.recommendation && systemState.recommendation.coach_id
        ? systemState.recommendation
        : recommendFromCoaches(validBackendVision);

    return {
      isSampleFallback: false,
      dataSourceBadge: hasLiveBackend ? 'LIVE VISION ANALYSIS' : 'CACHED VISION ANALYSIS',
      coaches: validBackendVision,
      recommendation,
      alerts: visionState?.alerts || [],
      stationImage: imageAsset,
      lastUpdated:
        validBackendVision
          .map((c) => c.vision?.timestamp)
          .filter(Boolean)
          .sort()
          .at(-1) || null,
    };
  }

  return {
    isSampleFallback: true,
    dataSourceBadge: 'SAMPLE DATA',
    coaches: demoRecord.coaches,
    recommendation: demoRecord.recommendation,
    alerts: demoRecord.alerts,
    stationImage: imageAsset,
    lastUpdated: demoRecord.timestamp,
  };
}
