'use client';

import React, { useState, useEffect } from 'react';
import { getPricingPlans, getCachedPricingPlans, subscribeToPricingPlans } from '@/lib/cmsServices';
import AnimatedPrice from '@/components/ui/AnimatedPrice';

const LUXE_PACKAGE_INCLUSIONS = [
  'Cinematic multi-day wedding coverage',
  'Editorial-grade colour grading and sound',
  'Traditional & modern Indian aesthetics',
  'Same-day teaser reel, ready to post',
  'Raw footage delivery on request',
  'reelXpress Logo Mandatory',
  'Lead director + dedicated Reel-Maker crew',
  'Signature reels crafted per event',
  'Heirloom highlight film (3-5 min)',
  'Dedicated account manager end-to-end',
  'Priority scheduling across all cities',
];

const DEFAULT_LUXE_DATA = {
  id: 'luxe-exclusive',
  category: 'luxe',
  tag: 'FOR PREMIUM AND LUXURY FEEL',
  name: 'ReelXpress Luxe',
  headlineTop: 'Our Most Exclusive',
  headlineBottom: 'Experience.',
  description:
    'Our premium tier — handpicked creators, cinematic shooting, and an experience built for the finest events.',
  price: '20,000',
  shootType: 'ReelXpress Luxe (Starts at ₹20,000)',
  features: LUXE_PACKAGE_INCLUSIONS,
};

export default function LuxeSection() {
  const [luxeData, setLuxeData] = useState(DEFAULT_LUXE_DATA);

  useEffect(() => {
    let isMounted = true;

    const applyPlans = (plans) => {
      if (!isMounted || !Array.isArray(plans)) return;
      const found = plans.find(
        (p) =>
          (p.category === 'luxe' || p.id === 'luxe-exclusive' || p.name?.toLowerCase().includes('luxe')) &&
          p.enabled !== false
      );
      if (found) {
        const rawPrice = (found.price || '20,000').replace(/[^0-9,]/g, '') || '20,000';
        const resolvedTag =
          found.tag && found.tag.trim().toUpperCase() !== 'LUXE EXPERIENCE'
            ? found.tag
            : DEFAULT_LUXE_DATA.tag;
        setLuxeData((prev) => ({
          ...prev,
          ...found,
          tag: resolvedTag,
          price: rawPrice,
          description: found.description || prev.description,
          features: LUXE_PACKAGE_INCLUSIONS,
        }));
      }
    };

    const cached = getCachedPricingPlans();
    if (cached) applyPlans(cached);

    getPricingPlans().then(applyPlans).catch(() => {});
    const unsubscribe = subscribeToPricingPlans(applyPlans);

    const handleCmsUpdate = (e) => {
      if (!e.detail?.type || e.detail.type === 'pricing') {
        getPricingPlans({ forceRefresh: true }).then(applyPlans);
      }
    };
    window.addEventListener('cms-cache-invalidated', handleCmsUpdate);

    return () => {
      isMounted = false;
      if (typeof unsubscribe === 'function') unsubscribe();
      window.removeEventListener('cms-cache-invalidated', handleCmsUpdate);
    };
  }, []);

  const handleBookLuxe = (e) => {
    e.preventDefault();
    const shootType = luxeData.shootType || 'ReelXpress Luxe (Starts at ₹20,000)';
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.location.href = `/contact?service=${encodeURIComponent(shootType)}`;
      return;
    }
    window.dispatchEvent(new CustomEvent('select-shoot-type', { detail: { type: shootType } }));
    const bookingEl = document.getElementById('booking-form') || document.getElementById('booking');
    if (bookingEl) {
      if (typeof window !== 'undefined' && window.lenis) {
        window.lenis.scrollTo(bookingEl, { offset: -60, duration: 1.2 });
      } else {
        bookingEl.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      window.location.href = `/contact?service=${encodeURIComponent(shootType)}`;
    }
  };

  const buttonLabel =
    luxeData.ctaText && luxeData.ctaText.trim() !== 'See Luxe'
      ? luxeData.ctaText
      : 'Book Now';

  return (
    <section
      id="luxe"
      aria-label="ReelXpress Luxe Experience"
      className="relative w-full py-14 sm:py-20 md:py-24 px-4 sm:px-6 md:px-margin max-w-[1440px] mx-auto select-none scroll-mt-20 md:scroll-mt-28 bg-transparent"
    >
      <style jsx>{`
        .luxe-cta-pill {
          position: relative;
          overflow: hidden;
          background: linear-gradient(180deg, #E8C058 0%, #C5952C 55%, #A6791B 100%);
          color: #161003;
          box-shadow: 0 6px 26px rgba(208, 160, 48, 0.38), inset 0 1px 0 rgba(255, 240, 190, 0.45);
          transition: filter 0.25s ease, box-shadow 0.25s ease, transform 0.2s ease;
        }

        .luxe-cta-pill:hover {
          filter: brightness(1.08);
          box-shadow: 0 10px 34px rgba(218, 170, 56, 0.55), inset 0 1px 0 rgba(255, 245, 205, 0.6);
        }

        .luxe-cta-pill:active {
          transform: scale(0.97);
        }

        .luxe-cta-shine {
          position: absolute;
          top: -60%;
          bottom: -60%;
          width: 72px;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(255, 255, 255, 0.65) 50%,
            transparent 100%
          );
          transform: skewX(-25deg);
          animation: luxeShineSweep 3.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          pointer-events: none;
        }

        @keyframes luxeShineSweep {
          0% {
            left: -120px;
            opacity: 0;
          }
          6% {
            opacity: 1;
          }
          36% {
            left: 125%;
            opacity: 1;
          }
          37%, 100% {
            left: 125%;
            opacity: 0;
          }
        }
      `}</style>

      <div className="reveal-on-scroll relative z-10 w-full rounded-[26px] sm:rounded-[34px] bg-[#0c0908]/88 backdrop-blur-2xl border border-[#C89B3C]/25 shadow-[0_24px_80px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,224,140,0.14)] p-6 sm:p-10 md:p-12 lg:p-14 xl:px-16 xl:py-14 overflow-hidden">
        <div
          className="absolute -top-28 -left-28 w-[420px] h-[360px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(196,146,48,0.22),transparent_70%)] blur-2xl pointer-events-none -z-10"
          aria-hidden="true"
        />
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[280px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(128,36,20,0.16),transparent_72%)] blur-2xl pointer-events-none -z-10"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-28 -right-28 w-[400px] h-[360px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(184,138,42,0.18),transparent_70%)] blur-2xl pointer-events-none -z-10"
          aria-hidden="true"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 xl:gap-14 items-center">
          <div className="lg:col-span-5 flex flex-col items-start text-left">
            <span className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C89D3C] mb-4">
              {luxeData.tag}
            </span>

            <h2 className="text-3xl sm:text-4xl lg:text-[42px] xl:text-[46px] font-normal tracking-[-0.02em] leading-[1.12] text-[#F5F3F0]">
              {luxeData.headlineTop || 'Our Most Exclusive'}
              <span className="block text-[#8E8984]">
                {luxeData.headlineBottom || 'Experience.'}
              </span>
            </h2>

            <p className="mt-4 text-xs sm:text-[13.5px] text-[#8E8984] leading-[1.6] max-w-[400px] font-normal">
              {luxeData.description}
            </p>

            <div className="mt-7 flex flex-wrap min-[360px]:flex-nowrap items-center justify-between sm:justify-start gap-3 sm:gap-5 w-full">
              <div className="flex items-baseline gap-1.5 shrink-0">
                <span className="text-lg sm:text-2xl font-light text-[#9E854E]">
                  ₹
                </span>
                <AnimatedPrice
                  value={luxeData.price}
                  duration={850}
                  className="text-[26px] min-[390px]:text-[28px] sm:text-[40px] xl:text-[44px] font-normal tracking-tight text-[#E0BA5B] leading-none"
                />
              </div>

              <a
                href="#booking"
                onClick={handleBookLuxe}
                className="luxe-cta-pill group rounded-full px-5 sm:px-7 py-2.5 sm:py-3 font-semibold text-xs sm:text-[13px] tracking-wide inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                aria-label={`${buttonLabel} ReelXpress Luxe package`}
              >
                <div className="luxe-cta-shine" aria-hidden="true" />
                <span className="relative z-10">{buttonLabel}</span>
                <svg
                  className="w-3.5 h-3.5 relative z-10 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 17L17 7M17 7H9M17 7V15" />
                </svg>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center lg:pl-2 w-full">
            <div className="flex justify-center mb-8 sm:mb-10">
              <img
                src="/brand/reelxpress-luxe-logo-transparent.png"
                alt="ReelXpress LUXE"
                className="h-12 sm:h-14 md:h-[60px] w-auto object-contain drop-shadow-[0_4px_22px_rgba(212,175,55,0.28)] select-none"
                loading="eager"
              />
            </div>

            <span className="text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.22em] text-white/45 block mb-5">
              PACKAGE INCLUSIONS
            </span>

            <ul className="grid grid-cols-1 sm:grid-cols-2 sm:grid-flow-col sm:grid-rows-6 gap-x-6 lg:gap-x-8 gap-y-4 m-0 p-0 list-none w-full">
              {luxeData.features.map((feature, idx) => (
                <li
                  key={`luxe-feature-${idx}`}
                  className="flex items-start gap-2.5 text-[13px] sm:text-[13.5px] text-[#E0DCD6] font-normal leading-snug"
                >
                  <svg
                    className="w-4 h-4 shrink-0 mt-0.5 text-[#C89D3C]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
