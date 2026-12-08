'use client';

import React, { useCallback } from 'react';
import Icon from '@/components/ui/Icon';

export default function HeroBookCta() {
  const handleBookNow = useCallback((e) => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      e.preventDefault();
      window.location.href = '/contact';
      return;
    }
    e.preventDefault();
    const bookingEl = document.getElementById('booking') || document.getElementById('booking-form');
    if (bookingEl) {
      if (typeof window !== 'undefined' && window.lenis) {
        window.lenis.scrollTo(bookingEl, { offset: -60, duration: 1.2 });
      } else {
        bookingEl.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      window.location.href = '/contact';
    }
  }, []);

  return (
    <a
      href="#booking"
      onClick={handleBookNow}
      className="btn-orange-lux btn-shine-sweep group w-auto inline-flex items-center justify-center gap-2.5 px-12 py-4.5 rounded-full font-black text-base tracking-wider uppercase cursor-pointer select-none touch-manipulation min-h-[52px]"
      aria-label="Book reelXpress Now"
    >
      <span className="text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">BOOK NOW</span>
      <Icon name="arrow_forward" size={20} className="text-white transition-transform duration-200" />
    </a>
  );
}
