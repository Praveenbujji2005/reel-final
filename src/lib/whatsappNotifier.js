import fs from 'fs';
import path from 'path';
import { formatEnquiryForCopy } from './copyEnquiry.js';

export const DEFAULT_ADMIN_WHATSAPP_NUMBER = '918431912122';
export const DEFAULT_GREEN_API_URL = 'https://api.green-api.com';

const REQUEST_TIMEOUT_MS = 12000;
const MAX_ATTEMPTS = 2;
const DATA_DIR = path.join(process.cwd(), 'data');
const SETTINGS_FILE = path.join(DATA_DIR, 'whatsapp_settings.json');
const TMP_DIR = path.join('/tmp', 'reelexpress_data');
const TMP_SETTINGS_FILE = path.join(TMP_DIR, 'whatsapp_settings.json');

let memorySettingsCache = null;

function safeReadSettingsFile() {
  if (memorySettingsCache && typeof memorySettingsCache === 'object') {
    return { ...memorySettingsCache };
  }
  for (const filePath of [SETTINGS_FILE, TMP_SETTINGS_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        if (parsed && typeof parsed === 'object') {
          memorySettingsCache = { ...parsed };
          return { ...parsed };
        }
      }
    } catch {}
  }
  return {};
}

function safeWriteSettingsFile(payload) {
  memorySettingsCache = { ...payload };
  const serialized = JSON.stringify(payload, null, 2);
  for (const [dir, filePath] of [
    [DATA_DIR, SETTINGS_FILE],
    [TMP_DIR, TMP_SETTINGS_FILE],
  ]) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, serialized, 'utf-8');
      return filePath === SETTINGS_FILE ? 'file' : 'tmp';
    } catch {}
  }
  return 'memory';
}

export function normalizeWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) {
    return `+${DEFAULT_ADMIN_WHATSAPP_NUMBER}`;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  return `+${digits}`;
}

export function formatWhatsAppPhoneDisplay(rawPhone) {
  const normalized = normalizeWhatsAppPhone(rawPhone);
  const digits = normalized.slice(1);
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return normalized;
}

export function normalizeGreenApiUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_GREEN_API_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
    }
  } catch {}
  return DEFAULT_GREEN_API_URL;
}

export function maskSecret(rawSecret) {
  const secret = String(rawSecret || '').trim();
  if (!secret) return '';
  if (secret.length <= 2) return '••';
  if (secret.length <= 4) return `${'•'.repeat(secret.length - 2)}${secret.slice(-2)}`;
  return `${'•'.repeat(Math.min(8, secret.length - 4))}${secret.slice(-4)}`;
}

export function formatEnquiryWhatsAppText(enquiry) {
  if (!enquiry) return '';
  return formatEnquiryForCopy(enquiry);
}

export function getWhatsAppAlertSettings() {
  const stored = safeReadSettingsFile();

  const envPhone = String(
    process.env.WHATSAPP_ADMIN_NUMBER || DEFAULT_ADMIN_WHATSAPP_NUMBER
  ).trim();
  const envEnabled = process.env.WHATSAPP_ALERTS_ENABLED !== 'false';
  const envGreenUrl = normalizeGreenApiUrl(process.env.GREEN_API_URL);
  const envGreenId = String(process.env.GREEN_API_ID_INSTANCE || '').trim();
  const envGreenToken = String(process.env.GREEN_API_TOKEN_INSTANCE || '').trim();

  const greenApiUrl = normalizeGreenApiUrl(stored.greenApiUrl || envGreenUrl);
  const greenApiInstanceId = String(stored.greenApiInstanceId || envGreenId).trim();
  const greenApiToken = String(stored.greenApiToken || envGreenToken).trim();
  const phone = normalizeWhatsAppPhone(stored.phone || envPhone || DEFAULT_ADMIN_WHATSAPP_NUMBER);
  const enabled = typeof stored.enabled === 'boolean' ? stored.enabled : envEnabled;

  const configured = Boolean(greenApiUrl && greenApiInstanceId && greenApiToken && phone);
  const envConfigured = Boolean(envGreenId && envGreenToken);
  const maskedGreenApiToken = maskSecret(greenApiToken);

  return {
    provider: 'greenapi',
    configured,
    enabled,
    phone,
    displayPhone: formatWhatsAppPhoneDisplay(phone),
    greenApiUrl,
    greenApiInstanceId,
    greenApiToken,
    maskedGreenApiToken,
    maskedApiKey: maskedGreenApiToken,
    envConfigured,
    updatedAt: stored.updatedAt || null,
  };
}

export function getPublicWhatsAppStatus() {
  const s = getWhatsAppAlertSettings();
  return {
    provider: s.provider,
    configured: s.configured,
    enabled: s.enabled,
    phone: s.phone,
    displayPhone: s.displayPhone,
    greenApiUrl: s.greenApiUrl,
    greenApiInstanceId: s.greenApiInstanceId,
    maskedGreenApiToken: s.maskedGreenApiToken,
    maskedApiKey: s.maskedApiKey,
    envConfigured: s.envConfigured,
    updatedAt: s.updatedAt,
  };
}

export function saveWhatsAppAlertSettings(input = {}) {
  const current = getWhatsAppAlertSettings();
  const stored = safeReadSettingsFile();

  const nextPhone =
    typeof input.phone === 'string' && input.phone.trim()
      ? normalizeWhatsAppPhone(input.phone)
      : current.phone;
  const nextEnabled = typeof input.enabled === 'boolean' ? input.enabled : current.enabled;

  const nextGreenUrl =
    typeof input.greenApiUrl === 'string' && input.greenApiUrl.trim()
      ? normalizeGreenApiUrl(input.greenApiUrl)
      : stored.greenApiUrl || current.greenApiUrl;
  const nextGreenId =
    typeof input.greenApiInstanceId === 'string' && input.greenApiInstanceId.trim()
      ? input.greenApiInstanceId.trim()
      : String(stored.greenApiInstanceId || '');
  const nextGreenToken =
    typeof input.greenApiToken === 'string' && input.greenApiToken.trim()
      ? input.greenApiToken.trim()
      : String(stored.greenApiToken || '');

  const payload = {
    provider: 'greenapi',
    phone: nextPhone,
    enabled: nextEnabled,
    greenApiUrl: nextGreenUrl,
    greenApiInstanceId: nextGreenId,
    greenApiToken: nextGreenToken,
    updatedAt: new Date().toISOString(),
  };

  const storageTarget = safeWriteSettingsFile(payload);
  return {
    status: getPublicWhatsAppStatus(),
    storageTarget,
  };
}

function cleanResponseSnippet(rawText) {
  return String(rawText || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function executeWithRetry(fn) {
  let lastError = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (err?.nonRetryable) {
        break;
      }
    }
  }
  throw lastError;
}

export async function sendWhatsAppAlert(messageText, overrides = {}) {
  const settings = getWhatsAppAlertSettings();
  const phone = overrides.phone ? normalizeWhatsAppPhone(overrides.phone) : settings.phone;
  const forceSend = Boolean(overrides.forceSend);
  const text = String(messageText || '').trim();

  if (!text) {
    return {
      ok: false,
      skipped: true,
      provider: 'greenapi',
      phone,
      error: 'Message text is empty.',
    };
  }

  if (!forceSend && !settings.enabled) {
    return {
      ok: false,
      skipped: true,
      provider: 'greenapi',
      phone,
      error: 'WhatsApp alerts are currently paused.',
    };
  }

  const baseUrl = normalizeGreenApiUrl(overrides.greenApiUrl || settings.greenApiUrl);
  const idInstance = String(overrides.greenApiInstanceId || settings.greenApiInstanceId || '').trim();
  const token = String(overrides.greenApiToken || settings.greenApiToken || '').trim();

  if (!idInstance || !token) {
    return {
      ok: false,
      skipped: true,
      provider: 'greenapi',
      phone,
      error: 'Green-API idInstance and apiTokenInstance are required.',
    };
  }

  const chatId = `${phone.replace(/\D/g, '')}@c.us`;
  const endpoint = `${baseUrl}/waInstance${encodeURIComponent(idInstance)}/sendMessage/${encodeURIComponent(token)}`;

  try {
    return await executeWithRetry(async () => {
      const res = await fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId,
          message: text,
        }),
      });
      const json = await res.json().catch(() => null);
      const rawText = json ? JSON.stringify(json) : await res.text().catch(() => '');

      if (!res.ok || !json?.idMessage) {
        const message =
          json?.message ||
          json?.error ||
          cleanResponseSnippet(rawText) ||
          `Green-API HTTP ${res.status}`;
        const err = new Error(message);
        err.statusCode = res.status;
        err.nonRetryable = res.status >= 400 && res.status < 500;
        throw err;
      }

      return {
        ok: true,
        provider: 'greenapi',
        phone,
        statusCode: res.status,
        messageId: json.idMessage,
        details: `Sent via Green-API (id: ${json.idMessage}).`,
      };
    });
  } catch (err) {
    const errorMessage = err?.message || 'Failed to send via Green-API.';
    console.warn(`[WhatsApp] Green-API notice for ${phone}: ${errorMessage}`);
    return {
      ok: false,
      provider: 'greenapi',
      phone,
      statusCode: err?.statusCode || null,
      error: errorMessage,
    };
  }
}

export async function sendNewEnquiryWhatsAppAlert(enquiry) {
  if (!enquiry) return { ok: false, skipped: true };
  const text = formatEnquiryWhatsAppText(enquiry);
  if (!text) return { ok: false, skipped: true };
  return sendWhatsAppAlert(text);
}
