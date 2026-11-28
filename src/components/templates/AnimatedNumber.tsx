import React, { useEffect, useState } from 'react';
import { easeOutCount } from '@/lib/countEasing';

interface AnimatedNumberProps {
  value: number;
  animated?: boolean;
  duration?: number;
}

/** Counts from 0 to `value`, accelerating fast at first and slowing near the end. */
export function AnimatedNumber({
  value,
  animated = true,
  duration = 1400,
}: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState(animated ? 0 : value);

  useEffect(() => {
    if (!animated) {
      setDisplayValue(value);
      return;
    }

    let startTime: number | null = null;
    let animId = 0;

    const step = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setDisplayValue(Math.round(value * easeOutCount(progress)));

      if (progress < 1) {
        animId = requestAnimationFrame(step);
      }
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [value, animated, duration]);

  return <>{displayValue.toLocaleString()}</>;
}
