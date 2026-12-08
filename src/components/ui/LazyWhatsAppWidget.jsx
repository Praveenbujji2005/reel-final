'use client';

import dynamic from 'next/dynamic';

const WhatsAppWidget = dynamic(() => import('@/components/ui/WhatsAppWidget/WhatsAppWidget'), {
  ssr: false,
});

export default function LazyWhatsAppWidget() {
  return <WhatsAppWidget />;
}
