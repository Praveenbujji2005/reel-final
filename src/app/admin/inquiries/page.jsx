'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  subscribeToEnquiries,
} from '@/lib/enquiries';
import { useAdminAuth } from '@/context/AdminAuthContext';
import GoogleCalendarSettingsModal, {
  GoogleCalendarIcon,
} from '@/components/admin/GoogleCalendarSettingsModal';

const PAGE_SIZE = 10;
const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'reelxpress-a862c';

function parseDateSafe(val) {
  if (!val) return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  if (typeof val === 'object' && typeof val.toDate === 'function') {
    try {
      const d = val.toDate();
      return isNaN(d.getTime()) ? null : d;
    } catch {}
  }
  if (typeof val === 'object' && val.seconds) {
    const d = new Date(val.seconds * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof val !== 'string') return null;
  const s = val.trim();
  if (!s) return null;

  if (s.includes('T') || s.includes(':')) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d;
  }

  const ymdOnly = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdOnly) {
    return new Date(parseInt(ymdOnly[1], 10), parseInt(ymdOnly[2], 10) - 1, parseInt(ymdOnly[3], 10));
  }

  const dmyOnly = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyOnly) {
    return new Date(parseInt(dmyOnly[3], 10), parseInt(dmyOnly[2], 10) - 1, parseInt(dmyOnly[1], 10));
  }

  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function isSameDay(d1, d2) {
  if (!d1 || !d2) return false;
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return fmt.format(d1) === fmt.format(d2);
  } catch {
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  }
}

function formatShootDateForCopy(rawDate) {
  if (!rawDate) return 'Not specified';
  const parsed = parseDateSafe(rawDate);
  if (!parsed) return String(rawDate).trim() || 'Not specified';
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  const weekday = parsed.toLocaleDateString('en-US', { weekday: 'long' });
  return `${day}-${month}-${year} (${weekday})`;
}

function formatTime12hForCopy(rawTime) {
  const s = String(rawTime || '').trim();
  if (!s) return '';
  const amPmMatch = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (amPmMatch) {
    const h = String(parseInt(amPmMatch[1], 10)).padStart(2, '0');
    return `${h}:${amPmMatch[2]} ${amPmMatch[3].toUpperCase()}`;
  }
  const match24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match24) return s;
  let hours = parseInt(match24[1], 10);
  const mins = match24[2];
  if (isNaN(hours) || hours < 0 || hours > 23) return s;
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${mins} ${period}`;
}

export function formatEnquiryDateTime(inq) {
  if (!inq) return 'Recent';
  let dateObj = null;
  const candidates = [
    inq.timestampDate,
    inq.timestamp,
    inq.createdAt,
    inq.updatedAt,
  ];

  for (const c of candidates) {
    if (!c) continue;
    if (c instanceof Date && !isNaN(c.getTime())) {
      dateObj = c;
      break;
    }
    if (typeof c === 'object' && typeof c.toDate === 'function') {
      try {
        const d = c.toDate();
        if (!isNaN(d.getTime())) {
          dateObj = d;
          break;
        }
      } catch {}
    }
    if (typeof c === 'object' && c.seconds) {
      const d = new Date(c.seconds * 1000);
      if (!isNaN(d.getTime())) {
        dateObj = d;
        break;
      }
    }
    if (typeof c === 'string' || typeof c === 'number') {
      const d = new Date(c);
      if (!isNaN(d.getTime())) {
        dateObj = d;
        break;
      }
    }
  }

  if (dateObj) {
    const datePart = dateObj.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timePart = dateObj.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} at ${timePart}`;
  }

  if (inq.formattedDate && inq.formattedTime) {
    return `${inq.formattedDate} at ${inq.formattedTime}`;
  }

  return inq.formattedDate || inq.createdAt || 'Recent';
}

export default function AdminInquiriesPage() {
  const { user } = useAdminAuth();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedInquiry, setSelectedInquiry] = useState(null);

  const [inquiryToDelete, setInquiryToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [copiedInquiryId, setCopiedInquiryId] = useState(null);

  const [calendarStatus, setCalendarStatus] = useState({
    configured: false,
    connected: false,
    email: null,
  });
  const [syncingInquiryId, setSyncingInquiryId] = useState(null);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [pendingCalendarEnquiry, setPendingCalendarEnquiry] = useState(null);
  const [validationModal, setValidationModal] = useState({
    isOpen: false,
    title: '',
    message: '',
  });

  const refreshCalendarStatus = async () => {
    try {
      const res = await fetch('/api/google-calendar/status');
      const data = await res.json();
      if (data.success) {
        setCalendarStatus({
          configured: Boolean(data.configured),
          connected: Boolean(data.connected),
          email: data.email || null,
        });
      }
    } catch (err) {
      console.warn('[AdminInquiries] Calendar status check notice:', err.message);
    }
  };

  useEffect(() => {
    refreshCalendarStatus();

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('calendar_connected') === 'true') {
        showToast('Google Calendar connected successfully!');
        window.history.replaceState({}, '', window.location.pathname);
        refreshCalendarStatus();
      }
    }
  }, []);

  const handleAddToCalendar = async (inq) => {
    if (!inq.eventDate || !String(inq.eventDate).trim()) {
      setValidationModal({
        isOpen: true,
        title: 'Shoot Date Missing',
        message: `Enquiry from "${inq.customerName || inq.fullName}" does not have a shoot date specified. Google Calendar requires an event date. Please update the enquiry with a valid shoot date.`,
      });
      return;
    }

    if (inq.googleCalendarSyncStatus === 'synced' && inq.googleCalendarEventUrl) {
      window.open(inq.googleCalendarEventUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (!calendarStatus?.connected) {
      setPendingCalendarEnquiry(inq);
      setIsCalendarModalOpen(true);
      return;
    }

    setSyncingInquiryId(inq.id);
    try {
      const res = await fetch('/api/google-calendar/sync-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enquiryId: inq.id }),
      });
      const data = await res.json();

      if (data.success) {
        setInquiries((prev) =>
          prev.map((item) =>
            item.id === inq.id
              ? {
                  ...item,
                  googleCalendarEventId: data.eventId,
                  googleCalendarSyncStatus: 'synced',
                  googleCalendarSyncedAt: data.syncedAt,
                  googleCalendarEventUrl: data.eventUrl,
                }
              : item
          )
        );

        if (selectedInquiry?.id === inq.id) {
          setSelectedInquiry((prev) => ({
            ...prev,
            googleCalendarEventId: data.eventId,
            googleCalendarSyncStatus: 'synced',
            googleCalendarSyncedAt: data.syncedAt,
            googleCalendarEventUrl: data.eventUrl,
          }));
        }

        showToast(data.message || 'Event added to Google Calendar!');
      } else {
        if (data.error === 'NOT_CONNECTED' || data.error === 'AUTH_EXPIRED') {
          setPendingCalendarEnquiry(inq);
          setIsCalendarModalOpen(true);
        } else if (data.error === 'MISSING_DATE' || data.error === 'INVALID_DATE') {
          setValidationModal({
            isOpen: true,
            title: 'Shoot Date Validation',
            message: data.message,
          });
        } else {
          showToast(data.message || 'Failed to add event to Google Calendar.');
          setInquiries((prev) =>
            prev.map((item) =>
              item.id === inq.id ? { ...item, googleCalendarSyncStatus: 'failed' } : item
            )
          );
        }
      }
    } catch (err) {
      showToast(err.message || 'Network error while adding event to Google Calendar.');
    } finally {
      setSyncingInquiryId(null);
    }
  };

  useEffect(() => {
    if (selectedInquiry || inquiryToDelete) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      if (typeof window !== 'undefined' && window.lenis && typeof window.lenis.stop === 'function') {
        window.lenis.stop();
      }
      return () => {
        document.body.style.overflow = originalOverflow;
        if (typeof window !== 'undefined' && window.lenis && typeof window.lenis.start === 'function') {
          window.lenis.start();
        }
      };
    }
  }, [selectedInquiry, inquiryToDelete]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleCopyEnquiry = (inq, e) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (!inq) return;

    const name = (inq.customerName || inq.fullName || 'Client').trim();
    const phone = (inq.phone || 'Not provided').trim();
    const occasion = (inq.selectedService || inq.serviceType || 'General Shoot').trim();
    const city = (inq.city || 'Bengaluru').trim();
    const shootDate = formatShootDateForCopy(inq.eventDate || inq.date);

    let rawStart = (inq.eventStartTime || inq.startTime || '').trim();
    let rawEnd = (inq.eventEndTime || inq.endTime || '').trim();
    const combinedTime = (inq.eventTime || inq.time || '').trim();
    if ((!rawStart || !rawEnd) && combinedTime.includes('-')) {
      const parts = combinedTime.split(/\s*-\s*/);
      if (!rawStart && parts[0]) rawStart = parts[0].trim();
      if (!rawEnd && parts[1]) rawEnd = parts[1].trim();
    } else if (!rawStart && combinedTime) {
      rawStart = combinedTime;
    }

    const startTime = formatTime12hForCopy(rawStart) || 'Not specified';
    const endTime = formatTime12hForCopy(rawEnd) || 'Not specified';

    const messageText = String(inq.enquiryMessage || inq.message || inq.notes || '');
    const mapUrlInMessage = messageText.match(/https?:\/\/\S+/)?.[0] || '';
    const locationValue =
      (
        inq.locationUrl ||
        inq.googleMapsUrl ||
        inq.location ||
        inq.locality ||
        inq.area ||
        mapUrlInMessage ||
        ''
      ).trim() || city;

    const detailsText = [
      `Name : ${name}`,
      `Phone : ${phone}`,
      `Occasion: ${occasion}`,
      `City: ${city}`,
      `Shoot Date: ${shootDate}`,
      `Start Time: ${startTime}`,
      `End Time: ${endTime}`,
      `location - ${locationValue}`,
    ].join('\n');

    const onSuccess = () => {
      setCopiedInquiryId(inq.id);
      showToast(`Copied enquiry details for ${name}!`);
      setTimeout(() => {
        setCopiedInquiryId((curr) => (curr === inq.id ? null : curr));
      }, 2000);
    };

    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(detailsText).then(onSuccess).catch(() => {
        try {
          const textarea = document.createElement('textarea');
          textarea.value = detailsText;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.focus();
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
          onSuccess();
        } catch (err) {
          console.warn('Copy failed:', err);
        }
      });
    } else {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = detailsText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        onSuccess();
      } catch (err) {
        console.warn('Copy failed:', err);
      }
    }
  };

  const manualRefresh = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/enquiries');
      const data = await res.json();
      if (data.success && Array.isArray(data.enquiries)) {
        setInquiries(data.enquiries);
        setErrorNotice(null);
        setIsConnected(true);
      } else {
        throw new Error(data.error || 'Failed to refresh.');
      }
    } catch (err) {
      console.error('Refresh error:', err);
      showToast(err.message || 'Refresh failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setErrorNotice(null);

    fetch('/api/enquiries')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!isMounted) return;
        if (!res.ok || !data.success) {
          setErrorNotice(data.error || 'Firestore database is not accessible.');
          setIsConnected(false);
          setLoading(false);
        } else if (Array.isArray(data.enquiries)) {
          setInquiries(data.enquiries);
          setIsConnected(true);
          setErrorNotice(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.warn('API enquiries check notice:', err);
      });

    const unsubscribe = subscribeToEnquiries({
      onData: (data) => {
        if (!isMounted) return;
        if (Array.isArray(data) && data.length > 0) {
          setInquiries(data);
          setIsConnected(true);
          setErrorNotice(null);
          setLoading(false);
        }
      },
      onError: (err) => {
        if (!isMounted) return;
        console.warn('[AdminInquiries] Real-time listener notice:', err);
        const errMsg = err?.message || String(err);
        if (errMsg.includes('database (default) does not exist') || errMsg.includes('NOT_FOUND') || errMsg.includes('not-found')) {
          setErrorNotice(
            `Firestore database (default) is not created yet in Firebase project "${FIREBASE_PROJECT_ID}". Please click "Create database" in the Firebase Console.`
          );
        } else if (errMsg.includes('permission') || errMsg.includes('PERMISSION_DENIED')) {
          setErrorNotice(
            'Firestore permission denied. Please verify your Firestore Security Rules allow read/write to the "enquiries" collection.'
          );
        } else {
          setErrorNotice(errMsg);
        }
        setIsConnected(false);
        setLoading(false);
      },
    });

    return () => {
      isMounted = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const syncToCloud = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/enquiries', { method: 'PUT' });
      const data = await res.json();
      if (data.success) {
        if (data.syncedCount > 0) {
          showToast(`Successfully synced ${data.syncedCount} enquiry(ies) to Cloud Firestore!`);
        } else if (data.totalUnsynced === 0) {
          showToast('All enquiries are already synced with Cloud Firestore.');
        } else {
          showToast(`Database instance pending creation in Firebase Console. Click "Create Database" link above.`);
        }
        await manualRefresh();
      }
    } catch (err) {
      showToast('Sync error: ' + err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    setActionLoading(true);
    try {
      await fetch('/api/enquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus, adminEmail: user?.email || 'admin@reelxpress.com' }),
      });
      showToast(`Status updated to "${newStatus}".`);
      setInquiries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
      );
      if (selectedInquiry?.id === id) {
        setSelectedInquiry((prev) => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      alert(err.message || 'Status update failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!inquiryToDelete) return;
    setActionLoading(true);
    try {
      await fetch(`/api/enquiries?id=${encodeURIComponent(inquiryToDelete.id)}`, {
        method: 'DELETE',
      });
      showToast('Enquiry permanently deleted.');
      setInquiries((prev) => prev.filter((item) => item.id !== inquiryToDelete.id));
      if (selectedInquiry?.id === inquiryToDelete.id) {
        setSelectedInquiry(null);
      }
      setInquiryToDelete(null);
    } catch (err) {
      alert(err.message || 'Delete failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const exportToCSV = () => {
    if (!filteredInquiries.length) {
      showToast('No enquiries available to export.');
      return;
    }
    const headers = [
      'Ref ID',
      'Customer Name',
      'Email',
      'Phone',
      'Selected Package / Service',
      'Event Date',
      'Event Start Time',
      'Event End Time',
      'City',
      'Locality',
      'Status',
      'Submitted Date',
      'Google Calendar Sync',
      'Google Calendar Event URL',
      'Message / Notes',
    ];

    const rows = filteredInquiries.map((inq) => [
      `"${(inq.id || '').replace(/"/g, '""')}"`,
      `"${(inq.customerName || inq.fullName || '').replace(/"/g, '""')}"`,
      `"${(inq.email || '').replace(/"/g, '""')}"`,
      `"${(inq.phone || '').replace(/"/g, '""')}"`,
      `"${(inq.selectedService || inq.package || inq.companyName || '').replace(/"/g, '""')}"`,
      `"${(inq.eventDate || inq.date || '').replace(/"/g, '""')}"`,
      `"${(inq.eventStartTime || inq.startTime || '').replace(/"/g, '""')}"`,
      `"${(inq.eventEndTime || inq.endTime || '').replace(/"/g, '""')}"`,
      `"${(inq.city || 'Bengaluru').replace(/"/g, '""')}"`,
      `"${(inq.locality || '').replace(/"/g, '""')}"`,
      `"${(inq.status || 'New').replace(/"/g, '""')}"`,
      `"${formatEnquiryDateTime(inq).replace(/"/g, '""')}"`,
      `"${(inq.googleCalendarSyncStatus || 'not_synced').replace(/"/g, '""')}"`,
      `"${(inq.googleCalendarEventUrl || '').replace(/"/g, '""')}"`,
      `"${(inq.enquiryMessage || inq.message || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `reelxpress-inquiries-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${filteredInquiries.length} enquiry(ies) to CSV!`);
  };

  const filteredInquiries = useMemo(() => {
    let result = [...inquiries];

    if (search.trim()) {
      const term = search.toLowerCase().trim();
      result = result.filter(
        (inq) =>
          (inq.customerName && inq.customerName.toLowerCase().includes(term)) ||
          (inq.fullName && inq.fullName.toLowerCase().includes(term)) ||
          (inq.email && inq.email.toLowerCase().includes(term)) ||
          (inq.phone && inq.phone.toLowerCase().includes(term)) ||
          (inq.companyName && inq.companyName.toLowerCase().includes(term)) ||
          (inq.selectedService && inq.selectedService.toLowerCase().includes(term)) ||
          (inq.eventDate && inq.eventDate.toLowerCase().includes(term)) ||
          (inq.city && inq.city.toLowerCase().includes(term)) ||
          (inq.locality && inq.locality.toLowerCase().includes(term)) ||
          (inq.enquiryMessage && inq.enquiryMessage.toLowerCase().includes(term))
      );
    }

    if (statusFilter !== 'all') {
      const target = statusFilter.toLowerCase();
      result = result.filter((inq) => (inq.status || '').toLowerCase() === target);
    }

    if (dateFilter !== 'all') {
      const now = new Date();
      result = result.filter((inq) => {
        const candidateDates = [
          parseDateSafe(inq.createdAt),
          parseDateSafe(inq.timestampDate),
          parseDateSafe(inq.timestamp),
          parseDateSafe(inq.eventDate),
          parseDateSafe(inq.date),
          parseDateSafe(inq.updatedAt),
        ].filter(Boolean);

        if (candidateDates.length === 0) return false;

        if (dateFilter === 'today') {
          return candidateDates.some((d) => isSameDay(d, now));
        } else if (dateFilter === 'this_week') {
          const nowMs = now.getTime();
          const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
          return candidateDates.some((d) => {
            const diff = nowMs - d.getTime();
            return diff >= -1 * 24 * 60 * 60 * 1000 && diff <= sevenDaysMs;
          });
        } else if (dateFilter === 'this_month') {
          return candidateDates.some((d) => {
            return (
              d.getFullYear() === now.getFullYear() &&
              d.getMonth() === now.getMonth()
            );
          });
        }
        return true;
      });
    }

    result.sort((a, b) => {
      const timeA = new Date(a.createdAt || a.timestampDate || 0).getTime();
      const timeB = new Date(b.createdAt || b.timestampDate || 0).getTime();
      return sortBy === 'oldest' ? timeA - timeB : timeB - timeA;
    });

    return result;
  }, [inquiries, search, statusFilter, dateFilter, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, dateFilter, sortBy]);

  const totalItems = filteredInquiries.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const paginatedInquiries = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredInquiries.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredInquiries, currentPage]);

  return (
    <div className="space-y-6 select-none">
      {toastMessage && (
        <div className="fixed top-6 right-6 z-[100050] px-5 py-3 rounded-2xl bg-emerald-950/95 border border-emerald-500/50 text-white text-sm shadow-[0_15px_40px_rgba(0,0,0,0.8)] flex items-center gap-2.5 animate-fadeIn">
          <span className="material-symbols-outlined text-emerald-400">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2.5 mb-2">
            {isConnected ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Live Firestore Synced</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Server &amp; Cloud Buffer Active</span>
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Customer Enquiries &amp; Bookings
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Real-time Firestore sync with automated customer tracking, status updates, and WhatsApp integration.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          <button
            onClick={() => {
              setPendingCalendarEnquiry(null);
              setIsCalendarModalOpen(true);
            }}
            className={`px-4 py-2.5 rounded-xl border font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all active:scale-95 shadow-md ${
              calendarStatus?.connected
                ? 'bg-[#4285F4]/15 border-[#4285F4]/40 text-[#8ab4f8]'
                : 'bg-white/[0.06] border-white/15 text-white/80'
            }`}
            title="Google Calendar Integration Settings"
          >
            <GoogleCalendarIcon className="w-4 h-4 text-[#4285F4]" />
            <span>
              {calendarStatus?.connected
                ? `Calendar: ${calendarStatus.email ? calendarStatus.email.split('@')[0] : 'Connected'}`
                : 'Google Calendar'}
            </span>
            {calendarStatus?.connected ? (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-amber-400 ml-0.5" />
            )}
          </button>

          <button
            onClick={exportToCSV}
            className="px-4 py-2.5 rounded-xl bg-emerald-600/90 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all active:scale-95 shadow-md"
            title="Download inquiries as a CSV spreadsheet"
          >
            <span className="material-symbols-outlined text-sm">download</span>
            <span>Export CSV</span>
          </button>

          <button
            onClick={syncToCloud}
            disabled={syncing}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F28C3C] to-[#DC6A2C] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-60 shadow-[0_0_15px_rgba(242,140,60,0.3)]"
            title="Upload pending server enquiries to Cloud Firestore"
          >
            <span className={`material-symbols-outlined text-sm ${syncing ? 'animate-spin' : ''}`}>cloud_upload</span>
            <span>{syncing ? 'Syncing...' : 'Sync Firestore'}</span>
          </button>

          <button
            onClick={manualRefresh}
            className="px-4 py-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-white font-medium text-sm flex items-center gap-2 cursor-pointer transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-sm">refresh</span>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorNotice && (
        <div className="p-5 rounded-2xl bg-amber-950/60 border border-amber-500/50 text-amber-100 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fadeIn">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-amber-400 text-2xl shrink-0 mt-0.5">
              database
            </span>
            <div>
              <div className="font-bold text-amber-200 text-sm">
                Cloud Firestore Setup Step Required
              </div>
              <p className="text-xs text-amber-200/90 mt-1 leading-relaxed">
                {errorNotice}
              </p>
            </div>
          </div>
          <a
            href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 rounded-xl bg-amber-500 text-black font-bold text-xs tracking-wider uppercase whitespace-nowrap flex items-center gap-1.5 transition-all shrink-0"
          >
            <span>Open Firebase Console</span>
            <span className="material-symbols-outlined text-sm">open_in_new</span>
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-2xl bg-[#151215] border border-white/10 shadow-lg">
        <div className="md:col-span-4 relative">
          <input
            type="text"
            placeholder="Search by name, email, phone, service, date..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0c0a0c] border border-white/15 text-white placeholder:text-text-muted/40 focus:border-[#F28C3C] focus:outline-none text-sm transition-all"
          />
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-white/40 text-lg">
            search
          </span>
        </div>

        <div className="md:col-span-4 flex items-center gap-1 p-1 rounded-xl bg-[#0c0a0c] border border-white/10 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {['all', 'New', 'Contacted', 'Booked', 'Lost'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st.toLowerCase())}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap text-center ${
                statusFilter === st.toLowerCase()
                  ? 'bg-gradient-to-r from-[#F28C3C] to-[#DC6A2C] text-white shadow-sm'
                  : 'text-white/60'
              }`}
            >
              {st === 'all' ? 'All' : st}
            </button>
          ))}
        </div>

        <div className="md:col-span-2">
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0c0a0c] border border-white/15 text-white text-xs font-semibold focus:border-[#F28C3C] focus:outline-none cursor-pointer"
          >
            <option value="all">Dates: All Time</option>
            <option value="today">Dates: Today</option>
            <option value="this_week">Dates: Last 7 Days</option>
            <option value="this_month">Dates: This Month</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[#0c0a0c] border border-white/15 text-white text-xs font-semibold focus:border-[#F28C3C] focus:outline-none cursor-pointer"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
          </select>
        </div>
      </div>

      <div className="rounded-3xl bg-[#151215] border border-white/10 overflow-hidden shadow-xl">
        {loading ? (
          <div className="py-20 text-center text-text-muted text-sm">
            <div className="w-8 h-8 border-2 border-[#F28C3C] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            Connecting to Firestore database...
          </div>
        ) : paginatedInquiries.length === 0 ? (
          <div className="py-20 text-center text-text-muted text-sm px-4">
            <span className="material-symbols-outlined text-4xl text-white/20 mb-2 block">
              inbox
            </span>
            No customer enquiries match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0e0b0e] border-b border-white/10 text-xs uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Customer / Brand</th>
                  <th className="py-3.5 px-4 font-semibold">Contact Details</th>
                  <th className="py-3.5 px-4 font-semibold">Selected Service</th>
                  <th className="py-3.5 px-4 font-semibold">Shoot Date &amp; City</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(paginatedInquiries ?? []).map((inq, idx) => {
                  const sanitizedPhone = (inq.phone || '').replace(/\D/g, '');
                  const waNumber = sanitizedPhone.startsWith('91') ? sanitizedPhone : `91${sanitizedPhone}`;
                  const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(
                    `Hello ${inq.customerName || inq.fullName}! Thank you for choosing reelXpress. We received your booking enquiry for "${inq.selectedService || inq.serviceType}".`
                  )}`;
                  const mailLink = `mailto:${inq.email}?subject=${encodeURIComponent(
                    `reelXpress Booking Confirmation - ${inq.selectedService || inq.serviceType}`
                  )}&body=${encodeURIComponent(
                    `Hi ${inq.customerName || inq.fullName},\n\nThank you for reaching out to reelXpress regarding your booking for ${inq.selectedService || inq.serviceType}.\n\nOur Bengaluru shoot crew is ready to assist you!`
                  )}`;

                  const currentStatus = (inq.status || 'New').toLowerCase();

                  return (
                    <tr
                      key={inq.id ?? `inq-${idx}`}
                      className="transition-colors group cursor-pointer"
                      onClick={() => setSelectedInquiry(inq)}
                    >
                      <td className="py-4 px-5">
                        <div className="font-extrabold text-white text-base">
                          {inq.customerName || inq.fullName}
                        </div>
                        {inq.companyName && (
                          <div className="text-xs text-[#F28C3C] font-medium mt-0.5">
                            🏢 {inq.companyName}
                          </div>
                        )}
                        <div className="text-[11px] text-text-muted mt-0.5 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px] text-text-muted shrink-0">schedule</span>
                          <span>{formatEnquiryDateTime(inq)}</span>
                        </div>
                        {inq.cloudSynced ? (
                          <div className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-semibold mt-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>Cloud Synced</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 text-[10px] text-amber-400 font-semibold mt-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                            <span>Local Buffer</span>
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5 text-xs text-white/90">
                          <span className="material-symbols-outlined text-[15px] text-[#F28C3C]">mail</span>
                          <a href={mailLink} className="">{inq.email}</a>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-white/90 mt-1">
                          <span className="material-symbols-outlined text-[15px] text-emerald-400">call</span>
                          <a href={`tel:${inq.phone}`} className="">{inq.phone}</a>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="text-xs font-semibold text-white/90 max-w-[220px] truncate" title={inq.selectedService || inq.serviceType}>
                          {inq.selectedService || inq.serviceType}
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Source: {inq.sourcePage || inq.source || 'Website'}
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="text-xs text-white">
                          📅 {inq.eventDate || 'Date not specified'}
                        </div>
                        {(inq.eventStartTime || inq.startTime || inq.eventEndTime || inq.endTime) && (
                          <div className="text-[11px] text-[#F28C3C] mt-0.5 font-medium">
                            ⏰ {inq.eventStartTime || inq.startTime || '--:--'} - {inq.eventEndTime || inq.endTime || '--:--'}
                          </div>
                        )}
                        <div className="text-[11px] text-text-muted mt-0.5">
                          📍 {inq.locality ? `${inq.locality}, ` : ''}{inq.city || 'Bengaluru'}
                        </div>
                        {inq.googleCalendarSyncStatus === 'synced' ? (
                          <div className="mt-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#4285F4] bg-[#4285F4]/10 border border-[#4285F4]/30 px-2 py-0.5 rounded-full" title={`Synced: ${inq.googleCalendarSyncedAt || ''}`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              <span>Synced</span>
                            </span>
                          </div>
                        ) : inq.googleCalendarSyncStatus === 'failed' ? (
                          <div className="mt-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-400 bg-red-500/10 border border-red-500/30 px-2 py-0.5 rounded-full" title="Calendar sync failed">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                              <span>Sync Failed</span>
                            </span>
                          </div>
                        ) : null}
                      </td>

                      <td className="py-4 px-4" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={
                            currentStatus === 'completed' || currentStatus === 'resolved'
                              ? 'Completed'
                              : currentStatus === 'contacted'
                              ? 'Contacted'
                              : currentStatus === 'booked'
                              ? 'Booked'
                              : currentStatus === 'lost'
                              ? 'Lost'
                              : 'New'
                          }
                          disabled={actionLoading}
                          onChange={(e) => handleStatusChange(inq.id, e.target.value)}
                          className={`text-xs font-bold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none uppercase tracking-wider ${
                            currentStatus === 'new'
                              ? 'bg-[#F28C3C]/20 text-[#F28C3C] border-[#F28C3C]/40'
                              : currentStatus === 'contacted'
                              ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                              : currentStatus === 'booked'
                              ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                              : currentStatus === 'lost'
                              ? 'bg-zinc-600/30 text-zinc-300 border-zinc-500/40'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          <option value="New" className="bg-[#151215] text-[#F28C3C]">NEW</option>
                          <option value="Contacted" className="bg-[#151215] text-blue-300">CONTACTED</option>
                          <option value="Booked" className="bg-[#151215] text-purple-300">BOOKED</option>
                          <option value="Lost" className="bg-[#151215] text-zinc-400">LOST</option>
                          <option value="Completed" className="bg-[#151215] text-emerald-300">COMPLETED</option>
                        </select>
                      </td>

                      <td className="py-4 px-5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Chat on WhatsApp"
                            className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 transition-colors"
                          >
                            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                              <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.81 13.47 3.81 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.34C9.36 7.34 9.09 7.4 8.87 7.65C8.64 7.89 8 8.49 8 9.72C8 10.95 8.89 12.14 9.01 12.3C9.14 12.46 10.77 14.96 13.25 16.03C13.84 16.29 14.3 16.44 14.66 16.55C15.25 16.74 15.79 16.71 16.22 16.65C16.7 16.58 17.69 16.05 17.89 15.48C18.1 14.9 18.1 14.41 18.04 14.31C17.97 14.2 17.8 14.14 17.55 14.02C17.3 13.89 16.07 13.29 15.84 13.21C15.62 13.12 15.45 13.08 15.29 13.33C15.12 13.57 14.64 14.14 14.5 14.31C14.35 14.47 14.21 14.49 13.96 14.37C13.71 14.24 12.89 13.98 11.93 13.12C11.18 12.45 10.67 11.63 10.53 11.38C10.38 11.13 10.51 11 10.64 10.87C10.75 10.76 10.89 10.58 11.01 10.43C11.14 10.29 11.18 10.18 11.26 10.02C11.35 9.85 11.3 9.71 11.24 9.58C11.18 9.46 10.7 8.28 10.5 7.79C10.3 7.31 10.1 7.38 9.95 7.37C9.81 7.36 9.67 7.34 9.53 7.34Z" />
                            </svg>
                          </a>

                          {inq.googleCalendarSyncStatus === 'synced' ? (
                            <a
                              href={inq.googleCalendarEventUrl || 'https://calendar.google.com'}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="View in Google Calendar (Synced)"
                              className="p-2 rounded-lg bg-[#4285F4]/15 text-[#4285F4] transition-colors relative group cursor-pointer inline-flex items-center justify-center"
                            >
                              <GoogleCalendarIcon className="w-4 h-4" />
                              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#120f12]" title="Synced to Google Calendar" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAddToCalendar(inq)}
                              disabled={syncingInquiryId === inq.id}
                              title={
                                inq.googleCalendarSyncStatus === 'failed'
                                  ? 'Sync Failed - Click to Retry'
                                  : !inq.eventDate
                                  ? 'Add to Google Calendar (Shoot date required)'
                                  : 'Add to Google Calendar'
                              }
                              className={`p-2 rounded-lg transition-colors cursor-pointer relative inline-flex items-center justify-center ${
                                inq.googleCalendarSyncStatus === 'failed'
                                  ? 'bg-red-500/15 text-red-400'
                                  : 'bg-[#4285F4]/15 text-[#4285F4]'
                              } disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                              {syncingInquiryId === inq.id ? (
                                <span className="w-4 h-4 border-2 border-[#4285F4] border-t-transparent rounded-full animate-spin inline-block" />
                              ) : (
                                <GoogleCalendarIcon className="w-4 h-4" />
                              )}
                              {inq.googleCalendarSyncStatus === 'failed' && (
                                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-400 ring-2 ring-[#120f12]" title="Sync Failed" />
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => handleCopyEnquiry(inq, e)}
                            title={copiedInquiryId === inq.id ? 'Copied to clipboard!' : 'Copy Enquiry Details'}
                            className={`p-2 rounded-lg transition-all cursor-pointer relative inline-flex items-center justify-center ${
                              copiedInquiryId === inq.id
                                ? 'bg-emerald-500/25 border border-emerald-500/50 text-emerald-300'
                                : 'bg-white/10 text-white/80 border border-white/5'
                            }`}
                          >
                            <span className="material-symbols-outlined text-sm">
                              {copiedInquiryId === inq.id ? 'check' : 'content_copy'}
                            </span>
                          </button>

                          <a
                            href={mailLink}
                            title="Email Customer"
                            className="p-2 rounded-lg bg-blue-500/15 text-blue-400 transition-colors"
                          >
                            <span className="material-symbols-outlined text-sm">mail</span>
                          </a>

                          <button
                            onClick={() => setInquiryToDelete(inq)}
                            title="Delete Enquiry"
                            className="p-2 rounded-lg bg-red-500/15 text-red-400 transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalItems > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-t border-white/10 text-xs text-text-muted bg-[#0c0a0c]">
            <div>
              Showing <span className="text-white font-bold">{(currentPage - 1) * PAGE_SIZE + 1}</span> to{' '}
              <span className="text-white font-bold">{Math.min(currentPage * PAGE_SIZE, totalItems)}</span> of{' '}
              <span className="text-white font-bold">{totalItems}</span> enquiries
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all cursor-pointer flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-xs">chevron_left</span>
                <span>Previous</span>
              </button>

              <span className="px-2 text-white font-medium">
                Page {currentPage} of {totalPages}
              </span>

              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all cursor-pointer flex items-center gap-1"
              >
                <span>Next</span>
                <span className="material-symbols-outlined text-xs">chevron_right</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedInquiry && (
        <div
          data-lenis-prevent
          onWheel={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[100040] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
        >
          <div
            data-lenis-prevent
            onWheel={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-[#151215] border border-white/15 p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto"
          >
            <button
              onClick={() => setSelectedInquiry(null)}
              className="absolute top-5 right-5 p-2 rounded-full text-white/60 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined">close</span>
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-[#F28C3C]/20 text-[#F28C3C] flex items-center justify-center font-extrabold text-lg">
                {(selectedInquiry.customerName || selectedInquiry.fullName || 'C').charAt(0)}
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-white">
                  {selectedInquiry.customerName || selectedInquiry.fullName}
                </h3>
                <p className="text-xs text-text-muted">
                  Enquiry ID: <code className="text-white/80 font-mono">{selectedInquiry.id}</code>
                </p>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                    Phone / WhatsApp
                  </span>
                  <a
                    href={`tel:${selectedInquiry.phone}`}
                    className="text-white font-semibold"
                  >
                    {selectedInquiry.phone}
                  </a>
                </div>

                <div>
                  <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                    Email Address
                  </span>
                  <a
                    href={`mailto:${selectedInquiry.email}`}
                    className="text-white font-semibold break-all"
                  >
                    {selectedInquiry.email}
                  </a>
                </div>

                <div>
                  <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                    Shoot Date
                  </span>
                  <span className="text-white font-semibold">
                    {selectedInquiry.eventDate || 'Not specified'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                    Event Time
                  </span>
                  <span className="text-white font-semibold">
                    {(selectedInquiry.eventStartTime || selectedInquiry.startTime || selectedInquiry.eventEndTime || selectedInquiry.endTime)
                      ? `${selectedInquiry.eventStartTime || selectedInquiry.startTime || '--:--'} - ${selectedInquiry.eventEndTime || selectedInquiry.endTime || '--:--'}`
                      : 'Not specified'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                    Location / City &amp; Locality
                  </span>
                  <span className="text-white font-semibold">
                    {selectedInquiry.locality ? `${selectedInquiry.locality}, ` : ''}{selectedInquiry.city || 'Bengaluru'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                    Enquiry Received (IST)
                  </span>
                  <span className="text-white font-semibold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-[#F28C3C]">schedule</span>
                    <span>{formatEnquiryDateTime(selectedInquiry)}</span>
                  </span>
                </div>

                {selectedInquiry.companyName && (
                  <div className="col-span-2">
                    <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                      Company / Brand
                    </span>
                    <span className="text-[#F28C3C] font-bold">
                      {selectedInquiry.companyName}
                    </span>
                  </div>
                )}

                <div className="col-span-2 p-3.5 rounded-xl bg-[#4285F4]/10 border border-[#4285F4]/25 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GoogleCalendarIcon className="w-5 h-5 text-[#4285F4] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Google Calendar:</span>
                        {selectedInquiry.googleCalendarSyncStatus === 'synced' ? (
                          <span className="text-emerald-400 font-extrabold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Synced
                          </span>
                        ) : selectedInquiry.googleCalendarSyncStatus === 'failed' ? (
                          <span className="text-red-400 font-extrabold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-400" /> Sync Failed
                          </span>
                        ) : (
                          <span className="text-zinc-400">Not Synced</span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {selectedInquiry.googleCalendarSyncStatus === 'synced'
                          ? `Synced on ${new Date(selectedInquiry.googleCalendarSyncedAt || Date.now()).toLocaleDateString()}`
                          : selectedInquiry.eventDate
                          ? `Ready to schedule for ${selectedInquiry.eventDate}`
                          : 'Shoot date required before syncing'}
                      </div>
                    </div>
                  </div>

                  {selectedInquiry.googleCalendarSyncStatus === 'synced' ? (
                    <a
                      href={selectedInquiry.googleCalendarEventUrl || 'https://calendar.google.com'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#4285F4] text-white text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1"
                    >
                      <span>View Event</span>
                      <span className="material-symbols-outlined text-xs">open_in_new</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAddToCalendar(selectedInquiry)}
                      disabled={syncingInquiryId === selectedInquiry.id}
                      className="px-3 py-1.5 rounded-lg bg-[#4285F4] text-white text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {syncingInquiryId === selectedInquiry.id ? (
                        <>
                          <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Adding...</span>
                        </>
                      ) : (
                        <>
                          <GoogleCalendarIcon className="w-3.5 h-3.5" />
                          <span>Add to Calendar</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                  Selected Shoot Service
                </span>
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 font-semibold text-[#F28C3C]">
                  {selectedInquiry.selectedService || selectedInquiry.serviceType}
                </div>
              </div>

              <div>
                <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-1">
                  Customer Enquiry Message
                </span>
                <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 text-white/90 leading-relaxed whitespace-pre-wrap">
                  {selectedInquiry.enquiryMessage || selectedInquiry.message || 'No additional notes provided.'}
                </div>
              </div>

              <div className="pt-2">
                <span className="text-[11px] uppercase tracking-wider text-text-muted font-bold block mb-2">
                  Update Enquiry Status
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {['New', 'Contacted', 'Booked', 'Lost', 'Completed'].map((st) => {
                    const isSelected = (selectedInquiry.status || '').toLowerCase() === st.toLowerCase();
                    return (
                      <button
                        key={st}
                        onClick={() => handleStatusChange(selectedInquiry.id, st)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer text-center ${
                          isSelected
                            ? 'bg-[#F28C3C] text-white shadow-md'
                            : 'bg-white/10 text-white/70'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-white/10 flex flex-wrap gap-3">
              <a
                href={`https://wa.me/${(selectedInquiry.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(
                  `Hello ${selectedInquiry.customerName || selectedInquiry.fullName}! Thank you for contacting reelXpress.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[140px] py-3 px-4 rounded-xl bg-[#25D366] text-white font-bold text-xs tracking-wide flex items-center justify-center gap-2 shadow-lg"
              >
                <span>Chat on WhatsApp</span>
              </a>

              <a
                href={`mailto:${selectedInquiry.email}?subject=${encodeURIComponent(
                  `reelXpress - ${selectedInquiry.selectedService || selectedInquiry.serviceType}`
                )}`}
                className="flex-1 min-w-[120px] py-3 px-4 rounded-xl bg-white/15 text-white font-bold text-xs tracking-wide flex items-center justify-center gap-2"
              >
                <span>Send Email</span>
              </a>

              <button
                type="button"
                onClick={() => handleCopyEnquiry(selectedInquiry)}
                className="flex-1 min-w-[130px] py-3 px-4 rounded-xl bg-white/10 border border-white/15 text-white font-bold text-xs tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
              >
                <span className="material-symbols-outlined text-sm">
                  {copiedInquiryId === selectedInquiry.id ? 'check' : 'content_copy'}
                </span>
                <span>{copiedInquiryId === selectedInquiry.id ? 'Copied!' : 'Copy Details'}</span>
              </button>

              {selectedInquiry.googleCalendarSyncStatus === 'synced' ? (
                <a
                  href={selectedInquiry.googleCalendarEventUrl || 'https://calendar.google.com'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-[150px] py-3 px-4 rounded-xl bg-[#4285F4]/20 border border-[#4285F4]/40 text-[#8ab4f8] font-bold text-xs tracking-wide flex items-center justify-center gap-2"
                >
                  <GoogleCalendarIcon className="w-4 h-4 text-[#4285F4]" />
                  <span>View in Calendar</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => handleAddToCalendar(selectedInquiry)}
                  disabled={syncingInquiryId === selectedInquiry.id}
                  className="flex-1 min-w-[150px] py-3 px-4 rounded-xl bg-[#4285F4] text-white font-bold text-xs tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  {syncingInquiryId === selectedInquiry.id ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Syncing Event...</span>
                    </>
                  ) : (
                    <>
                      <GoogleCalendarIcon className="w-4 h-4" />
                      <span>Add to Google Calendar</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {inquiryToDelete && (
        <div
          data-lenis-prevent
          onWheel={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[100050] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn"
        >
          <div
            data-lenis-prevent
            onWheel={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#181318] border border-red-500/30 p-6 sm:p-7 shadow-2xl text-center"
          >
            <div className="w-14 h-14 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl">delete_forever</span>
            </div>
            <h3 className="text-xl font-extrabold text-white mb-2">Delete Customer Enquiry?</h3>
            <p className="text-xs text-text-muted leading-relaxed mb-6">
              Are you sure you want to delete the enquiry from{' '}
              <strong className="text-white">{inquiryToDelete.customerName || inquiryToDelete.fullName}</strong>? This action is permanent.
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setInquiryToDelete(null)}
                className="flex-1 py-3 rounded-xl bg-white/10 text-white font-semibold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleDeleteConfirm}
                className="flex-1 py-3 rounded-xl bg-red-600 text-white font-bold text-xs cursor-pointer shadow-lg"
              >
                {actionLoading ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <GoogleCalendarSettingsModal
        isOpen={isCalendarModalOpen}
        onClose={() => {
          setIsCalendarModalOpen(false);
          setPendingCalendarEnquiry(null);
        }}
        status={calendarStatus}
        onStatusChange={(newStatus) => {
          setCalendarStatus(newStatus);
          if (newStatus.connected && pendingCalendarEnquiry) {
            const inqToSync = pendingCalendarEnquiry;
            setPendingCalendarEnquiry(null);
            setIsCalendarModalOpen(false);
            setTimeout(() => {
              handleAddToCalendar(inqToSync);
            }, 500);
          }
        }}
        pendingEnquiry={pendingCalendarEnquiry}
      />

      {validationModal.isOpen && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-[100060] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn"
          onClick={() => setValidationModal({ isOpen: false, title: '', message: '' })}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#181318] border border-amber-500/40 p-6 shadow-2xl relative text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">event_busy</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">{validationModal.title}</h3>
                <p className="text-xs text-text-muted mt-1.5 leading-relaxed">{validationModal.message}</p>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setValidationModal({ isOpen: false, title: '', message: '' })}
                className="px-5 py-2.5 rounded-xl bg-amber-500 text-black font-bold text-xs uppercase tracking-wider cursor-pointer transition-all active:scale-95 shadow-md"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
