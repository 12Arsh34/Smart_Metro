import { useCallback, useEffect, useRef, useState } from 'react';
import { getHealth, getSimulationState, getVisionState } from '../services/api';

/**
 * Shared metro state hook for both Admin and User dashboards.
 * Polls lightweight state endpoints every 6 seconds without ever triggering external vision analysis.
 */
export default function useMetroState(intervalMs = 6000) {
  const [systemState, setSystemState] = useState(null);
  const [visionState, setVisionState] = useState(null);
  const [health, setHealth] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const [sim, vis, h] = await Promise.all([
        getSimulationState(),
        getVisionState().catch(() => null),
        getHealth().catch(() => null),
      ]);
      setSystemState(sim);
      if (vis) setVisionState(vis);
      if (h) setHealth(h);
      setOffline(false);
      setError('');
    } catch (err) {
      setOffline(true);
      setError(err?.message || 'Unable to reach SmartMetro backend.');
    } finally {
      busy.current = false;
      setIsLoading(false);
    }
  }, []);

  const runStationAction = useCallback(async (action, label) => {
    setIsLoading(true);
    setError('');
    setStatusMessage(label);
    try {
      const data = await action();
      setSystemState(data);
      setStatusMessage(data?.message || '');
      return data;
    } catch (err) {
      setError(err?.message || 'Could not update the Line 1 monitoring position.');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, intervalMs);
    return () => clearInterval(id);
  }, [refresh, intervalMs]);

  return {
    systemState,
    visionState,
    health,
    isLoading,
    offline,
    error,
    statusMessage,
    refresh,
    runStationAction,
  };
}
