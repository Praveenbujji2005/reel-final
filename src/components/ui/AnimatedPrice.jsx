'use client';

import { useEffect, useRef, useState } from 'react';

export function parsePriceParts(raw) {
  const str = String(raw ?? '').trim();
  const match = str.match(/^([^0-9]*)([\d,]+)(.*)$/);
  if (!match) {
    return {
      isNumeric: false,
      raw: str,
      prefix: '',
      numericValue: 0,
      suffix: '',
    };
  }
  const numericValue = parseInt(match[2].replace(/,/g, ''), 10);
  if (Number.isNaN(numericValue)) {
    return {
      isNumeric: false,
      raw: str,
      prefix: '',
      numericValue: 0,
      suffix: '',
    };
  }
  return {
    isNumeric: true,
    raw: str,
    prefix: match[1] || '',
    numericValue,
    suffix: match[3] || '',
  };
}

function formatPriceNumber(prefix, num, suffix) {
  return `${prefix}${Math.round(num).toLocaleString('en-IN')}${suffix}`;
}

export default function AnimatedPrice({
  value,
  initialFrom = null,
  duration = 800,
  className = '',
}) {
  const parsed = parsePriceParts(value);
  const [displayText, setDisplayText] = useState(parsed.raw);
  const elRef = useRef(null);
  const rafRef = useRef(null);
  const currentNumRef = useRef(null);
  const hasStartedOnceRef = useRef(false);

  useEffect(() => {
    const cancelAnim = () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    if (!parsed.isNumeric) {
      cancelAnim();
      currentNumRef.current = null;
      setDisplayText(parsed.raw);
      return cancelAnim;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      cancelAnim();
      currentNumRef.current = parsed.numericValue;
      hasStartedOnceRef.current = true;
      setDisplayText(parsed.raw);
      return cancelAnim;
    }

    const startAnimation = (fromVal, toVal) => {
      cancelAnim();
      if (fromVal === toVal) {
        currentNumRef.current = toVal;
        setDisplayText(parsed.raw);
        return;
      }

      const startTime = performance.now();
      const diff = toVal - fromVal;

      const tick = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        const current = fromVal + diff * eased;
        currentNumRef.current = current;

        if (progress < 1) {
          setDisplayText(formatPriceNumber(parsed.prefix, current, parsed.suffix));
          rafRef.current = requestAnimationFrame(tick);
        } else {
          currentNumRef.current = toVal;
          setDisplayText(parsed.raw);
          rafRef.current = null;
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    };

    if (hasStartedOnceRef.current) {
      const fromVal =
        currentNumRef.current !== null ? currentNumRef.current : 0;
      startAnimation(fromVal, parsed.numericValue);
      return cancelAnim;
    }

    const fromParsed =
      initialFrom !== null && initialFrom !== undefined
        ? parsePriceParts(initialFrom)
        : null;
    const initialStart = fromParsed?.isNumeric ? fromParsed.numericValue : 0;

    if (fromParsed?.isNumeric && initialStart !== parsed.numericValue) {
      hasStartedOnceRef.current = true;
      currentNumRef.current = initialStart;
      setDisplayText(formatPriceNumber(parsed.prefix, initialStart, parsed.suffix));
      startAnimation(initialStart, parsed.numericValue);
      return cancelAnim;
    }

    currentNumRef.current = initialStart;
    setDisplayText(formatPriceNumber(parsed.prefix, initialStart, parsed.suffix));

    const el = elRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      hasStartedOnceRef.current = true;
      startAnimation(initialStart, parsed.numericValue);
      return cancelAnim;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          hasStartedOnceRef.current = true;
          startAnimation(initialStart, parsed.numericValue);
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      cancelAnim();
    };
  }, [parsed.raw, parsed.isNumeric, parsed.numericValue, parsed.prefix, parsed.suffix, initialFrom, duration]);

  return (
    <span ref={elRef} className={`tabular-nums ${className}`}>
      {displayText}
    </span>
  );
}
