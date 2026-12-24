import { useEffect, useState } from 'react';

/** Lightweight per-button countdown hook (seconds remaining). */
export function useCooldown(): {
  remainingFor: (key: string) => number;
  startCooldown: (key: string, seconds: number) => void;
} {
  const [ends, setEnds] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Date.now());

  const hasActive = Object.values(ends).some((ts) => ts > now);

  useEffect(() => {
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasActive]);

  return {
    remainingFor: (key: string) => {
      const end = ends[key] ?? 0;
      return Math.max(0, Math.ceil((end - now) / 1000));
    },
    startCooldown: (key: string, seconds: number) => {
      const target = Date.now() + seconds * 1000;
      setNow(Date.now());
      setEnds((prev) => ({ ...prev, [key]: target }));
    },
  };
}
