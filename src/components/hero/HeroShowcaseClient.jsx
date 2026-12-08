'use client';

import React, { useCallback } from 'react';
import dynamic from 'next/dynamic';

const PortfolioCarousel = dynamic(() => import('../sections/PortfolioCarousel'), {
  ssr: false,
  loading: () => (
    <div id="fanned-carousel-container" className="my-6 md:my-10 relative w-full overflow-hidden sm:overflow-visible">
      <div id="fanned-carousel-track" className="w-full" />
    </div>
  ),
});

export default function HeroShowcaseClient() {
  const handleShowToast = useCallback((toastData) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('reelxpress:toast', { detail: toastData }));
    }
  }, []);

  return <PortfolioCarousel onShowToast={handleShowToast} />;
}
