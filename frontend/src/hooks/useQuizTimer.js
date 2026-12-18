import { useEffect, useRef, useState } from 'react';
import { parseUtcDate } from '../utils/formatters';

/**
 * Synchronized quiz countdown + elapsed timer.
 * Uses server `startedAt` timestamp so refreshed or resumed attempts stay accurate.
 */
export function useQuizTimer({ timeLimitSeconds, startedAt, active = true, onExpire }) {
  const isTimed = Boolean(timeLimitSeconds && timeLimitSeconds > 0);
  const expiredTriggeredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const computeClock = () => {
    const startDate = parseUtcDate(startedAt);
    const startMs = startDate ? startDate.getTime() : Date.now();
    const elapsed = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
    const remaining = isTimed ? Math.max(0, timeLimitSeconds - elapsed) : 0;
    return { elapsed, remaining };
  };

  const [clock, setClock] = useState(computeClock);

  useEffect(() => {
    expiredTriggeredRef.current = false;
    setClock(computeClock());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLimitSeconds, startedAt]);

  useEffect(() => {
    if (!active) return undefined;

    const tick = () => {
      const next = computeClock();
      setClock(next);
      if (isTimed && next.remaining <= 0 && !expiredTriggeredRef.current) {
        expiredTriggeredRef.current = true;
        onExpireRef.current?.();
      }
    };

    tick();
    const intervalId = setInterval(tick, 1000);
    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, isTimed, timeLimitSeconds, startedAt]);

  const progressPct = isTimed && timeLimitSeconds > 0
    ? Math.max(0, Math.min(100, (clock.remaining / timeLimitSeconds) * 100))
    : 100;

  return {
    isTimed,
    elapsedSeconds: clock.elapsed,
    remainingSeconds: clock.remaining,
    progressPct,
    isUrgent: isTimed && clock.remaining <= 60,
    isCritical: isTimed && clock.remaining <= 15,
  };
}
