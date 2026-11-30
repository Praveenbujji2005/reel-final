'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { trackEnquiryConversion } from '@/lib/metaPixel';
import Navbar from '@/components/layout/Navbar';
import MobileMenu from '@/components/layout/MobileMenu';
import Footer from '@/components/layout/Footer';

const PACKAGE_OPTIONS = [
  'Hourly · ₹2,200/hr',
  'Vehicle Shoot · ₹3,999',
  'Half Day · ₹8,500',
  'Wedding · Basic · ₹14,999',
  'Wedding · Silver · ₹44,999',
  'Wedding · Gold · ₹59,999',
  'Wedding · Platinum · ₹99,999',
  'Wedding · Luxe · Starts at ₹20,000',
  'Business · Customised Pricing',
];

const mapShootTypeToPackage = (typeStr) => {
  if (!typeStr) return '';
  const lower = typeStr.toLowerCase();
  const direct = PACKAGE_OPTIONS.find((opt) => opt.toLowerCase() === lower);
  if (direct) return direct;
  if (lower.includes('hourly')) return PACKAGE_OPTIONS[0];
  if (lower.includes('vehicle') || lower.includes('automotive') || lower.includes('car')) return PACKAGE_OPTIONS[1];
  if (lower.includes('half day') || lower.includes('four hours')) return PACKAGE_OPTIONS[2];
  if (lower.includes('basic')) return PACKAGE_OPTIONS[3];
  if (lower.includes('silver')) return PACKAGE_OPTIONS[4];
  if (lower.includes('gold')) return PACKAGE_OPTIONS[5];
  if (lower.includes('platinum')) return PACKAGE_OPTIONS[6];
  if (lower.includes('luxe')) return PACKAGE_OPTIONS[7];
  if (lower.includes('business') || lower.includes('brand') || lower.includes('corporate') || lower.includes('custom')) return PACKAGE_OPTIONS[8];
  return typeStr;
};

export default function ContactPageView() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const todayDate = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    subject: '',
    eventDate: '',
    eventStartTime: '',
    eventEndTime: '',
    city: 'Bengaluru',
    locality: '',
    message: '',
    website_trap: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [serverError, setServerError] = useState('');
  const [referenceId, setReferenceId] = useState('');

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const serviceParam = params.get('service');
      if (serviceParam) {
        const mapped = mapShootTypeToPackage(serviceParam);
        setFormData((prev) => ({ ...prev, subject: mapped || serviceParam }));
      }
    }
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (serverError) setServerError('');
  };

  const validate = () => {
    const errors = {};
    if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name (at least 2 characters).';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailRegex.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }

    const digitsOnly = formData.phone.replace(/\D/g, '');
    if (!formData.phone.trim() || digitsOnly.length < 10) {
      errors.phone = 'Please enter a valid 10-digit phone number.';
    }

    if (!formData.subject || !formData.subject.trim() || formData.subject === 'Select Occasion' || formData.subject === 'Select a package') {
      errors.subject = 'Please select a package.';
    }

    if (!formData.eventDate) {
      errors.eventDate = 'Please select your event / shoot date.';
    } else if (formData.eventDate < todayDate) {
      errors.eventDate = 'Shoot date cannot be in the past.';
    }

    if (!formData.eventStartTime) {
      errors.eventStartTime = 'Please select event start time.';
    }

    if (!formData.eventEndTime) {
      errors.eventEndTime = 'Please select event end time.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    if (formData.website_trap) {
      setSubmitSuccess(true);
      return;
    }

    setIsSubmitting(true);
    setServerError('');

    const payload = {
      customerName: formData.fullName.trim(),
      fullName: formData.fullName.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      companyName: formData.subject.trim(),
      selectedService: formData.subject.trim() || 'Hourly · ₹2,200/hr',
      serviceType: formData.subject.trim() || 'Hourly · ₹2,200/hr',
      package: formData.subject.trim(),
      eventDate: formData.eventDate,
      date: formData.eventDate,
      eventStartTime: formData.eventStartTime,
      eventEndTime: formData.eventEndTime,
      startTime: formData.eventStartTime,
      endTime: formData.eventEndTime,
      eventTime: formData.eventStartTime && formData.eventEndTime ? `${formData.eventStartTime} - ${formData.eventEndTime}` : formData.eventStartTime,
      city: formData.city.trim() || 'Bengaluru',
      locality: formData.locality.trim(),
      enquiryMessage: formData.message.trim() || 'No additional notes provided.',
      message: formData.message.trim() || 'No additional notes provided.',
      sourcePage: 'Contact Us Dedicated Page',
      source: 'contact_page',
    };

    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Unable to submit your message. Please try again.');
      }

      setSubmitSuccess(true);
      trackEnquiryConversion({ source: 'contact_page_form', service: payload.selectedService });
      setReferenceId(data.enquiry?.id || 'RX-' + Math.floor(100000 + Math.random() * 900000));
    } catch (err) {
      console.error('[ContactPage] Submission failed:', err);
      setServerError(err.message || 'Something went wrong. Please check your network and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      fullName: '',
      email: '',
      phone: '',
      subject: '',
      eventDate: '',
      eventStartTime: '',
      eventEndTime: '',
      city: 'Bengaluru',
      locality: '',
      message: '',
      website_trap: '',
    });
    setFormErrors({});
    setSubmitSuccess(false);
    setServerError('');
    setReferenceId('');
  };

  return (
    <div className="min-h-screen bg-[#080808] text-white flex flex-col selection:bg-primary-container selection:text-white">
      <Navbar
        onOpenMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
        isMobileMenuOpen={isMobileMenuOpen}
      />

      <MobileMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      <main className="flex-1 relative z-10 pt-28 sm:pt-36 pb-16 sm:pb-24 px-4 sm:px-6 md:px-margin max-w-7xl mx-auto w-full">
        <div
          className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[340px] sm:w-[600px] h-[340px] sm:h-[600px] rounded-full bg-gradient-to-br from-[#FF5E1E]/15 via-[#5c1d00]/05 to-transparent blur-3xl pointer-events-none -z-10"
          aria-hidden="true"
        />

        <nav className="mb-6 flex items-center gap-2 text-xs text-text-muted font-medium select-none" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-primary transition-colors">Home</Link>
          <span className="text-white/30">/</span>
          <span className="text-white">Contact Us</span>
        </nav>

        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white mb-4">
            Let&apos;s Connect with Our <span className="text-shimmer text-primary-container">Bengaluru Team</span>
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-text-muted leading-relaxed max-w-2xl mx-auto">
            Have questions about on-site iPhone 4K reel shoots, brand launches, weddings, or custom event packages? Reach out and we&apos;ll get back to you in minutes.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-start">
          
          <div className="order-2 lg:order-1 lg:col-span-5 space-y-6">
            <div className="rounded-3xl bg-[#110e13] border border-white/10 p-6 sm:p-8 shadow-[0_15px_40px_rgba(0,0,0,0.6)]">
              <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-primary-container" />
                <span>Direct Contact Information</span>
              </h2>

              <ul className="space-y-6">
                <li className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-primary-container">
                    <span className="material-symbols-outlined text-xl">location_on</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-text-muted uppercase tracking-wider">Production HQ</div>
                    <div className="text-sm sm:text-base font-semibold text-white mt-0.5">
                      Bengaluru, Karnataka, India
                    </div>
                  </div>
                </li>

                <li className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-primary-container">
                    <span className="material-symbols-outlined text-xl">phone_iphone</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-text-muted uppercase tracking-wider">Call / WhatsApp</div>
                    <a
                      href="tel:+919988338180"
                      className="text-sm sm:text-base font-bold text-white hover:text-primary transition-colors block mt-0.5"
                    >
                      +91 9988338180
                    </a>
                  </div>
                </li>

                <li className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-primary-container">
                    <span className="material-symbols-outlined text-xl">mail</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-text-muted uppercase tracking-wider">Email Support</div>
                    <a
                      href="mailto:contact@reelxpress.com"
                      className="text-sm sm:text-base font-bold text-white hover:text-primary transition-colors block mt-0.5"
                    >
                      contact@reelxpress.com
                    </a>
                  </div>
                </li>

                <li className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-primary-container">
                    <span className="material-symbols-outlined text-xl">schedule</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-text-muted uppercase tracking-wider">Operating Hours</div>
                    <div className="text-sm sm:text-base font-semibold text-white mt-0.5">
                      Monday – Sunday: 8:00 AM – 10:00 PM
                    </div>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-7">
            <div className="rounded-3xl bg-[#110e13] border border-white/10 p-6 sm:p-8 md:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative">
              
              {submitSuccess ? (
                <div className="py-10 text-center space-y-6 fade-in-content">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#FF5E1E] to-[#FF8800] text-white flex items-center justify-center mx-auto shadow-[0_0_35px_rgba(255,94,30,0.6)]">
                    <span className="material-symbols-outlined text-4xl">check_circle</span>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-widest text-primary-container">
                      INQUIRY SENT SUCCESSFULLY
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
                      Thank You, {formData.fullName}!
                    </h3>
                    <p className="text-sm sm:text-base text-text-muted max-w-md mx-auto leading-relaxed">
                      We have received your message. Our Bengaluru shoot coordinator will review your request and connect with you shortly.
                    </p>
                  </div>

                  {referenceId && (
                    <div className="inline-block px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-text-muted font-mono">
                      Reference ID: <span className="text-white font-bold">{referenceId}</span>
                    </div>
                  )}

                  <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="w-full sm:w-auto px-6 py-3 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-sm transition-all"
                    >
                      Send Another Message
                    </button>
                    <Link
                      href="/"
                      className="w-full sm:w-auto btn-glow-orange px-8 py-3 rounded-full font-bold text-sm tracking-wide uppercase text-white inline-flex items-center justify-center gap-2"
                    >
                      <span>Back to Home</span>
                      <span className="material-symbols-outlined text-sm">home</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight">Send Us a Message</h2>
                    <p className="text-xs sm:text-sm text-text-muted mt-1">
                      Fill out the form below and we will get back to you within 15–30 minutes.
                    </p>
                  </div>

                  {serverError && (
                    <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/50 text-red-200 text-xs sm:text-sm flex items-start gap-3">
                      <span className="material-symbols-outlined text-red-400 text-lg shrink-0 mt-0.5">error</span>
                      <div>
                        <strong className="block font-semibold">Submission failed</strong>
                        <span>{serverError}</span>
                      </div>
                    </div>
                  )}

                  <input
                    type="text"
                    name="website_trap"
                    value={formData.website_trap}
                    onChange={handleChange}
                    className="hidden"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                  />

                  <div>
                    <label htmlFor="fullName" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                      Full Name <span className="text-primary-container">*</span>
                    </label>
                    <input
                      type="text"
                      id="fullName"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      placeholder="e.g. Rahul Sharma"
                      className={`w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border ${
                        formErrors.fullName ? 'border-red-500 ring-1 ring-red-500' : 'border-white/15 focus:border-primary-container'
                      } text-white placeholder-text-muted/40 text-sm focus:outline-none transition-colors`}
                      required
                    />
                    {formErrors.fullName && (
                      <p className="text-red-400 text-xs mt-1 font-medium">{formErrors.fullName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="email" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                        Email Address <span className="text-primary-container">*</span>
                      </label>
                      <input
                        type="email"
                        id="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="rahul@example.com"
                        className={`w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border ${
                          formErrors.email ? 'border-red-500 ring-1 ring-red-500' : 'border-white/15 focus:border-primary-container'
                        } text-white placeholder-text-muted/40 text-sm focus:outline-none transition-colors`}
                        required
                      />
                      {formErrors.email && (
                        <p className="text-red-400 text-xs mt-1 font-medium">{formErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="phone" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                        Phone Number <span className="text-primary-container">*</span>
                      </label>
                      <input
                        type="tel"
                        id="phone"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="+91 98765 43210"
                        className={`w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border ${
                          formErrors.phone ? 'border-red-500 ring-1 ring-red-500' : 'border-white/15 focus:border-primary-container'
                        } text-white placeholder-text-muted/40 text-sm focus:outline-none transition-colors`}
                        required
                      />
                      {formErrors.phone && (
                        <p className="text-red-400 text-xs mt-1 font-medium">{formErrors.phone}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="subject" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                        Package Type <span className="text-primary-container">*</span>
                      </label>
                      <select
                        id="subject"
                        name="subject"
                        value={formData.subject}
                        onChange={handleChange}
                        className="w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border border-white/15 text-white text-sm focus:outline-none focus:border-primary-container transition-colors cursor-pointer"
                      >
                        <option value="" disabled>Select a package</option>
                        {PACKAGE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt} className="bg-[#110e13] text-white py-1">
                            {opt}
                          </option>
                        ))}
                        {formData.subject && !PACKAGE_OPTIONS.includes(formData.subject) && formData.subject !== 'Select a package' && (
                          <option value={formData.subject}>{formData.subject}</option>
                        )}
                      </select>
                      {formErrors.subject && (
                        <p className="text-red-400 text-xs mt-1 font-medium">{formErrors.subject}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="eventDate" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                        Event Date <span className="text-primary-container">*</span>
                      </label>
                      <input
                        type="date"
                        id="eventDate"
                        name="eventDate"
                        min={todayDate}
                        value={formData.eventDate}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border ${
                          formErrors.eventDate ? 'border-red-500 ring-1 ring-red-500' : 'border-white/15 focus:border-primary-container'
                        } text-white placeholder-text-muted/40 text-sm focus:outline-none transition-colors [color-scheme:dark]`}
                        required
                      />
                      {formErrors.eventDate && (
                        <p className="text-red-400 text-xs mt-1 font-medium">{formErrors.eventDate}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="eventStartTime" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                        Event Start Time <span className="text-primary-container">*</span>
                      </label>
                      <input
                        type="time"
                        id="eventStartTime"
                        name="eventStartTime"
                        value={formData.eventStartTime}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border ${
                          formErrors.eventStartTime ? 'border-red-500 ring-1 ring-red-500' : 'border-white/15 focus:border-primary-container'
                        } text-white placeholder-text-muted/40 text-sm focus:outline-none transition-colors [color-scheme:dark]`}
                        required
                      />
                      {formErrors.eventStartTime && (
                        <p className="text-red-400 text-xs mt-1 font-medium">{formErrors.eventStartTime}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="eventEndTime" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                        Event End Time <span className="text-primary-container">*</span>
                      </label>
                      <input
                        type="time"
                        id="eventEndTime"
                        name="eventEndTime"
                        value={formData.eventEndTime}
                        onChange={handleChange}
                        className={`w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border ${
                          formErrors.eventEndTime ? 'border-red-500 ring-1 ring-red-500' : 'border-white/15 focus:border-primary-container'
                        } text-white placeholder-text-muted/40 text-sm focus:outline-none transition-colors [color-scheme:dark]`}
                        required
                      />
                      {formErrors.eventEndTime && (
                        <p className="text-red-400 text-xs mt-1 font-medium">{formErrors.eventEndTime}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="city" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                        Select City <span className="text-primary-container">*</span>
                      </label>
                      <select
                        id="city"
                        name="city"
                        value={formData.city}
                        onChange={handleChange}
                        className="w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border border-white/15 text-white text-sm focus:outline-none focus:border-primary-container transition-colors cursor-pointer"
                        required
                      >
                        <option value="Bengaluru">Bengaluru (Default)</option>
                        <option value="Chennai">Chennai</option>
                        <option value="Hyderabad">Hyderabad</option>
                        <option value="Vizag">Vizag</option>
                        <option value="Mumbai">Mumbai</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="locality" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                        Locality / Area
                      </label>
                      <input
                        type="text"
                        id="locality"
                        name="locality"
                        value={formData.locality}
                        onChange={handleChange}
                        placeholder="e.g. Indiranagar, Koramangala, Anna Nagar..."
                        className="w-full px-4 py-3 sm:py-3.5 rounded-xl bg-[#09080b] border border-white/15 focus:border-primary-container text-white placeholder-text-muted/40 text-sm focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="message" className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-1.5">
                      Message / Notes <span className="text-text-muted/60 lowercase font-normal">(optional)</span>
                    </label>
                    <textarea
                      id="message"
                      name="message"
                      rows={4}
                      value={formData.message}
                      onChange={handleChange}
                      placeholder="Tell us about your event, location, shoot timings, or specific requirements..."
                      className="w-full px-4 py-3 rounded-xl bg-[#09080b] border border-white/15 focus:border-primary-container text-white placeholder-text-muted/40 text-sm focus:outline-none transition-colors resize-y"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full btn-glow-orange btn-shine-sweep group inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full font-bold text-white text-base tracking-wide uppercase transition-all shadow-lg min-h-[50px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none touch-manipulation"
                    >
                      {isSubmitting ? (
                        <>
                          <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                          </svg>
                          <span>Sending Message...</span>
                        </>
                      ) : (
                        <>
                          <span>SUBMIT MESSAGE</span>
                          <span className="material-symbols-outlined text-xl transition-transform duration-200 group-hover:translate-x-1">
                            send
                          </span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-center text-[11px] text-text-muted/70">
                    By submitting, you agree to our{' '}
                    <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link> and{' '}
                    <Link href="/terms" className="underline hover:text-white">Terms of Service</Link>.
                  </p>
                </form>
              )}
            </div>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}