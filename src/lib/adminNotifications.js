import { extractLocationForCopy, formatShootDateForCopy } from './copyEnquiry';

const NOTIFY_ENABLED_KEY = 'reelxpress_admin_notify_enabled';
const SOUND_ENABLED_KEY = 'reelxpress_admin_sound_enabled';
const SEEN_IDS_KEY = 'reelxpress_admin_seen_enquiry_ids';
const MAX_STORED_IDS = 200;

export function getBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission || 'default';
}

export function getAdminNotificationsEnabled() {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(NOTIFY_ENABLED_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setAdminNotificationsEnabled(enabled) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIFY_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {}
}

export function getAdminSoundEnabled() {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(SOUND_ENABLED_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setAdminSoundEnabled(enabled) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {}
}

export function readStoredSeenEnquiryIds() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEEN_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

export function persistStoredSeenEnquiryIds(ids) {
  if (typeof window === 'undefined') return;
  try {
    const list = Array.from(ids).slice(-MAX_STORED_IDS);
    window.localStorage.setItem(SEEN_IDS_KEY, JSON.stringify(list));
  } catch {}
}

export function playAdminAlertChime() {
  if (typeof window === 'undefined' || !getAdminSoundEnabled()) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq, startOffset, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(880, 0, 0.16);
    playTone(1174.66, 0.14, 0.24);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {}
}

export async function registerAdminServiceWorker() {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return null;
  }
  try {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    const readyRegistration = await navigator.serviceWorker.ready;
    return readyRegistration;
  } catch {
    return null;
  }
}

export function isSecurePushContext() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.isSecureContext);
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function requestBrowserNotificationAccess() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setAdminNotificationsEnabled(true);
      await registerAdminServiceWorker();
    }
    return permission;
  } catch {
    return getBrowserNotificationPermission();
  }
}

export async function syncAdminWebPushSubscription() {
  if (typeof window === 'undefined') {
    return { supported: false, secureContext: false, subscribed: false, reason: 'server' };
  }
  if (!window.isSecureContext) {
    return {
      supported: false,
      secureContext: false,
      permission: getBrowserNotificationPermission(),
      subscribed: false,
      reason: 'insecure_context',
    };
  }
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    typeof Notification === 'undefined'
  ) {
    return {
      supported: false,
      secureContext: true,
      permission: getBrowserNotificationPermission(),
      subscribed: false,
      reason: 'push_unsupported',
    };
  }

  const permission = getBrowserNotificationPermission();
  if (permission !== 'granted') {
    return {
      supported: true,
      secureContext: true,
      permission,
      subscribed: false,
      reason: 'permission_required',
    };
  }

  try {
    const cfgRes = await fetch('/api/admin/push', { cache: 'no-store' });
    const cfg = await cfgRes.json().catch(() => ({}));
    if (!cfgRes.ok || !cfg.configured || !cfg.publicKey) {
      return {
        supported: true,
        secureContext: true,
        permission,
        configured: Boolean(cfg.configured),
        subscribed: false,
        subscriptionCount: Number(cfg.subscriptionCount || 0),
        reason: cfg.configured ? 'api_error' : 'vapid_not_configured',
      };
    }

    const registration = await registerAdminServiceWorker();
    if (!registration?.pushManager) {
      return {
        supported: true,
        secureContext: true,
        permission,
        configured: true,
        subscribed: false,
        reason: 'sw_unavailable',
      };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(cfg.publicKey),
      });
    }

    const subJson = subscription.toJSON();
    const saveRes = await fetch('/api/admin/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: subJson }),
    });
    const saveData = await saveRes.json().catch(() => ({}));

    return {
      supported: true,
      secureContext: true,
      permission,
      configured: true,
      subscribed: Boolean(saveRes.ok && saveData.success),
      subscriptionCount: Number(saveData.subscriptionCount ?? cfg.subscriptionCount ?? 0),
      subscription: subJson,
      reason: saveRes.ok ? 'subscribed' : 'save_failed',
    };
  } catch (err) {
    return {
      supported: true,
      secureContext: true,
      permission,
      configured: true,
      subscribed: false,
      reason: 'subscribe_failed',
      error: err?.message || 'Push subscription failed',
    };
  }
}

export async function unsubscribeAdminWebPush() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    const subscription = await registration?.pushManager?.getSubscription?.();
    if (subscription?.endpoint) {
      await fetch('/api/admin/push', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      }).catch(() => {});
      await subscription.unsubscribe().catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export async function sendAdminTestPush(subscription = null) {
  try {
    const res = await fetch('/api/admin/push', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: subscription || null }),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, ...data };
  } catch (err) {
    return { ok: false, success: false, error: err?.message || 'Network error' };
  }
}

export async function showBrowserNotification({
  title,
  body,
  tag,
  url = '/admin/inquiries',
  onClick,
}) {
  if (
    typeof window === 'undefined' ||
    typeof Notification === 'undefined' ||
    Notification.permission !== 'granted' ||
    !getAdminNotificationsEnabled()
  ) {
    return false;
  }

  const options = {
    body,
    icon: '/brand/icon-orange.png',
    badge: '/brand/icon-gold-sm.webp',
    tag,
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url },
  };

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration('/')) ||
        (await registerAdminServiceWorker());
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    } catch {}
  }

  try {
    const notification = new Notification(title, options);
    notification.onclick = () => {
      try {
        window.focus();
        onClick?.();
      } catch {}
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function notifyNewContactEnquiry(enquiry, onClick) {
  if (!enquiry) return Promise.resolve(false);
  const name = String(enquiry.customerName || enquiry.fullName || 'New Client').trim();
  const occasion = String(enquiry.selectedService || enquiry.serviceType || 'Reel Shoot').trim();
  const phone = String(enquiry.phone || '').trim();
  const shootDate = enquiry.eventDate || enquiry.date ? formatShootDateForCopy(enquiry.eventDate || enquiry.date) : '';
  const location = extractLocationForCopy(enquiry);

  const line1 = [occasion, shootDate].filter(Boolean).join(' • ');
  const line2 = [phone, location].filter(Boolean).join(' • ');

  return showBrowserNotification({
    title: `New Contact Query: ${name}`,
    body: [line1, line2].filter(Boolean).join('\n'),
    tag: `reelxpress-enquiry-${enquiry.id || Date.now()}`,
    url: '/admin/inquiries',
    onClick,
  });
}
