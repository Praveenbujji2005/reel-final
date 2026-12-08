'use client';

import { useEffect } from 'react';

function smoothScrollToTarget(target, offset = -88) {
  if (typeof window === 'undefined') return;
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.pageYOffset + offset;
  window.scrollTo({ top, behavior: 'smooth' });
}

export default function SmoothScrollProvider({ children }) {
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }

    window.lenis = {
      scrollTo: (target, opts) => {
        const header = document.querySelector('header');
        const defaultOffset = header ? -(header.offsetHeight + 24) : -88;
        smoothScrollToTarget(target, opts?.offset ?? defaultOffset);
      },
      start: () => {},
      stop: () => {},
      resize: () => {},
    };

    function handleAnchorClick(e) {
      const link = e.target.closest('a[href*="#"]');
      if (!link) return;

      const rawHref = link.getAttribute('href');
      if (!rawHref) return;

      let hash = '';
      if (rawHref.startsWith('#')) {
        hash = rawHref;
      } else if (
        rawHref.startsWith('/#') &&
        (window.location.pathname === '/' || window.location.pathname === '')
      ) {
        hash = rawHref.substring(1);
      }

      if (!hash || hash === '#') return;

      try {
        const targetElement = document.querySelector(hash);
        if (targetElement) {
          e.preventDefault();
          const header = document.querySelector('header');
          const headerOffset = header ? header.offsetHeight + 24 : 88;
          smoothScrollToTarget(targetElement, -headerOffset);
          if (window.history.pushState) {
            window.history.pushState(null, '', hash);
          }
        }
      } catch {
      }
    }

    document.addEventListener('click', handleAnchorClick);
    return () => {
      document.removeEventListener('click', handleAnchorClick);
      window.lenis = null;
    };
  }, []);

  return children;
}
