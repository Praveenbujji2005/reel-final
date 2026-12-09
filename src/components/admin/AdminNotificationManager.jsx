'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/Icon';
import { subscribeToEnquiries } from '@/lib/enquiries';
import {
  getAdminNotificationsEnabled,
  getAdminSoundEnabled,
  getBrowserNotificationPermission,
  isSecurePushContext,
  notifyNewContactEnquiry,
  persistStoredSeenEnquiryIds,
  playAdminAlertChime,
  readStoredSeenEnquiryIds,
  requestBrowserNotificationAccess,
  sendAdminTestPush,
  setAdminNotificationsEnabled,
  setAdminSoundEnabled,
  showBrowserNotification,
  syncAdminWebPushSubscription,
  unsubscribeAdminWebPush,
} from '@/lib/adminNotifications';

const POLL_INTERVAL_MS = 15000;

export function AdminNotificationStatusControl({
  permission,
  enabled,
  soundEnabled,
  pushStatus,
  onEnable,
  onToggleEnabled,
  onToggleSound,
  onTest,
  compact = false,
}) {
  if (permission === 'unsupported') {
    if (pushStatus && pushStatus.secureContext === false) {
      return (
        <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
          Open HTTPS (reelxpress.com) on mobile for Chrome alerts
        </div>
      );
    }
    return null;
  }

  if (permission === 'denied') {
    return (
      <div
        className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-[11px] text-red-300 flex items-center justify-between gap-2"
        title="Browser notifications are blocked in browser site settings"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Icon name="notifications_off" size={14} className="text-red-400 shrink-0" />
          <span className="truncate font-semibold">Alerts Blocked in Chrome</span>
        </div>
      </div>
    );
  }

  if (permission !== 'granted') {
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={onEnable}
          className={`w-full rounded-xl bg-[#F28C3C]/15 border border-[#F28C3C]/40 text-[#F28C3C] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 ${
            compact ? 'px-2.5 py-2 text-xs' : 'px-3 py-2 text-xs'
          }`}
        >
          <Icon name="notifications_active" size={14} />
          <span>Enable Chrome Push Alerts</span>
        </button>
        {pushStatus?.secureContext === false && (
          <p className="text-[10px] text-amber-300/90 px-1">
            Use HTTPS (reelxpress.com) for background mobile push.
          </p>
        )}
      </div>
    );
  }

  const pushReady = Boolean(enabled && pushStatus?.subscribed);

  return (
    <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleEnabled}
          className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer min-w-0"
          title={enabled ? 'Pause browser alerts' : 'Resume browser alerts'}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              enabled ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'
            }`}
          />
          <Icon
            name={enabled ? 'notifications_active' : 'notifications_off'}
            size={14}
            className={enabled ? 'text-emerald-400' : 'text-text-muted'}
          />
          <span className="truncate">
            {enabled ? (pushReady ? 'Chrome Push ON' : 'Browser Alerts ON') : 'Alerts Paused'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className="p-1 rounded-lg bg-white/5 text-white/80 cursor-pointer shrink-0"
          title={soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
          aria-label={soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
        >
          <Icon name={soundEnabled ? 'volume_up' : 'volume_off'} size={13} />
        </button>
      </div>

      {enabled && pushStatus?.reason === 'vapid_not_configured' && (
        <p className="text-[10px] text-amber-300/90 leading-snug">
          Server push keys not set yet (tab alerts active).
        </p>
      )}

      {enabled && pushStatus?.reason === 'subscribe_failed' && (
        <p className="text-[10px] text-amber-300/90 leading-snug">
          Background push unavailable on this browser; open tab alerts active.
        </p>
      )}

      {enabled && (
        <button
          type="button"
          onClick={onTest}
          className="w-full py-1.5 px-2 rounded-lg bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-white/85 cursor-pointer transition-all active:scale-95"
        >
          Send Test Notification
        </button>
      )}
    </div>
  );
}

export default function AdminNotificationManager({
  isAuthenticated,
  onNewInquiriesCountChange,
  onStateChange,
}) {
  const router = useRouter();
  const [permission, setPermission] = useState('default');
  const [enabled, setEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [liveAlert, setLiveAlert] = useState(null);
  const [pushStatus, setPushStatus] = useState({
    secureContext: true,
    subscribed: false,
    configured: false,
    reason: 'idle',
  });

  const knownIdsRef = useRef(new Set());
  const snapshotSeededRef = useRef(false);
  const apiSeededRef = useRef(false);
  const itemsByIdRef = useRef(new Map());
  const alertTimerRef = useRef(null);

  useEffect(() => {
    setPermission(getBrowserNotificationPermission());
    setEnabled(getAdminNotificationsEnabled());
    setSoundEnabled(getAdminSoundEnabled());
    setPushStatus((prev) => ({
      ...prev,
      secureContext: isSecurePushContext(),
    }));

    const stored = readStoredSeenEnquiryIds();
    for (const id of stored) {
      knownIdsRef.current.add(id);
    }

    const handleStorage = (e) => {
      if (e.key === 'reelxpress_admin_seen_enquiry_ids' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            parsed.forEach((id) => knownIdsRef.current.add(String(id)));
          }
        } catch {}
      }
      if (e.key === 'reelxpress_admin_notify_enabled') {
        setEnabled(getAdminNotificationsEnabled());
      }
      if (e.key === 'reelxpress_admin_sound_enabled') {
        setSoundEnabled(getAdminSoundEnabled());
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const showInAppAlert = useCallback((enquiry, count = 1) => {
    if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    const name = String(enquiry?.customerName || enquiry?.fullName || 'New Client').trim();
    const service = String(enquiry?.selectedService || enquiry?.serviceType || 'Reel Shoot').trim();
    const phone = String(enquiry?.phone || '').trim();
    setLiveAlert({
      id: enquiry?.id || String(Date.now()),
      name,
      service,
      phone,
      extraCount: Math.max(0, count - 1),
    });
    alertTimerRef.current = setTimeout(() => {
      setLiveAlert(null);
    }, 9000);
  }, []);

  const handleOpenInquiries = useCallback(() => {
    setLiveAlert(null);
    router.push('/admin/inquiries');
  }, [router]);

  const processBatch = useCallback(
    (items, source) => {
      if (!Array.isArray(items)) return;

      const isInitialForSource =
        source === 'snapshot' ? !snapshotSeededRef.current : !apiSeededRef.current;

      const storedSet = new Set(readStoredSeenEnquiryIds());
      const newlyArrived = [];

      for (const item of items) {
        if (!item?.id) continue;
        const idStr = String(item.id);
        itemsByIdRef.current.set(idStr, item);

        const alreadySeen = knownIdsRef.current.has(idStr) || storedSet.has(idStr);
        if (!alreadySeen && !isInitialForSource) {
          newlyArrived.push(item);
        }
        knownIdsRef.current.add(idStr);
      }

      if (source === 'snapshot') snapshotSeededRef.current = true;
      if (source === 'api') apiSeededRef.current = true;

      persistStoredSeenEnquiryIds(knownIdsRef.current);

      let newStatusCount = 0;
      for (const docItem of itemsByIdRef.current.values()) {
        if (String(docItem.status || 'New').toLowerCase() === 'new') {
          newStatusCount += 1;
        }
      }
      onNewInquiriesCountChange?.(newStatusCount);

      if (newlyArrived.length > 0) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('reelxpress:enquiries-updated', { detail: newlyArrived })
          );
        }

        playAdminAlertChime();
        showInAppAlert(newlyArrived[0], newlyArrived.length);

        const toNotify = newlyArrived.slice(0, 3);
        for (const item of toNotify) {
          notifyNewContactEnquiry(item, handleOpenInquiries);
        }
      }
    },
    [handleOpenInquiries, onNewInquiriesCountChange, showInAppAlert]
  );

  useEffect(() => {
    if (!isAuthenticated) {
      snapshotSeededRef.current = false;
      apiSeededRef.current = false;
      itemsByIdRef.current.clear();
      return;
    }

    let active = true;

    const fetchLatest = () => {
      fetch('/api/enquiries', { cache: 'no-store' })
        .then((res) => res.json())
        .then((data) => {
          if (!active || !data?.success || !Array.isArray(data.enquiries)) return;
          processBatch(data.enquiries, 'api');
        })
        .catch(() => {});
    };

    fetchLatest();
    const intervalId = setInterval(fetchLatest, POLL_INTERVAL_MS);

    const unsubscribe = subscribeToEnquiries({
      onData: (list) => {
        if (!active) return;
        processBatch(list, 'snapshot');
      },
      onError: () => {},
    });

    return () => {
      active = false;
      clearInterval(intervalId);
      if (typeof unsubscribe === 'function') unsubscribe();
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    };
  }, [isAuthenticated, processBatch]);

  useEffect(() => {
    if (!isAuthenticated || !enabled || permission !== 'granted') {
      return;
    }

    let active = true;
    syncAdminWebPushSubscription().then((status) => {
      if (active && status) {
        setPushStatus(status);
      }
    });

    return () => {
      active = false;
    };
  }, [isAuthenticated, enabled, permission]);

  const handleEnableNotifications = useCallback(async () => {
    const nextPerm = await requestBrowserNotificationAccess();
    setPermission(nextPerm);
    if (nextPerm === 'granted') {
      setEnabled(true);
      setBannerDismissed(true);
      playAdminAlertChime();
      const syncResult = await syncAdminWebPushSubscription();
      if (syncResult) {
        setPushStatus(syncResult);
      }
      await showBrowserNotification({
        title: 'ReelXpress Chrome Alerts Active',
        body: syncResult?.subscribed
          ? 'You will get Chrome notifications on mobile & desktop even when the tab is closed.'
          : 'You will get instant alerts whenever a customer submits a new contact query.',
        tag: 'reelxpress-alerts-enabled',
        url: '/admin/inquiries',
        onClick: handleOpenInquiries,
      });
    }
  }, [handleOpenInquiries]);

  const handleToggleEnabled = useCallback(async () => {
    const next = !enabled;
    setEnabled(next);
    setAdminNotificationsEnabled(next);

    if (!next) {
      await unsubscribeAdminWebPush();
      setPushStatus((prev) => ({ ...prev, subscribed: false, reason: 'paused' }));
    } else if (permission === 'granted') {
      const syncResult = await syncAdminWebPushSubscription();
      if (syncResult) {
        setPushStatus(syncResult);
      }
    }
  }, [enabled, permission]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      setAdminSoundEnabled(next);
      if (next) playAdminAlertChime();
      return next;
    });
  }, []);

  const handleSendTest = useCallback(async () => {
    playAdminAlertChime();
    let pushResult = null;
    let localSent = false;

    if (permission === 'granted' && enabled) {
      const syncResult = await syncAdminWebPushSubscription();
      if (syncResult) {
        setPushStatus(syncResult);
      }
      if (syncResult?.configured) {
        pushResult = await sendAdminTestPush(syncResult.subscription || null);
      }
      if (!pushResult?.sentCount) {
        localSent = await showBrowserNotification({
          title: 'Test Alert: New Contact Query',
          body: 'Name: Test Client • Reel Shoot\nInstant notifications are working.',
          tag: `reelxpress-test-${Date.now()}`,
          url: '/admin/inquiries',
          onClick: handleOpenInquiries,
        });
      }
    }

    const pushDelivered = Number(pushResult?.sentCount || 0) > 0;
    showInAppAlert(
      {
        customerName: pushDelivered
          ? 'Chrome Push Sent'
          : localSent
          ? 'Test Notification Sent'
          : 'Test Alert Preview',
        selectedService: pushDelivered
          ? `Delivered Web Push to ${pushResult.sentCount} subscribed device(s)`
          : localSent
          ? 'Browser notification & sound alert triggered'
          : pushStatus?.reason === 'insecure_context'
          ? 'Open https://www.reelxpress.com/admin for Chrome push alerts'
          : 'Allow notifications in Chrome settings for popups',
        phone: '',
      },
      1
    );
  }, [enabled, handleOpenInquiries, permission, pushStatus, showInAppAlert]);

  useEffect(() => {
    onStateChange?.({
      permission,
      enabled,
      soundEnabled,
      pushStatus,
      handleEnableNotifications,
      handleToggleEnabled,
      handleToggleSound,
      handleSendTest,
    });
  }, [
    permission,
    enabled,
    soundEnabled,
    pushStatus,
    handleEnableNotifications,
    handleToggleEnabled,
    handleToggleSound,
    handleSendTest,
    onStateChange,
  ]);

  if (!isAuthenticated) return null;

  return (
    <>
      {permission === 'default' && !bannerDismissed && (
        <div className="mb-5 p-3.5 sm:px-4 rounded-2xl bg-[#F28C3C]/12 border border-[#F28C3C]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F28C3C]/20 text-[#F28C3C] flex items-center justify-center shrink-0">
              <Icon name="notifications_active" size={18} />
            </div>
            <div className="text-xs sm:text-sm">
              <span className="font-bold text-white block sm:inline">
                Turn on browser notifications
              </span>{' '}
              <span className="text-text-muted">
                to get instant alerts whenever a new contact query arrives.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F28C3C] to-[#DC6A2C] text-white text-xs font-bold cursor-pointer transition-all active:scale-95 shadow-md"
            >
              Enable Notifications
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              className="p-2 rounded-xl bg-white/5 text-white/60 cursor-pointer"
              aria-label="Dismiss notification prompt"
            >
              <Icon name="close" size={15} />
            </button>
          </div>
        </div>
      )}

      {liveAlert && (
        <div className="fixed bottom-5 right-5 z-[100060] w-[min(360px,calc(100vw-24px))] rounded-2xl bg-[#181318] border border-[#F28C3C]/60 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)] animate-fadeIn">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#F28C3C]/20 text-[#F28C3C] flex items-center justify-center shrink-0">
                <Icon name="notifications_active" size={19} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#F28C3C]">
                  New Contact Query Received
                </div>
                <div className="font-extrabold text-sm text-white truncate mt-0.5">
                  {liveAlert.name}
                  {liveAlert.extraCount > 0 ? ` (+${liveAlert.extraCount} more)` : ''}
                </div>
                <div className="text-xs text-text-muted truncate">{liveAlert.service}</div>
                {liveAlert.phone && (
                  <div className="text-[11px] text-white/80 font-mono mt-0.5">{liveAlert.phone}</div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveAlert(null)}
              className="p-1 rounded-lg text-white/50 cursor-pointer shrink-0"
              aria-label="Close alert"
            >
              <Icon name="close" size={15} />
            </button>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleOpenInquiries}
              className="px-3.5 py-1.5 rounded-xl bg-[#F28C3C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
            >
              <span>View in Inquiries</span>
              <Icon name="arrow_forward" size={13} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
