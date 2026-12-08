'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { META_PIXEL_ID, trackMetaEvent } from '@/lib/metaPixel';

export default function MetaPixel({ viewContentId }) {
  const [pixelReady, setPixelReady] = useState(false);

  useEffect(() => {
    if (!pixelReady) return;
    trackMetaEvent('PageView');
  }, [pixelReady]);

  useEffect(() => {
    if (!viewContentId || typeof IntersectionObserver === 'undefined') return;

    let observer;
    let retryTimer;
    let attempts = 0;
    let sent = false;

    const watch = () => {
      const target = document.getElementById(viewContentId);
      if (!target) {
        if (attempts++ < 20) retryTimer = setTimeout(watch, 500);
        return;
      }
      observer = new IntersectionObserver(
        (entries) => {
          if (sent || !entries.some((entry) => entry.isIntersecting)) return;
          sent = true;
          observer.disconnect();
          trackMetaEvent('ViewContent', { content_name: 'Pricing', content_category: 'home_page' });
        },
        { threshold: 0, rootMargin: '0px 0px -40% 0px' }
      );
      observer.observe(target);
    };

    watch();

    return () => {
      clearTimeout(retryTimer);
      observer?.disconnect();
    };
  }, [viewContentId]);

  return (
    <>
      <Script
        id="meta-pixel-base"
        strategy="lazyOnload"
        onLoad={() => setPixelReady(true)}
      >
        {`
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];n.disablePushState=true;t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window, document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('set', 'autoConfig', false, '${META_PIXEL_ID}');
          fbq('init', '${META_PIXEL_ID}');
        `}
      </Script>
      <noscript>
        <img
          height="1"
          width="1"
          style={{ display: 'none' }}
          alt=""
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
        />
      </noscript>
    </>
  );
}
