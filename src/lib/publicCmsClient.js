const STORAGE_KEYS = {
  hero: 'reelxpress_cms_hero',
  pricing: 'reelxpress_cms_pricing',
  testimonials: 'reelxpress_cms_testimonials',
  faqs: 'reelxpress_cms_faqs',
};

const CACHE_TTL_MS = 30000;

const memoryCache = {
  hero: { data: null, ts: 0, promise: null },
  pricing: { data: null, ts: 0, promise: null },
  testimonials: { data: null, ts: 0, promise: null },
  faqs: { data: null, ts: 0, promise: null },
};

function readLocalCache(type) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS[type]);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed?.data)) return parsed.data;
    return null;
  } catch {
    return null;
  }
}

function writeLocalCache(type, data) {
  if (typeof window === 'undefined' || !Array.isArray(data)) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS[type], JSON.stringify(data));
  } catch {
  }
}

export function getCachedPublicCms(type) {
  if (memoryCache[type]?.data) return memoryCache[type].data;
  const cached = readLocalCache(type);
  if (cached) {
    memoryCache[type].data = cached;
    return cached;
  }
  return null;
}

export async function fetchPublicCms(type, { forceRefresh = false } = {}) {
  const bucket = memoryCache[type];
  if (!bucket) return [];

  if (!forceRefresh && bucket.data && Date.now() - bucket.ts < CACHE_TTL_MS) {
    return bucket.data;
  }

  if (!forceRefresh && bucket.promise) {
    return bucket.promise;
  }

  const req = fetch(`/api/cms?type=${encodeURIComponent(type)}${forceRefresh ? '&fresh=1' : ''}`, {
    cache: forceRefresh ? 'no-store' : 'default',
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        bucket.data = json.data;
        bucket.ts = Date.now();
        writeLocalCache(type, json.data);
        return json.data;
      }
      return bucket.data || readLocalCache(type) || [];
    })
    .catch(() => bucket.data || readLocalCache(type) || [])
    .finally(() => {
      if (bucket.promise === req) bucket.promise = null;
    });

  bucket.promise = req;
  return req;
}
