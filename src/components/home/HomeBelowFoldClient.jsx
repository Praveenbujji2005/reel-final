'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useScrollReveal } from '@/hooks/useScrollReveal';

const PricingSection = dynamic(() => import('@/components/sections/PricingSection'));
const LuxeSection = dynamic(() => import('@/components/sections/LuxeSection'));
const WhyUsSection = dynamic(() => import('@/components/sections/WhyUsSection'));
const BrandTicker = dynamic(() => import('@/components/sections/BrandTicker'));
const TestimonialsSection = dynamic(() => import('@/components/sections/TestimonialsSection'));
const BlogSection = dynamic(() => import('@/components/sections/BlogSection'));
const FaqSection = dynamic(() => import('@/components/sections/FaqSection'));
const BookingSection = dynamic(() => import('@/components/sections/BookingSection'));
const BookingModal = dynamic(() => import('@/components/ui/BookingModal'), { ssr: false });
const ToastNotification = dynamic(() => import('@/components/ui/ToastNotification'), { ssr: false });

export default function HomeBelowFoldClient() {
  useScrollReveal();

  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [toast, setToast] = useState({
    visible: false,
    message: '',
    icon: 'check_circle',
  });
  const toastTimerRef = useRef(null);

  const showToast = useCallback((toastData) => {
    setToast({
      visible: true,
      message: toastData?.message || '',
      icon: toastData?.icon || 'check_circle',
    });

    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3200);
  }, []);

  useEffect(() => {
    const handleToastEvent = (e) => {
      if (e.detail) showToast(e.detail);
    };
    window.addEventListener('reelxpress:toast', handleToastEvent);
    return () => {
      window.removeEventListener('reelxpress:toast', handleToastEvent);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [showToast]);

  const handleBookingSuccess = useCallback((details) => {
    setConfirmedBooking(details);
    setIsBookingModalOpen(true);
  }, []);

  return (
    <>
      <PricingSection />
      <LuxeSection />
      <WhyUsSection />
      <BrandTicker />
      <TestimonialsSection />
      <BlogSection />
      <FaqSection />
      <BookingSection onBookingSuccess={handleBookingSuccess} />

      {isBookingModalOpen && (
        <BookingModal
          isOpen={isBookingModalOpen}
          bookingDetails={confirmedBooking}
          onClose={() => setIsBookingModalOpen(false)}
        />
      )}

      {toast.visible && <ToastNotification toast={toast} />}
    </>
  );
}
