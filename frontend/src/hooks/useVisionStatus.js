import { useCallback, useEffect, useState } from 'react';
import {
  getCameraStatus,
  getEvaluation,
  getRecentFrames,
  getStoredDemoImages,
  getVisionEngineStatus,
} from '../services/api';

/**
 * Admin-only hook for vision service status, stored images, frames, camera, and evaluation.
 * Loads on page entry and refreshes only on explicit admin actions (never on station changes).
 */
export default function useVisionStatus(isAdmin = false) {
  const [engineStatus, setEngineStatus] = useState(null);
  const [cameraStatus, setCameraStatus] = useState(null);
  const [storedImages, setStoredImages] = useState([]);
  const [frames, setFrames] = useState([]);
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);

  const refreshAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [statusRes, camRes, storedRes, framesRes, evalRes] = await Promise.all([
        getVisionEngineStatus().catch(() => null),
        getCameraStatus().catch(() => null),
        getStoredDemoImages().catch(() => ({ items: [] })),
        getRecentFrames({ limit: 30 }).catch(() => ({ items: [] })),
        getEvaluation().catch(() => null),
      ]);
      if (statusRes) setEngineStatus(statusRes);
      if (camRes) setCameraStatus(camRes);
      setStoredImages(storedRes?.items || []);
      setFrames(framesRes?.items || []);
      if (evalRes) setEvaluation(evalRes);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) refreshAll();
  }, [isAdmin, refreshAll]);

  // Poll camera/processing status every 4s only while camera sampler is actively running
  useEffect(() => {
    if (!isAdmin || cameraStatus?.camera?.status !== 'running') return undefined;
    const id = setInterval(async () => {
      try {
        const [camRes, framesRes] = await Promise.all([
          getCameraStatus().catch(() => null),
          getRecentFrames({ limit: 30 }).catch(() => null),
        ]);
        if (camRes) setCameraStatus(camRes);
        if (framesRes?.items) setFrames(framesRes.items);
      } catch {
        // ignore transient polling error
      }
    }, 4000);
    return () => clearInterval(id);
  }, [isAdmin, cameraStatus?.camera?.status]);

  return {
    engineStatus,
    setEngineStatus,
    cameraStatus,
    storedImages,
    frames,
    evaluation,
    loading,
    refreshAll,
  };
}
