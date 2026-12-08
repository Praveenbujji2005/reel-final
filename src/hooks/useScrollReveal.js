'use client';

import { useEffect } from 'react';

export function useScrollReveal() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const markRevealed = (el) => {
      if (!el) return;
      el.classList.add('is-revealed');
      el.setAttribute('data-revealed', 'true');
    };

    const selector = '.reveal-on-scroll, .reveal-scale-on-scroll';

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.classList.add('js-ready');
      document.querySelectorAll(selector).forEach(markRevealed);
      return;
    }

    document.documentElement.classList.add('js-ready');

    const vh = window.innerHeight || 800;

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              entries.forEach((entry) => {
                if (entry.isIntersecting) {
                  markRevealed(entry.target);
                  observer.unobserve(entry.target);
                }
              });
            },
            {
              threshold: 0.05,
              rootMargin: '80px 0px -20px 0px',
            }
          )
        : null;

    const observeElement = (el) => {
      if (!el || el.classList.contains('is-revealed') || el.getAttribute('data-revealed') === 'true') {
        return;
      }
      if (el.closest('#hero') && !el.closest('#showcase')) {
        markRevealed(el);
        return;
      }
      try {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.95 && rect.bottom > 0) {
          markRevealed(el);
          return;
        }
      } catch {}

      if (observer) {
        observer.observe(el);
      } else {
        markRevealed(el);
      }
    };

    document.querySelectorAll(selector).forEach(observeElement);

    const mutationObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver((mutations) => {
            for (const mutation of mutations) {
              for (const node of mutation.addedNodes) {
                if (node.nodeType !== 1) continue;
                if (node.matches && node.matches(selector)) {
                  observeElement(node);
                }
                if (node.querySelectorAll) {
                  node.querySelectorAll(selector).forEach(observeElement);
                }
              }
            }
          })
        : null;

    if (mutationObserver && document.body) {
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      if (observer) observer.disconnect();
      if (mutationObserver) mutationObserver.disconnect();
    };
  }, []);
}
