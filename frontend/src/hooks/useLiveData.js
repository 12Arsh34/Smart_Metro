import { useCallback, useEffect, useRef, useState } from 'react';
import { getEvaluation, getVisionState, getHealth } from '../services/api';

/**
 * Polls the backend's vision endpoints so the dashboard follows the edge node in real time.
 * The frontend reads the latest validated image telemetry and ground-truth metrics.
 * Failures keep the last good data and surface a flag instead of throwing.
 */
export default function useLiveData(intervalMs = 5000, isAdmin = false) {
  const [vision, setVision] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [offline, setOffline] = useState(false);
  const [health, setHealth] = useState(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const visionPromise = getVisionState();
      const healthPromise = getHealth();
      const evaluationPromise = isAdmin ? getEvaluation() : Promise.resolve(null);
      const [v, e, h] = await Promise.all([visionPromise, evaluationPromise, healthPromise]);
      setVision(v);
      setEvaluation(e);
      setHealth(h);
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      busy.current = false;
    }
  }, [isAdmin]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, intervalMs);
    return () => clearInterval(id);
  }, [refresh, intervalMs]);

  return { vision, evaluation, health, offline, refresh };
}
