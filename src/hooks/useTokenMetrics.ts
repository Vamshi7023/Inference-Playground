import { useCallback, useRef } from 'react';

/**
 * Token metrics state — tracks token count, throughput, and elapsed time.
 */
export interface TokenMetrics {
  tokenCount: number;
  tokensPerSecond: number;
  elapsedTime: number;
}

export const INITIAL_TOKEN_METRICS: TokenMetrics = {
  tokenCount: 0,
  tokensPerSecond: 0,
  elapsedTime: 0,
};

export function useTokenMetrics() {
  const startTimeRef = useRef<number>(0);
  const tokenCountRef = useRef<number>(0);
  const metricsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /** Stop the smooth-update interval */
  const clearInterval_ = useCallback(() => {
    if (metricsIntervalRef.current) {
      clearInterval(metricsIntervalRef.current);
      metricsIntervalRef.current = null;
    }
  }, []); 

  /** Reset all metrics to zero */
  const reset = useCallback(() => {
    clearInterval_();
    startTimeRef.current = 0;
    tokenCountRef.current = 0;
  }, [clearInterval_]);

  /** Mark the start of a new streaming session. Returns the start timestamp. */
  const start = useCallback((): number => {
    clearInterval_();
    const now = performance.now();
    startTimeRef.current = now;
    tokenCountRef.current = 0;
    return now;
  }, [clearInterval_]);

  /**
   * Record one new token arrival.
   * Returns the current metrics snapshot (tokenCount, tps, elapsed).
   */
  const recordToken = useCallback((): TokenMetrics => {
    tokenCountRef.current++;
    const elapsed = (performance.now() - startTimeRef.current) / 1000;
    const tps = elapsed > 0 ? tokenCountRef.current / elapsed : 0;
    return {
      tokenCount: tokenCountRef.current,
      tokensPerSecond: tps,
      elapsedTime: elapsed,
    };
  }, []);

  
  const startSmoothUpdates = useCallback(
    (onTick: (metrics: TokenMetrics) => void, signal: AbortSignal, intervalMs = 100) => {
      clearInterval_();
      metricsIntervalRef.current = setInterval(() => {
        if (signal.aborted) return;
        const elapsed = (performance.now() - startTimeRef.current) / 1000;
        const count = tokenCountRef.current;
        onTick({
          tokenCount: count,
          tokensPerSecond: elapsed > 0 ? count / elapsed : 0,
          elapsedTime: elapsed,
        });
      }, intervalMs);
    },
    [clearInterval_]
  );

  
  const finalize = useCallback((): TokenMetrics => {
    clearInterval_();
    const elapsed = (performance.now() - startTimeRef.current) / 1000;
    const count = tokenCountRef.current;
    return {
      tokenCount: count,
      tokensPerSecond: elapsed > 0 ? count / elapsed : 0,
      elapsedTime: elapsed,
    };
  }, [clearInterval_]);

  /** Get elapsed time since start (useful for stop/abort). */
  const getElapsed = useCallback((): number => {
    return (performance.now() - startTimeRef.current) / 1000;
  }, []);

  return {
    start,
    recordToken,
    startSmoothUpdates,
    finalize,
    reset,
    getElapsed,
    clearInterval: clearInterval_,
  };
}
