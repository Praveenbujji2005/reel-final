'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { SITE_CONFIG } from '@/config/site';
import ReelXpressWordmark from '@/components/ui/ReelXpressWordmark';

const QuickContactModal = dynamic(() => import('@/components/ui/QuickContactModal'), { ssr: false });

export default function Navbar({ onOpenMobileMenu, isMobileMenuOpen = false }) {
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isHeroVisible, setIsHeroVisible] = useState(true);

  useEffect(() => {
    const handleOpen = () => setIsContactModalOpen(true);
    window.addEventListener('open-contact-modal', handleOpen);
    return () => window.removeEventListener('open-contact-modal', handleOpen);
  }, []);

  useEffect(() => {
    const heroEl = document.getElementById('hero');
    if (!heroEl) {
      setIsHeroVisible(true);
      return;
    }

    const checkHeroVisibility = () => {
      const rect = heroEl.getBoundingClientRect();
      const inView = rect.bottom > 160;
      setIsHeroVisible(inView);
    };

    checkHeroVisibility();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsHeroVisible(entry.isIntersecting && entry.boundingClientRect.bottom > 160);
        });
      },
      { root: null, threshold: [0, 0.05, 0.1] }
    );

    observer.observe(heroEl);

    window.addEventListener('scroll', checkHeroVisibility, { passive: true });
    window.addEventListener('resize', checkHeroVisibility, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', checkHeroVisibility);
      window.removeEventListener('resize', checkHeroVisibility);
    };
  }, []);

  return (
    <>
      <header
        style={{
          opacity: isHeroVisible ? 1 : 0,
          transform: isHeroVisible ? 'translateY(0)' : 'translateY(-28px)',
          visibility: isHeroVisible ? 'visible' : 'hidden',
          pointerEvents: isHeroVisible ? 'auto' : 'none',
        }}
        className="fixed top-0 md:top-4 left-0 right-0 z-50 px-0 md:px-3 w-full flex justify-center transition-all duration-300 ease-out pt-[env(safe-area-inset-top,0px)] md:pt-0"
        aria-hidden={!isHeroVisible}
      >
        <div
          className="w-full rounded-none md:w-auto md:rounded-full px-4 sm:px-7 py-2.5 sm:py-2.5 flex items-center justify-between gap-4 sm:gap-8 bg-[#110e13]/95 border-b border-white/[0.08] border-t-0 border-l-0 border-r-0 md:border md:border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.6)] md:shadow-[0_10px_35px_rgba(0,0,0,0.8)] select-none transition-all duration-200"
          role="navigation"
          aria-label="Main Navigation"
        >
          <div className="flex items-center">
            <nav className="hidden md:flex items-center gap-6 sm:gap-7 text-xs sm:text-[13px] font-semibold text-white/85">
              <Link
                href="/#pricing"
                className="py-0.5"
              >
                Pricing
              </Link>
              <Link
                href="/#why-us"
                className="py-0.5"
              >
                Why us
              </Link>
            </nav>

            <div className="w-10 h-10 min-w-[40px] md:hidden opacity-0 pointer-events-none shrink-0" aria-hidden="true" />
          </div>

          <div className="shrink-0 flex items-center justify-center px-1 sm:px-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center select-none py-1 min-w-[44px] min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded-full"
              aria-label="reelXpress home"
            >
              <ReelXpressWordmark className="h-6 sm:h-7 w-auto align-middle drop-shadow-[0_0_14px_rgba(255,94,30,0.45)]" />
            </Link>
          </div>

          <div className="flex items-center">
            <nav className="hidden md:flex items-center gap-6 sm:gap-7 text-xs sm:text-[13px] font-semibold text-white/85">
              <Link
                href="/#showcase"
                className="py-0.5"
              >
                Real work
              </Link>
              <Link
                href="/contact"
                className="py-0.5"
              >
                Contact
              </Link>
            </nav>

            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Menu"
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav-fullscreen"
              className="md:hidden flex items-center justify-center w-10 h-10 min-w-[40px] text-white active:scale-90 transition-colors cursor-pointer shrink-0 touch-manipulation focus-visible:outline-none"
            >
              {isMobileMenuOpen ? (
                <svg className="w-6 h-6 fill-none stroke-current stroke-2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6 fill-none stroke-current stroke-2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      {isContactModalOpen && (
        <QuickContactModal
          isOpen={isContactModalOpen}
          onClose={() => setIsContactModalOpen(false)}
        />
      )}
    </>
  );
}
