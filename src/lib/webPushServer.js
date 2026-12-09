import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { setVapidDetails, sendNotification } from 'web-push';
import { db, firebaseConfig, isFirebaseConfigured } from './firebase';
import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { extractLocationForCopy, formatShootDateForCopy } from './copyEnquiry.js';

const PUSH_COLLECTION = 'admin_push_subscriptions';
const DATA_DIR = path.join(process.cwd(), 'data');
const FILE_PATH = path.join(DATA_DIR, 'push_subscriptions.json');
const TMP_DIR = path.join('/tmp', 'reelexpress_data');
const TMP_FILE_PATH = path.join(TMP_DIR, 'push_subscriptions.json');

export function getWebPushConfig() {
  const publicKey = (
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    process.env.VAPID_PUBLIC_KEY ||
    ''
  ).trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@reelxpress.com').trim();

  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
    privateKey,
    subject,
  };
}

function safeReadStore() {
  try {
    if (fs.existsSync(FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(FILE_PATH, 'utf-8'));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  try {
    if (fs.existsSync(TMP_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_FILE_PATH, 'utf-8'));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

function safeWriteStore(list) {
  const serialized = JSON.stringify(list, null, 2);
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(FILE_PATH, serialized, 'utf-8');
    return true;
  } catch {
    try {
      if (!fs.existsSync(TMP_DIR)) {
        fs.mkdirSync(TMP_DIR, { recursive: true });
      }
      fs.writeFileSync(TMP_FILE_PATH, serialized, 'utf-8');
      return true;
    } catch {
      return false;
    }
  }
}

export function getSubscriptionDocId(endpoint) {
  return createHash('sha256').update(String(endpoint || '')).digest('hex').slice(0, 40);
}

function validatePushSubscription(sub) {
  return Boolean(
    sub &&
      typeof sub === 'object' &&
      typeof sub.endpoint === 'string' &&
      sub.endpoint.startsWith('https://') &&
      sub.keys &&
      typeof sub.keys.p256dh === 'string' &&
      sub.keys.p256dh.length > 0 &&
      typeof sub.keys.auth === 'string' &&
      sub.keys.auth.length > 0
  );
}

function parseFirestorePushDoc(docSnap) {
  const f = docSnap?.fields || {};
  const endpoint = f.endpoint?.stringValue || '';
  const p256dh = f.p256dh?.stringValue || '';
  const auth = f.auth?.stringValue || '';
  if (!endpoint || !p256dh || !auth) return null;
  return {
    id: docSnap.name?.split('/').pop() || getSubscriptionDocId(endpoint),
    endpoint,
    keys: { p256dh, auth },
    userAgent: f.userAgent?.stringValue || '',
    adminEmail: f.adminEmail?.stringValue || '',
    updatedAt: f.updatedAt?.stringValue || '',
  };
}

export async function saveAdminPushSubscription(subscription, meta = {}) {
  if (!validatePushSubscription(subscription)) {
    throw new Error('Invalid push subscription payload.');
  }

  const id = getSubscriptionDocId(subscription.endpoint);
  const now = new Date().toISOString();
  const record = {
    id,
    endpoint: subscription.endpoint,
    keys: {
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
    userAgent: String(meta.userAgent || '').slice(0, 250),
    adminEmail: String(meta.adminEmail || 'admin@reelxpress.com').slice(0, 120),
    updatedAt: now,
  };

  const localList = safeReadStore();
  const idx = localList.findIndex((item) => item.id === id || item.endpoint === record.endpoint);
  if (idx >= 0) {
    localList[idx] = record;
  } else {
    localList.push(record);
  }
  safeWriteStore(localList);

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || firebaseConfig?.apiKey;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseConfig?.projectId;

  let persistedCloud = false;
  if (apiKey && projectId) {
    try {
      const restUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${PUSH_COLLECTION}/${id}?key=${apiKey}`;
      const res = await fetch(restUrl, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            endpoint: { stringValue: record.endpoint },
            p256dh: { stringValue: record.keys.p256dh },
            auth: { stringValue: record.keys.auth },
            userAgent: { stringValue: record.userAgent },
            adminEmail: { stringValue: record.adminEmail },
            updatedAt: { stringValue: record.updatedAt },
          },
        }),
      });
      if (res.ok) persistedCloud = true;
    } catch {}
  }

  if (!persistedCloud && isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, PUSH_COLLECTION, id), {
        endpoint: record.endpoint,
        p256dh: record.keys.p256dh,
        auth: record.keys.auth,
        userAgent: record.userAgent,
        adminEmail: record.adminEmail,
        updatedAt: record.updatedAt,
      });
    } catch {}
  }

  return record;
}

export async function deleteAdminPushSubscription(endpoint) {
  if (!endpoint) return false;
  const id = getSubscriptionDocId(endpoint);

  const localList = safeReadStore().filter(
    (item) => item.id !== id && item.endpoint !== endpoint
  );
  safeWriteStore(localList);

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || firebaseConfig?.apiKey;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseConfig?.projectId;

  let deletedCloud = false;
  if (apiKey && projectId) {
    try {
      const restUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${PUSH_COLLECTION}/${id}?key=${apiKey}`;
      const res = await fetch(restUrl, { method: 'DELETE' });
      if (res.ok) deletedCloud = true;
    } catch {}
  }

  if (!deletedCloud && isFirebaseConfigured && db) {
    try {
      await deleteDoc(doc(db, PUSH_COLLECTION, id));
    } catch {}
  }

  return true;
}

export async function listAdminPushSubscriptions() {
  const byEndpoint = new Map();

  for (const item of safeReadStore()) {
    if (validatePushSubscription(item)) {
      byEndpoint.set(item.endpoint, item);
    }
  }

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || firebaseConfig?.apiKey;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseConfig?.projectId;

  let fetchedCloud = false;
  if (apiKey && projectId) {
    try {
      const restUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${PUSH_COLLECTION}?pageSize=100&key=${apiKey}`;
      const res = await fetch(restUrl, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        fetchedCloud = true;
        for (const d of json.documents || []) {
          const parsed = parseFirestorePushDoc(d);
          if (parsed && validatePushSubscription(parsed)) {
            byEndpoint.set(parsed.endpoint, parsed);
          }
        }
      }
    } catch {}
  }

  if (!fetchedCloud && isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(collection(db, PUSH_COLLECTION));
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        const item = {
          id: docSnap.id,
          endpoint: d.endpoint || '',
          keys: {
            p256dh: d.p256dh || '',
            auth: d.auth || '',
          },
          userAgent: d.userAgent || '',
          adminEmail: d.adminEmail || '',
          updatedAt: d.updatedAt || '',
        };
        if (validatePushSubscription(item)) {
          byEndpoint.set(item.endpoint, item);
        }
      }
    } catch {}
  }

  return Array.from(byEndpoint.values());
}

export async function sendWebPushToAllAdmins(payload, directSubscription = null) {
  const cfg = getWebPushConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      totalTargets: 0,
      sentCount: 0,
      removedCount: 0,
      failedCount: 0,
    };
  }

  setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);

  let targets = [];
  if (directSubscription && validatePushSubscription(directSubscription)) {
    targets = [directSubscription];
  } else {
    targets = await listAdminPushSubscriptions();
  }

  if (targets.length === 0) {
    return {
      configured: true,
      totalTargets: 0,
      sentCount: 0,
      removedCount: 0,
      failedCount: 0,
    };
  }

  const bodyString = JSON.stringify({
    title: payload?.title || 'New Contact Query Received',
    body: payload?.body || 'Open ReelXpress Admin to view details.',
    url: payload?.url || '/admin/inquiries',
    tag: payload?.tag || 'reelxpress-new-enquiry',
    icon: payload?.icon || '/brand/icon-orange.png',
    badge: payload?.badge || '/brand/icon-gold-sm.webp',
  });

  let sentCount = 0;
  let removedCount = 0;
  let failedCount = 0;

  await Promise.allSettled(
    targets.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          bodyString,
          { TTL: 3600 }
        );
        sentCount += 1;
      } catch (err) {
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          removedCount += 1;
          await deleteAdminPushSubscription(sub.endpoint);
        } else {
          failedCount += 1;
        }
      }
    })
  );

  return {
    configured: true,
    totalTargets: targets.length,
    sentCount,
    removedCount,
    failedCount,
  };
}

export async function sendNewEnquiryPushNotification(enquiry) {
  if (!enquiry) return null;

  const name = String(enquiry.customerName || enquiry.fullName || 'New Client').trim();
  const occasion = String(enquiry.selectedService || enquiry.serviceType || 'Reel Shoot').trim();
  const phone = String(enquiry.phone || '').trim();
  const rawDate = enquiry.eventDate || enquiry.date;
  const shootDate = rawDate ? formatShootDateForCopy(rawDate) : '';
  const location = extractLocationForCopy(enquiry);

  const line1 = [occasion, shootDate].filter(Boolean).join(' • ');
  const line2 = [phone, location].filter(Boolean).join(' • ');

  return sendWebPushToAllAdmins({
    title: `New Contact Query: ${name}`,
    body: [line1, line2].filter(Boolean).join('\n'),
    url: '/admin/inquiries',
    tag: `reelxpress-enquiry-${enquiry.id || Date.now()}`,
  });
}
