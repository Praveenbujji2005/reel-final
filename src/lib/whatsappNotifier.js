import fs from 'fs';
import path from 'path';
import { formatEnquiryForCopy } from './copyEnquiry.js';

export const DEFAULT_ADMIN_WHATSAPP_NUMBER = '918431912122';
export const DEFAULT_GREEN_API_URL = 'https://api.green-api.com';
export const CALLMEBOT_ENDPOINT = 'https://api.callmebot.com/whatsapp.php';
export const TEXTMEBOT_ENDPOINT = 'https://api.textmebot.com/send.php';

const SUPPORTED_PROVIDERS = ['greenapi', 'textmebot', 'callmebot'];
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

export function normalizeProvider(rawProvider) {
  const p = String(rawProvider || '').trim().toLowerCase();
  if (SUPPORTED_PROVIDERS.includes(p)) return p;
  return null;
}

export function maskSecret(rawSecret) {
  const secret = String(rawSecret || '').trim();
  if (!secret) return '';
  if (secret.length <= 2) return '••';
  if (secret.length <= 4) return `${'•'.repeat(secret.length - 2)}${secret.slice(-2)}`;
  return `${'•'.repeat(Math.min(8, secret.length - 4))}${secret.slice(-4)}`;
}

export function maskApiKey(rawKey) {
  return maskSecret(rawKey);
}

export function formatEnquiryWhatsAppText(enquiry) {
  if (!enquiry) return '';
  return formatEnquiryForCopy(enquiry);
}

export function getWhatsAppAlertSettings() {
  const stored = safeReadSettingsFile();

  const envProvider = normalizeProvider(process.env.WHATSAPP_PROVIDER);
  const envPhone = String(
    process.env.WHATSAPP_ADMIN_NUMBER ||
      process.env.CALLMEBOT_PHONE ||
      DEFAULT_ADMIN_WHATSAPP_NUMBER
  ).trim();
  const envEnabled = process.env.WHATSAPP_ALERTS_ENABLED !== 'false';

  const envGreenUrl = normalizeGreenApiUrl(process.env.GREEN_API_URL);
  const envGreenId = String(process.env.GREEN_API_ID_INSTANCE || '').trim();
  const envGreenToken = String(process.env.GREEN_API_TOKEN_INSTANCE || '').trim();
  const envTextMeBotKey = String(process.env.TEXTMEBOT_API_KEY || '').trim();
  const envCallMeBotKey = String(process.env.CALLMEBOT_API_KEY || '').trim();

  const greenApiUrl = normalizeGreenApiUrl(stored.greenApiUrl || envGreenUrl);
  const greenApiInstanceId = String(stored.greenApiInstanceId || envGreenId).trim();
  const greenApiToken = String(stored.greenApiToken || envGreenToken).trim();
  const textmebotApiKey = String(stored.textmebotApiKey || envTextMeBotKey).trim();
  const callmebotApiKey = String(stored.callmebotApiKey || stored.apiKey || envCallMeBotKey).trim();

  const inferredProvider =
    normalizeProvider(stored.provider) ||
    envProvider ||
    (greenApiInstanceId && greenApiToken
      ? 'greenapi'
      : textmebotApiKey
      ? 'textmebot'
      : callmebotApiKey
      ? 'callmebot'
      : 'greenapi');

  const phone = normalizeWhatsAppPhone(stored.phone || envPhone || DEFAULT_ADMIN_WHATSAPP_NUMBER);
  const enabled = typeof stored.enabled === 'boolean' ? stored.enabled : envEnabled;

  const isGreenConfigured = Boolean(greenApiUrl && greenApiInstanceId && greenApiToken && phone);
  const isTextMeBotConfigured = Boolean(textmebotApiKey && phone);
  const isCallMeBotConfigured = Boolean(callmebotApiKey && phone);

  const configured =
    inferredProvider === 'greenapi'
      ? isGreenConfigured
      : inferredProvider === 'textmebot'
      ? isTextMeBotConfigured
      : isCallMeBotConfigured;

  const envConfigured = Boolean(
    (envGreenId && envGreenToken) || envTextMeBotKey || envCallMeBotKey
  );

  return {
    provider: inferredProvider,
    configured,
    enabled,
    phone,
    displayPhone: formatWhatsAppPhoneDisplay(phone),
    greenApiUrl,
    greenApiInstanceId,
    greenApiToken,
    textmebotApiKey,
    callmebotApiKey,
    maskedGreenApiToken: maskSecret(greenApiToken),
    maskedTextMeBotKey: maskSecret(textmebotApiKey),
    maskedCallMeBotKey: maskSecret(callmebotApiKey),
    maskedApiKey:
      inferredProvider === 'greenapi'
        ? maskSecret(greenApiToken)
        : inferredProvider === 'textmebot'
        ? maskSecret(textmebotApiKey)
        : maskSecret(callmebotApiKey),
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
    maskedTextMeBotKey: s.maskedTextMeBotKey,
    maskedCallMeBotKey: s.maskedCallMeBotKey,
    maskedApiKey: s.maskedApiKey,
    envConfigured: s.envConfigured,
    updatedAt: s.updatedAt,
  };
}

export function saveWhatsAppAlertSettings(input = {}) {
  const current = getWhatsAppAlertSettings();
  const stored = safeReadSettingsFile();

  const nextProvider = normalizeProvider(input.provider) || current.provider;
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
  const nextTextMeBotKey =
    typeof input.textmebotApiKey === 'string' && input.textmebotApiKey.trim()
      ? input.textmebotApiKey.trim()
      : String(stored.textmebotApiKey || '');
  const rawCallMeBotInput =
    typeof input.callmebotApiKey === 'string'
      ? input.callmebotApiKey
      : typeof input.apiKey === 'string'
      ? input.apiKey
      : '';
  const nextCallMeBotKey =
    rawCallMeBotInput.trim() || String(stored.callmebotApiKey || stored.apiKey || '');

  const payload = {
    provider: nextProvider,
    phone: nextPhone,
    enabled: nextEnabled,
    greenApiUrl: nextGreenUrl,
    greenApiInstanceId: nextGreenId,
    greenApiToken: nextGreenToken,
    textmebotApiKey: nextTextMeBotKey,
    callmebotApiKey: nextCallMeBotKey,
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

function isGatewayErrorText(snippet) {
  const lower = snippet.toLowerCase();
  return (
    lower.includes('apikey is invalid') ||
    lower.includes('invalid apikey') ||
    lower.includes('invalid api key') ||
    lower.includes('not activated') ||
    lower.includes('not connected') ||
    lower.includes('error:') ||
    lower.includes('failed') ||
    lower.includes('exceeded') ||
    lower.includes('not found') ||
    lower.includes('too many')
  );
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

async function dispatchGreenApi(messageText, config) {
  const baseUrl = normalizeGreenApiUrl(config.greenApiUrl);
  const idInstance = String(config.greenApiInstanceId || '').trim();
  const token = String(config.greenApiToken || '').trim();

  if (!idInstance || !token) {
    return {
      ok: false,
      skipped: true,
      provider: 'greenapi',
      phone: config.phone,
      error: 'Green-API idInstance and apiTokenInstance are required.',
    };
  }

  const chatId = `${config.phone.replace(/\D/g, '')}@c.us`;
  const endpoint = `${baseUrl}/waInstance${encodeURIComponent(idInstance)}/sendMessage/${encodeURIComponent(token)}`;

  try {
    const result = await executeWithRetry(async () => {
      const res = await fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId,
          message: messageText,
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
        phone: config.phone,
        statusCode: res.status,
        messageId: json.idMessage,
        details: `Sent via Green-API (id: ${json.idMessage}).`,
      };
    });

    return result;
  } catch (err) {
    return {
      ok: false,
      provider: 'greenapi',
      phone: config.phone,
      statusCode: err?.statusCode || null,
      error: err?.message || 'Failed to send via Green-API.',
    };
  }
}

async function dispatchUrlQueryBot({ provider, endpointBase, phoneParam, apiKey, messageText, phone }) {
  if (!apiKey) {
    const label = provider === 'textmebot' ? 'TextMeBot' : 'CallMeBot';
    return {
      ok: false,
      skipped: true,
      provider,
      phone,
      error: `${label} API key is not configured.`,
    };
  }

  const url = new URL(endpointBase);
  url.searchParams.set(phoneParam, phone);
  url.searchParams.set('apikey', apiKey);
  url.searchParams.set('text', messageText);

  try {
    return await executeWithRetry(async () => {
      const res = await fetchWithTimeout(url.toString(), { method: 'GET' });
      const rawBody = await res.text().catch(() => '');
      const snippet = cleanResponseSnippet(rawBody);
      const bodyError = isGatewayErrorText(snippet);

      if (!res.ok || bodyError) {
        const err = new Error(snippet || `${provider} HTTP ${res.status}`);
        err.statusCode = res.status;
        err.nonRetryable = (res.status >= 400 && res.status < 500) || bodyError;
        throw err;
      }

      return {
        ok: true,
        provider,
        phone,
        statusCode: res.status,
        details: snippet || 'Message queued cleanly.',
      };
    });
  } catch (err) {
    return {
      ok: false,
      provider,
      phone,
      statusCode: err?.statusCode || null,
      error: err?.message || `Failed to send WhatsApp via ${provider}.`,
    };
  }
}

export async function sendWhatsAppAlert(messageText, overrides = {}) {
  const settings = getWhatsAppAlertSettings();
  const provider = normalizeProvider(overrides.provider) || settings.provider;
  const phone = overrides.phone ? normalizeWhatsAppPhone(overrides.phone) : settings.phone;
  const forceSend = Boolean(overrides.forceSend);
  const text = String(messageText || '').trim();

  if (!text) {
    return {
      ok: false,
      skipped: true,
      provider,
      phone,
      error: 'Message text is empty.',
    };
  }

  if (!forceSend && !settings.enabled) {
    return {
      ok: false,
      skipped: true,
      provider,
      phone,
      error: 'WhatsApp alerts are currently paused.',
    };
  }

  let result;
  if (provider === 'greenapi') {
    result = await dispatchGreenApi(text, {
      phone,
      greenApiUrl: overrides.greenApiUrl || settings.greenApiUrl,
      greenApiInstanceId: overrides.greenApiInstanceId || settings.greenApiInstanceId,
      greenApiToken: overrides.greenApiToken || settings.greenApiToken,
    });
  } else if (provider === 'textmebot') {
    result = await dispatchUrlQueryBot({
      provider: 'textmebot',
      endpointBase: TEXTMEBOT_ENDPOINT,
      phoneParam: 'recipient',
      apiKey: String(overrides.textmebotApiKey || settings.textmebotApiKey || '').trim(),
      messageText: text,
      phone,
    });
  } else {
    result = await dispatchUrlQueryBot({
      provider: 'callmebot',
      endpointBase: CALLMEBOT_ENDPOINT,
      phoneParam: 'phone',
      apiKey: String(
        overrides.callmebotApiKey || overrides.apiKey || settings.callmebotApiKey || ''
      ).trim(),
      messageText: text,
      phone,
    });
  }

  if (!result.ok && !result.skipped) {
    console.warn(`[WhatsApp] ${provider} notice for ${phone}: ${result.error}`);
  }

  return result;
}

export async function sendCallMeBotWhatsApp(messageText, overrides = {}) {
  return sendWhatsAppAlert(messageText, {
    ...overrides,
    provider: overrides.provider || 'callmebot',
  });
}

export async function sendNewEnquiryWhatsAppAlert(enquiry) {
  if (!enquiry) return { ok: false, skipped: true };
  const text = formatEnquiryWhatsAppText(enquiry);
  if (!text) return { ok: false, skipped: true };
  return sendWhatsAppAlert(text);
}
