import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Manages the automated 12-station Line 1 demonstration journey.
 * Uses prepared station data only; never triggers external vision API calls.
 */
export default function useDemoJourney({ station, onNext, onReset, intervalMs = 5000 }) {
  const [journeyState, setJourneyState] = useState('idle'); // 'idle' | 'running' | 'paused'
  const [intervalSeconds, setIntervalSeconds] = useState(Math.round(intervalMs / 1000));
  const atFinal = !!station?.at_final_station;
  const onNextRef = useRef(onNext);
  onNextRef.current = onNext;

  useEffect(() => {
    if (journeyState !== 'running') return undefined;
    if (atFinal) {
      setJourneyState('idle');
      return undefined;
    }
    const timer = setInterval(() => {
      onNextRef.current?.();
    }, Math.max(2000, intervalSeconds * 1000));
    return () => clearInterval(timer);
  }, [journeyState, atFinal, intervalSeconds]);

  const start = useCallback(async () => {
    if (atFinal && onReset) {
      await onReset();
    }
    setJourneyState('running');
  }, [atFinal, onReset]);

  const pause = useCallback(() => {
    setJourneyState((prev) => (prev === 'running' ? 'paused' : prev));
  }, []);

  const resume = useCallback(() => {
    setJourneyState((prev) => (prev === 'paused' ? 'running' : prev));
  }, []);

  const stop = useCallback(() => {
    setJourneyState('idle');
  }, []);

  return {
    journeyState,
    isRunning: journeyState === 'running',
    isPaused: journeyState === 'paused',
    intervalSeconds,
    setIntervalSeconds,
    start,
    pause,
    resume,
    stop,
  };
}
