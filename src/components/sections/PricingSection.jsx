'use client';

import { useState, useEffect, useRef } from 'react';
import { getPricingPlans, getCachedPricingPlans, subscribeToPricingPlans } from '@/lib/cmsServices';
import AnimatedPrice from '@/components/ui/AnimatedPrice';

const TABS = [
  { id: 'instant', label: 'Instant packages' },
  { id: 'business', label: 'Business packages' },
  { id: 'wedding', label: 'Wedding packages' },
];

const INSTANT_PACKAGES = [
  {
    id: 'instant-hourly',
    tag: 'SINGLE EVENT',
    name: 'Hourly Plan',
    description: 'Perfect for anyone who wants a single, fast, high-quality reel delivered in minutes.',
    price: '₹2,200',
    priceSuffix: '',
    badge: 'BEST SELLER',
    isPopular: true,
    shootType: 'Hourly Plan (₹2,200 - 1 Hour Shoot, 1 Reel)',
    inclusions: [
      '1 Hour Professional Shoot',
      '1 High-Quality Edited Reel',
      'Shot on Latest iPhone',
      'Instant reel delivery (within minutes)',
      'Instant Reel Maker on site',
      'reelXpress Branding Included',
      'Up to 2 Free Revisions',
    ],
    ctaText: 'Book Hourly',
  },
  {
    id: 'instant-vehicle',
    tag: 'AUTOMOTIVE',
    name: 'Vehicle Shoot',
    description: 'Specialized dynamic reels for car & superbike deliveries, unboxings, and rallies.',
    price: '₹3,999',
    priceSuffix: '',
    isPopular: false,
    shootType: 'Vehicle Shoot (₹3,999) - Automotive',
    inclusions: [
      'Regular - 3,999 INR',
      'Premium - 4,999 INR',
      'Drone - 8,999 INR',
      'Dynamic rolling & tracking shots',
      'Shot on Latest iPhone with gimbal gear',
      'Instant reel delivery',
      'Sound design & exhaust note capture',
      'RAW content on request',
      'reelXpress Logo Mandatory',
    ],
    ctaText: 'Book Vehicle Shoot',
  },
  {
    id: 'instant-half-day',
    tag: 'FOUR HOURS',
    name: 'Half Day',
    description: 'Ideal for parties, pop-up events, store launches, or multi-content creator shoots.',
    price: '₹8,500',
    priceSuffix: '',
    isPopular: false,
    shootType: 'Half Day Plan (₹8,500 - Up to 4 Hours, 3 Reels)',
    inclusions: [
      'Covers up to 4 hours event',
      'Includes 3 High-Impact Edited Reels',
      'Shot on Latest iPhone',
      'Instant reel delivery',
      'Dedicated Creator on site',
      'Complimentary mobile portraits',
      'reelXpress Logo Mandatory',
    ],
    ctaText: 'Book Half Day',
  },
];

const BUSINESS_PACKAGES = [
  {
    id: 'business-brand',
    tag: 'COMPREHENSIVE',
    name: 'Brand shoot',
    description: 'Professional coverage tailored to campaign, launch, and showcase moments, scoped around your calendar and deliverables.',
    price: 'Customised',
    priceSuffix: '',
    badge: 'MOST FLEXIBLE',
    isPopular: true,
    shootType: 'Brand Shoot (Customised Pricing - Campaign & Showcase)',
    inclusions: [
      'Cinematic visuals for premium brands & events',
      'Refined, brand-aligned storytelling',
      'Professional production with expert direction',
      'Hassle-free booking & coordination',
      'Quick turnaround: Cut. Polish. Launch.',
      'Ideal for campaigns, launches & brand showcases',
      'Dedicated creative director for every campaign',
      'reelXpress Logo Mandatory',
    ],
    ctaText: 'Book Now',
    btnVariant: 'primary',
  },
  {
    id: 'business-product',
    tag: 'PER REEL',
    name: 'Product Shoot',
    description: 'High-converting product and catalog reels for e-commerce, D2C, and brand launches, shot and edited to make your product the hero.',
    price: '₹7,000',
    priceSuffix: 'onwards / per reel',
    isPopular: false,
    shootType: 'Product Shoot (₹7,000 / reel - E-commerce & Catalog)',
    inclusions: [
      'Product, catalog & e-commerce reels',
      'Studio or on-location shoots',
      'Cinematic reel delivery',
      'Shot on the latest iPhone',
      'RAW content on request',
      'reelXpress Logo Mandatory',
    ],
    ctaText: 'Enquire now',
    btnVariant: 'white',
  },
];

const WEDDING_PACKAGES = [
  {
    id: 'wedding-basic',
    tag: 'SINGLE EVENT',
    name: 'Basic',
    description: "Perfect for couples looking for a stunning, professionally crafted wedding shoot that won't break the bank.",
    price: '₹14,999',
    priceSuffix: '',
    isPopular: false,
    shootType: 'Wedding Basic (₹14,999 - Single Event, 3 Reels)',
    inclusions: [
      'Covers up to one event',
      'Includes 3 Reels',
      'Shot on iPhone',
      'Instant reel delivery',
      'Complimentary pictures',
      'Please provide an SD card to receive all raw content if needed',
      'reelXpress Logo Mandatory',
    ],
    ctaText: 'Book Basic',
  },
  {
    id: 'wedding-silver',
    tag: 'THREE EVENTS',
    name: 'Silver',
    description: 'Perfect for those who want comprehensive coverage with an extra touch of elegance.',
    price: '₹44,999',
    priceSuffix: '',
    isPopular: false,
    shootType: 'Wedding Silver (₹44,999 - Three Events, 10 Reels)',
    inclusions: [
      'Covers up to three events',
      'Includes 10 Reels',
      'Shot on iPhone',
      'Instant reel delivery',
      'Complimentary pictures',
      'Please provide an SD card to receive all raw content if needed',
      'reelXpress Logo Mandatory',
    ],
    ctaText: 'Book Silver',
  },
  {
    id: 'wedding-gold',
    tag: 'FOUR EVENTS',
    name: 'Gold',
    description: 'Perfect for couples who want an exclusive, comprehensive experience across four events.',
    price: '₹59,999',
    priceSuffix: '',
    badge: 'MOST POPULAR',
    isPopular: true,
    shootType: 'Wedding Gold (₹59,999 - Four Events, 15 Reels)',
    inclusions: [
      'Covers up to four events',
      'Includes 15 Reels',
      'Shot on iPhone',
      'Instant reel delivery',
      'Complimentary pictures',
      'Please provide an SD card to receive all raw content if needed',
      'reelXpress Logo Mandatory',
    ],
    ctaText: 'Book Gold',
  },
];

function PricingCardSkeleton({ count = 3, colsClass = 'md:grid-cols-2 lg:grid-cols-3' }) {
  return (
    <div
      className={`
        flex md:grid overflow-x-auto md:overflow-visible gap-4 md:gap-5 mb-14
        pb-6 md:pb-0 px-4 -mx-4 md:mx-auto md:px-0 no-scrollbar
        ${colsClass}
      `}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`pricing-skel-${idx}`}
          className="w-[82vw] xs:w-[310px] md:w-auto shrink-0 md:shrink relative rounded-[24px] sm:rounded-[28px] bg-[#110e13] p-5 sm:p-6 flex flex-col justify-between border border-transparent min-h-[530px] ambient-skeleton shadow-lg"
        >
          <div>
            <div className="w-20 h-3.5 rounded-full bg-white/10 mb-2.5 ambient-pulse" />
            <div className="w-32 h-6 rounded-lg bg-white/10 mb-2.5 ambient-pulse" />
            <div className="w-full h-3 rounded bg-white/5 mb-1.5 ambient-pulse" />
            <div className="w-4/5 h-3 rounded bg-white/5 mb-5 ambient-pulse" />
            <div className="flex items-baseline gap-2 pb-5 border-b border-[#FF7A33]/10 mb-5">
              <div className="w-20 h-7 rounded-lg bg-white/15 ambient-pulse" />
              <div className="w-12 h-3 rounded bg-white/5 ambient-pulse" />
            </div>
            <div className="w-20 h-3 rounded bg-white/10 mb-3.5 ambient-pulse" />
            <div className="space-y-2.5 mb-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={`pricing-skel-feature-${idx}-${i}`} className="flex items-start gap-2.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-white/10 shrink-0 ambient-pulse" />
                  <div className="h-3 rounded bg-white/5 flex-1 ambient-pulse" />
                </div>
              ))}
            </div>
          </div>
          <div className="w-full h-10 rounded-full bg-white/10 ambient-pulse mt-5" />
        </div>
      ))}
    </div>
  );
}

function PriceBox({ price, priceSuffix, tag, id, name, previousPrice = null, isPopular = false }) {
  const isVehicle = id === 'instant-vehicle' || name?.toLowerCase().includes('vehicle');
  const rawSuffix = isVehicle ? (priceSuffix || '').replace(/\bonwards\b/gi, '').trim() : (priceSuffix || '');
  const cleanSuffix = rawSuffix
    .replace(/\+?\s*18%\s*gst/gi, '')
    .replace(/\+?\s*gst/gi, '')
    .trim();

  return (
    <div
      className={`rounded-[16px] p-3.5 sm:p-4 mb-5 shadow-[0_4px_20px_rgba(0,0,0,0.45)] flex items-center justify-between gap-2 flex-wrap ${
        isPopular
          ? 'bg-[#191217]/95 border border-[#FF6B1A]/45'
          : 'bg-[#18131a]/95 border border-transparent'
      }`}
    >
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span className="text-2xl sm:text-3xl font-black text-white tracking-tight">
          <AnimatedPrice value={price} initialFrom={previousPrice} duration={750} />
        </span>
        {cleanSuffix ? (
          <span className="text-xs font-semibold text-white/75 tracking-normal whitespace-nowrap">
            {cleanSuffix}
          </span>
        ) : null}
      </div>
      {tag && (
        <span className="text-[10px] uppercase font-extrabold tracking-wider text-[#FF9E5E] bg-[#FF6214]/25 px-2.5 py-1 rounded-full border border-[#FF7A33]/75 shadow-[0_0_12px_rgba(255,98,20,0.22)] shrink-0">
          {tag}
        </span>
      )}
    </div>
  );
}

function PricingCard({ pkg, onBooking, previousPrice = null }) {
  return (
    <div
      className={`relative rounded-[24px] bg-[#130f14]/95 backdrop-blur-md p-5 sm:p-6 flex flex-col justify-between transition-all duration-300 min-h-0 h-full ${
        pkg.isPopular
          ? 'border-2 border-[#FF6B1A] shadow-[0_14px_50px_rgba(255,94,20,0.34),0_0_1px_rgba(255,148,77,0.5)]'
          : 'border border-transparent hover:border-[#FF7A33]/55 shadow-[0_12px_38px_rgba(0,0,0,0.65)]'
      } hover:-translate-y-1`}
    >
      {pkg.badge && (
        <div className="absolute -top-3.5 right-6 sm:right-7 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#FF6214] to-[#DC3B00] border border-[#FFA370]/60 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-[0_4px_18px_rgba(255,89,10,0.7)] z-20">
          {pkg.badge}
        </div>
      )}

      <div>
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#FF944D] mb-1.5 block">
          {pkg.tag}
        </span>

        <h3 className="text-xl sm:text-[24px] font-extrabold text-white tracking-tight mb-1.5">
          {pkg.name}
        </h3>

        <p className="text-xs sm:text-[12.5px] text-[#b4adb4] leading-relaxed mb-4 font-normal min-h-[40px]">
          {pkg.description}
        </p>

        <PriceBox
          price={pkg.price}
          priceSuffix={pkg.priceSuffix}
          tag={pkg.tag}
          id={pkg.id}
          name={pkg.name}
          previousPrice={previousPrice}
          isPopular={pkg.isPopular}
        />

        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-white/45 mb-3.5 block">
            WHAT&apos;S INCLUDED
          </span>
          <ul className="space-y-3">
            {pkg.inclusions.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-white/90 leading-normal">
                <svg
                  className="w-4 h-4 shrink-0 mt-0.5 text-[#FF8533] drop-shadow-[0_0_6px_rgba(255,115,38,0.45)]"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <a
        href="#booking"
        onClick={(e) => onBooking(e, pkg.shootType)}
        className={`group w-full mt-7 py-3.5 px-6 rounded-full font-extrabold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none transition-all active:scale-95 ${
          pkg.isPopular
            ? 'btn-shine-sweep bg-gradient-to-r from-[#FF4F00] via-[#FF661A] to-[#FF8533] text-white border border-[#FFA875]/45 shadow-[0_6px_26px_rgba(255,89,10,0.55)] hover:shadow-[0_10px_34px_rgba(255,89,10,0.75)] hover:-translate-y-0.5'
            : 'bg-[#100d12] border-[1.5px] border-[#FF7326]/85 text-white shadow-[0_0_20px_rgba(255,94,30,0.22)] hover:border-[#FF9452] hover:bg-[#FF6214]/15 hover:shadow-[0_0_28px_rgba(255,98,20,0.38)] hover:-translate-y-0.5'
        }`}
      >
        <span>{pkg.ctaText}</span>
        <svg
          className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M7 17L17 7M17 7H9M17 7V15" />
        </svg>
      </a>
    </div>
  );
}

function ScrollRevealPricingCard({ pkg, onBooking, index = 0, previousPrice = null }) {
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    if (cardRef.current) observer.observe(cardRef.current);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={cardRef}
      className={`pt-5 transition-all duration-700 ease-out flex-1 w-full flex flex-col h-full ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-7'
      }`}
      style={{ transitionDelay: `${Math.min((index % 4) * 80, 240)}ms` }}
    >
      <PricingCard pkg={pkg} onBooking={onBooking} previousPrice={previousPrice} />
    </div>
  );
}

function PricingGridOrSlider({
  plans,
  onBooking,
  category = 'instant',
  previousSlotPrices = null,
}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const sliderRef = useRef(null);
  const cardRefs = useRef([]);
  const total = plans.length;

  const desktopCardSizingClass =
    total === 1
      ? 'md:w-full md:max-w-[440px]'
      : total === 2
      ? 'md:w-[calc(50%-12px)] md:max-w-[438px]'
      : 'md:w-[calc(50%-12px)] lg:w-[calc(33.333%-14px)] lg:max-w-[374px]';

  const scrollToSlide = (idx) => {
    const target = cardRefs.current[idx];
    if (target && sliderRef.current) {
      const container = sliderRef.current;
      const left = target.offsetLeft - (container.clientWidth - target.clientWidth) / 2;
      container.scrollTo({ left, behavior: 'smooth' });
      setActiveSlide(idx);
    }
  };

  const handleScroll = () => {
    if (!sliderRef.current) return;
    const container = sliderRef.current;
    const scrollLeft = container.scrollLeft;
    const width = container.clientWidth;

    let closestIdx = 0;
    let minDistance = Infinity;
    cardRefs.current.forEach((card, idx) => {
      if (!card) return;
      const cardCenter = card.offsetLeft + card.clientWidth / 2;
      const viewCenter = scrollLeft + width / 2;
      const dist = Math.abs(cardCenter - viewCenter);
      if (dist < minDistance) {
        minDistance = dist;
        closestIdx = idx;
      }
    });
    if (closestIdx !== activeSlide) {
      setActiveSlide(closestIdx);
    }
  };

  const nextSlide = () => {
    const next = Math.min(total - 1, activeSlide + 1);
    scrollToSlide(next);
  };

  const prevSlide = () => {
    const prev = Math.max(0, activeSlide - 1);
    scrollToSlide(prev);
  };

  return (
    <div className="w-full mb-14">
      <div className="-mx-4 sm:-mx-6 md:mx-0">
        <div
          ref={sliderRef}
          onScroll={handleScroll}
          className={`
            flex md:flex-wrap overflow-x-auto md:overflow-visible
            md:justify-center md:items-stretch
            snap-x snap-mandatory md:snap-none
            gap-4 md:gap-6 lg:gap-5 pb-6 md:pb-0 pt-2 md:pt-0
            mx-auto w-full md:max-w-6xl
            ${total === 1 ? 'justify-center px-4 sm:px-6 md:px-0' : ''}
            no-scrollbar scroll-smooth touch-pan-x
          `}
        >
          {total > 1 && (
            <div
              className="shrink-0 md:hidden"
              style={{ width: 'max(0px, calc(50vw - min(41vw, 160px) - 1rem))' }}
              aria-hidden="true"
            />
          )}
          {plans.map((pkg, idx) => (
            <div
              key={`${category}-plan-${pkg.id || idx}-${idx}`}
              ref={(el) => (cardRefs.current[idx] = el)}
              className={`w-[82vw] max-w-[320px] md:max-w-none shrink-0 snap-center flex flex-col ${desktopCardSizingClass}`}
            >
              <ScrollRevealPricingCard
                pkg={pkg}
                index={idx}
                onBooking={onBooking}
                previousPrice={previousSlotPrices?.[idx] ?? null}
              />
            </div>
          ))}
          {total > 1 && (
            <div
              className="shrink-0 md:hidden"
              style={{ width: 'max(0px, calc(50vw - min(41vw, 160px) - 1rem))' }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {total > 1 && (
        <div className="flex md:hidden items-center justify-between mt-3 px-2 max-w-sm mx-auto">
          <button
            onClick={prevSlide}
            disabled={activeSlide === 0}
            aria-label="Previous package"
            className={`w-9 h-9 rounded-full bg-[#161218] border text-white flex items-center justify-center transition-all active:scale-95 shadow-md ${
              activeSlide === 0 ? 'border-transparent opacity-35 cursor-not-allowed' : 'border-[#FF7A33]/40 hover:border-[#FF8C42] cursor-pointer'
            }`}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div className="flex items-center gap-1.5 py-1">
            {plans.map((_, dotIdx) => (
              <button
                key={`pricing-dot-${category}-${dotIdx}`}
                onClick={() => scrollToSlide(dotIdx)}
                aria-label={`Go to package ${dotIdx + 1}`}
                className="p-1 cursor-pointer touch-manipulation"
              >
                <span
                  className={`block rounded-full transition-all duration-200 ${
                    dotIdx === activeSlide
                      ? 'w-6 h-2 bg-gradient-to-r from-[#FF7A33] to-[#FF5100] shadow-[0_0_10px_rgba(255,98,20,0.85)]'
                      : 'w-2 h-2 bg-white/25 hover:bg-white/45'
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            onClick={nextSlide}
            disabled={activeSlide === total - 1}
            aria-label="Next package"
            className={`w-9 h-9 rounded-full bg-[#161218] border text-white flex items-center justify-center transition-all active:scale-95 shadow-md ${
              activeSlide === total - 1 ? 'border-transparent opacity-35 cursor-not-allowed' : 'border-[#FF7A33]/40 hover:border-[#FF8C42] cursor-pointer'
            }`}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

function reorderVehicleInclusions(inclusions) {
  if (!Array.isArray(inclusions)) return [];
  const tierOrder = ['regular', 'premium', 'drone'];
  const tierItems = [];
  const otherItems = [];

  for (const item of inclusions) {
    const str = String(item || '').trim();
    if (/^(regular|premium|drone)\b/i.test(str)) {
      tierItems.push(str);
    } else {
      otherItems.push(str);
    }
  }

  tierItems.sort((a, b) => {
    const idxA = tierOrder.findIndex((t) => a.toLowerCase().startsWith(t));
    const idxB = tierOrder.findIndex((t) => b.toLowerCase().startsWith(t));
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  return [...tierItems, ...otherItems];
}

export default function PricingSection() {
  const [activeTab, setActiveTab] = useState('instant');
  const [instantPlans, setInstantPlans] = useState(INSTANT_PACKAGES);
  const [businessPlans, setBusinessPlans] = useState(BUSINESS_PACKAGES);
  const [weddingPlans, setWeddingPlans] = useState(WEDDING_PACKAGES);
  const [previousSlotPrices, setPreviousSlotPrices] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const tabRefs = useRef([]);

  useEffect(() => {
    const applyPlans = (plans) => {
      if (plans && plans.length > 0) {
        const activePlans = plans.filter((p) => p.enabled !== false);
        const instant = activePlans
          .filter((p) => p.category === 'instant' && p.id !== 'instant-full-day')
          .slice(0, 3)
          .map((p) => {
            if (p.id === 'instant-vehicle' || p.name?.toLowerCase().includes('vehicle')) {
              return {
                ...p,
                priceSuffix: (p.priceSuffix || '').replace(/\bonwards\b/gi, '').trim(),
                inclusions: reorderVehicleInclusions(p.inclusions),
              };
            }
            return p;
          });
        const business = activePlans.filter((p) => p.category === 'business').slice(0, 3);
        const wedding = activePlans.filter((p) => p.category === 'wedding').slice(0, 3);
        if (instant.length > 0) setInstantPlans(instant);
        if (business.length > 0) setBusinessPlans(business);
        if (wedding.length > 0) setWeddingPlans(wedding);
      }
      setIsLoading(false);
    };

    const cached = getCachedPricingPlans();
    if (cached && cached.length > 0) {
      applyPlans(cached);
    }

    getPricingPlans()
      .then(applyPlans)
      .finally(() => setIsLoading(false));

    const unsubscribeSnapshot = subscribeToPricingPlans(applyPlans);

    const handleCmsUpdate = (e) => {
      if (!e.detail?.type || e.detail.type === 'pricing') {
        getPricingPlans({ forceRefresh: true }).then(applyPlans);
      }
    };
    window.addEventListener('cms-cache-invalidated', handleCmsUpdate);

    return () => {
      if (typeof unsubscribeSnapshot === 'function') unsubscribeSnapshot();
      window.removeEventListener('cms-cache-invalidated', handleCmsUpdate);
    };
  }, []);

  const handleSelectTab = (newTabId) => {
    if (newTabId === activeTab) return;
    const currentList =
      activeTab === 'instant'
        ? instantPlans
        : activeTab === 'business'
        ? businessPlans
        : weddingPlans;
    setPreviousSlotPrices(currentList.map((p) => p?.price || ''));
    setActiveTab(newTabId);
  };

  const handleTabKeyDown = (e, index) => {
    let newIndex = index;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      newIndex = (index + 1) % TABS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      newIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      newIndex = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      newIndex = TABS.length - 1;
    }

    if (newIndex !== index) {
      handleSelectTab(TABS[newIndex].id);
      tabRefs.current[newIndex]?.focus();
    }
  };

  const handleBooking = (e, shootType) => {
    e.preventDefault();
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      const targetUrl = shootType ? `/contact?service=${encodeURIComponent(shootType)}` : '/contact';
      window.location.href = targetUrl;
      return;
    }
    if (shootType) {
      window.dispatchEvent(
        new CustomEvent('select-shoot-type', { detail: { type: shootType } })
      );
    }
    const bookingEl =
      document.getElementById('booking-form') ||
      document.getElementById('booking');

    if (bookingEl) {
      if (typeof window !== 'undefined' && window.lenis) {
        window.lenis.scrollTo(bookingEl, { offset: -60, duration: 1.2 });
      } else {
        bookingEl.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      window.location.href = '/contact';
    }
  };

  return (
    <section className="relative py-16 md:py-24 px-4 sm:px-6 md:px-margin max-w-[1440px] mx-auto scroll-mt-20 md:scroll-mt-28" id="pricing">
      <div
        className="absolute -top-28 left-1/2 -translate-x-1/2 w-[min(100vw,60rem)] h-[460px] rounded-full bg-[radial-gradient(ellipse_55%_48%_at_50%_50%,rgba(255,102,26,0.22)_0%,rgba(255,94,30,0.09)_44%,transparent_74%)] blur-2xl pointer-events-none -z-10"
        aria-hidden="true"
      />

      <div className="reveal-on-scroll relative z-10 flex justify-center mb-10 sm:mb-14">
        <div
          role="tablist"
          aria-label="Pricing Categories"
          className="grid grid-cols-[1fr_auto_1fr] sm:inline-flex items-center justify-center p-1 sm:p-1.5 rounded-full bg-[#120e12] border border-[#FF7326]/25 shadow-[0_8px_32px_rgba(0,0,0,0.75)] gap-0.5 sm:gap-1 w-full max-w-[360px] sm:w-auto sm:max-w-none select-none"
        >
          {TABS.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => (tabRefs.current[idx] = el)}
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`tabpanel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => handleSelectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`px-1.5 min-[390px]:px-2.5 sm:px-6 md:px-7 py-2 sm:py-2.5 md:py-3 rounded-full text-[10px] min-[390px]:text-[10.5px] sm:text-sm md:text-[15px] font-semibold transition-all duration-200 text-center whitespace-nowrap cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7A33] ${
                  isActive
                    ? 'bg-gradient-to-r from-[#FF590A] via-[#EE4700] to-[#D13A00] text-white border border-[#FF9E66]/45 shadow-[0_0_26px_rgba(255,89,10,0.68)]'
                    : 'text-[#aba3aa] hover:text-[#FFB085] bg-transparent border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="reveal-on-scroll relative z-10 text-center max-w-2xl mx-auto mb-12 sm:mb-16">
        {activeTab === 'wedding' && (
          <>
            <span className="text-[#FF8C42] text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.25em] block mb-2.5">
              WEDDING REEL PACKAGES
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight">
              Capture Your Wedding <span className="font-serif italic font-normal text-white/75">Memories</span>
            </h2>
            <p className="text-sm sm:text-base text-[#b4adb4] mt-3 max-w-xl mx-auto leading-relaxed">
              Professional wedding reel services to preserve your special moments forever.
            </p>
          </>
        )}

        {activeTab === 'business' && (
          <>
            <span className="text-[#FF8C42] text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.25em] block mb-2.5">
              FOR BUSINESS AND BRANDS
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight">
              Cinematic coverage, <span className="font-serif italic font-normal text-white/75">built for brands.</span>
            </h2>
            <p className="text-sm sm:text-base text-[#b4adb4] mt-3 max-w-xl mx-auto leading-relaxed">
              Professional coverage for your business events, delivering polished content that aligns with your brand identity and marketing goals.
            </p>
          </>
        )}

        {activeTab === 'instant' && (
          <>
            <span className="text-[#FF8C42] text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.25em] block mb-2.5">
              INSTANT CONTENT PACKAGES
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight">
              Minutes to Delivery. <span className="font-serif italic font-normal text-white/75">Zero Hassle.</span>
            </h2>
            <p className="text-sm sm:text-base text-white/75 mt-3 max-w-xl mx-auto leading-relaxed">
              Starting at ₹2,199 · On-demand shoots with delivery in minutes across Bengaluru.
            </p>
          </>
        )}
      </div>

      {isLoading ? (
        <PricingCardSkeleton
          count={activeTab === 'business' ? businessPlans.length : 3}
          colsClass={
            activeTab === 'business'
              ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto'
          }
        />
      ) : (
        <div className="relative z-10">
          {activeTab === 'instant' && (
            <div
              role="tabpanel"
              id="tabpanel-instant"
              aria-labelledby="tab-instant"
              className="fade-in-content"
            >
              <PricingGridOrSlider
                plans={instantPlans}
                onBooking={handleBooking}
                category="instant"
                previousSlotPrices={previousSlotPrices}
              />
            </div>
          )}

          {activeTab === 'business' && (
            <div
              role="tabpanel"
              id="tabpanel-business"
              aria-labelledby="tab-business"
              className="fade-in-content"
            >
              <PricingGridOrSlider
                plans={businessPlans}
                onBooking={handleBooking}
                category="business"
                previousSlotPrices={previousSlotPrices}
              />
            </div>
          )}

          {activeTab === 'wedding' && (
            <div
              role="tabpanel"
              id="tabpanel-wedding"
              aria-labelledby="tab-wedding"
              className="fade-in-content"
            >
              <PricingGridOrSlider
                plans={weddingPlans}
                onBooking={handleBooking}
                category="wedding"
                previousSlotPrices={previousSlotPrices}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
