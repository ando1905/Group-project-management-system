import { useEffect, useRef } from 'react';

/**
 * Automatically calls `onRefresh` when the browser tab becomes visible again,
 * throttled to avoid redundant requests if the user switches tabs rapidly.
 */
export function useAutoRefresh(onRefresh: () => void | Promise<void>, minIntervalMs = 5000) {
  const lastRunRef = useRef<number>(Date.now());

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastRunRef.current < minIntervalMs) return;
      lastRunRef.current = now;
      void onRefresh();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [onRefresh, minIntervalMs]);
}
