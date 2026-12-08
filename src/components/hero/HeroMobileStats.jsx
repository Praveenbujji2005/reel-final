'use client';

import React, { useState, useEffect, useRef } from 'react';

function MobileStatItem({ value, label, hasStar = false }) {
  const [displayValue, setDisplayValue] = useState(value);
  const itemRef = useRef(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplayValue(value);
      return;
    }

    const str = String(value).trim();
    const hasPlus = str.endsWith('+');
    const cleaned = str.replace(/[^\d.]/g, '');
    const isFloat = cleaned.includes('.');
    const targetNumber = parseFloat(cleaned);

    if (isNaN(targetNumber) || hasAnimatedRef.current) {
      setDisplayValue(value);
      return;
    }

    let animationFrameId;

    const startCountUp = () => {
      if (hasAnimatedRef.current) return;
      hasAnimatedRef.current = true;
      setDisplayValue(isFloat ? '0.0' : hasPlus ? '0+' : '0');

      const duration = 1200;
      const startTime = performance.now();

      const updateCounter = (currentTime) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        const currentVal = targetNumber * ease;

        if (progress < 1) {
          if (isFloat) {
            setDisplayValue(currentVal.toFixed(1) + (hasPlus ? '+' : ''));
          } else {
            setDisplayValue(Math.floor(currentVal).toLocaleString('en-US') + (hasPlus ? '+' : ''));
          }
          animationFrameId = requestAnimationFrame(updateCounter);
        } else {
          setDisplayValue(value);
        }
      };

      animationFrameId = requestAnimationFrame(updateCounter);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          startCountUp();
        }
      },
      { threshold: 0.15 }
    );

    if (itemRef.current) observer.observe(itemRef.current);

    return () => {
      observer.disconnect();
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [value]);

  return (
    <div ref={itemRef} className="flex flex-col items-center">
      <div className="flex items-center justify-center gap-1 leading-none">
        <span className="text-[20px] xs:text-[23px] sm:text-[28px] font-black tracking-tight text-white leading-none tabular-nums">
          {displayValue}
        </span>
        {hasStar && (
          <span className="text-[#FF7A33] text-[17px] xs:text-[19px] sm:text-[22px] leading-none drop-shadow-[0_0_10px_rgba(255,122,51,0.65)] select-none">
            ★
          </span>
        )}
      </div>
      <span className="text-white/70 text-[11px] xs:text-[12px] sm:text-[13px] mt-1.5 font-medium tracking-tight text-center leading-tight">
        {label}
      </span>
    </div>
  );
}

export default function HeroMobileStats() {
  return (
    <div className="hero-animate-7 w-full border-t border-white/10 pt-8 mt-2">
      <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center max-w-md mx-auto">
        <MobileStatItem value="10,000+" label="Reels Delivered" />
        <MobileStatItem value="12,000+" label="Booking Done" />
        <MobileStatItem value="4.8" label="Average Rating" hasStar={true} />
      </div>

      <div className="relative w-48 mx-auto mt-6 h-[2px] overflow-hidden rounded-full bg-white/5">
        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-[#FF7A33] to-transparent animate-stat-line-sweep" />
      </div>
    </div>
  );
}
