const MEDIA_CDN_BASE = (process.env.NEXT_PUBLIC_MEDIA_CDN_URL || '').replace(/\/+$/, '');

export function getMediaCdnUrl(assetPath) {
  if (!assetPath || typeof assetPath !== 'string') return '';
  if (/^https?:\/\//i.test(assetPath) || assetPath.startsWith('data:')) {
    return assetPath;
  }
  const normalized = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return MEDIA_CDN_BASE ? `${MEDIA_CDN_BASE}${normalized}` : normalized;
}

const HERO_FILE_PATTERN = /hero-0([1-5])\.mp4/i;

const LEGACY_THUMBNAIL_PATTERN = /\/thumbnails\/(hero-video-[1-7]|reel-frame-[1-7])\.jpg$/i;

const CREATOR_AVATAR_PATTERN = /\/creators\/(dp-[1-5])\.jpg$/i;

export function toWebpAsset(src, fallback = '') {
  if (!src || typeof src !== 'string') return fallback;
  if (src.startsWith('data:image/') && src.length > 4096) {
    return fallback;
  }
  if (/\.heic(\?|$)/i.test(src)) {
    return fallback;
  }
  if (/\/brand\/icon-gold\.png$/i.test(src)) {
    return getMediaCdnUrl('/brand/icon-gold-sm.webp');
  }
  if (LEGACY_THUMBNAIL_PATTERN.test(src)) {
    return getMediaCdnUrl(src.replace(/\.jpg$/i, '.webp'));
  }
  if (CREATOR_AVATAR_PATTERN.test(src)) {
    return getMediaCdnUrl(src.replace(/\.jpg$/i, '.webp'));
  }
  return getMediaCdnUrl(src);
}

export function normalizeVideoSources(slide, index = 0) {
  const rawVideo = slide?.videoUrl || slide?.videoSrc || '';
  const fallbackPoster = getMediaCdnUrl(`/thumbnails/hero-video-${(index % 7) + 1}.webp`);
  const poster = toWebpAsset(slide?.poster || slide?.posterUrl || slide?.imageUrl, fallbackPoster) || fallbackPoster;

  if (!rawVideo || slide?.mediaType === 'image') {
    const imageUrl = toWebpAsset(slide?.imageUrl || slide?.poster || slide?.posterUrl, fallbackPoster) || fallbackPoster;
    return {
      videoUrl: '',
      videoWebmUrl: '',
      videoSrc: '',
      poster,
      imageUrl,
    };
  }

  const heroMatch = rawVideo.match(HERO_FILE_PATTERN);
  if (heroMatch) {
    const num = heroMatch[1];
    const mp4 = getMediaCdnUrl(`/videos/hero-0${num}.mp4`);
    const webm = getMediaCdnUrl(`/videos/hero-0${num}.webm`);
    return {
      videoUrl: mp4,
      videoWebmUrl: webm,
      videoSrc: mp4,
      poster: getMediaCdnUrl(`/thumbnails/hero-video-${num}.webp`),
      imageUrl: slide?.imageUrl ? toWebpAsset(slide.imageUrl, fallbackPoster) : fallbackPoster,
    };
  }

  const explicitWebm = slide?.videoWebmUrl ? getMediaCdnUrl(slide.videoWebmUrl) : '';
  const mp4Fallback = rawVideo.startsWith('/') ? getMediaCdnUrl(rawVideo) : rawVideo;
  const derivedWebm = !explicitWebm && /^\/videos\/.+\.mp4$/i.test(rawVideo)
    ? getMediaCdnUrl(rawVideo.replace(/\.mp4$/i, '.webm'))
    : explicitWebm;

  return {
    videoUrl: mp4Fallback,
    videoWebmUrl: derivedWebm,
    videoSrc: mp4Fallback,
    poster,
    imageUrl: slide?.imageUrl ? toWebpAsset(slide.imageUrl, fallbackPoster) : fallbackPoster,
  };
}

export function normalizeHeroSlides(slides) {
  if (!Array.isArray(slides)) return [];
  const seenVideoUrls = new Set();
  const normalized = [];

  for (let i = 0; i < slides.length; i += 1) {
    const slide = slides[i];
    if (!slide || slide.enabled === false) continue;
    const sources = normalizeVideoSources(slide, i);
    const key = sources.videoUrl ? sources.videoUrl.split('?')[0] : '';

    if (key) {
      if (seenVideoUrls.has(key)) {
        continue;
      }
      seenVideoUrls.add(key);
    }

    normalized.push({
      ...slide,
      ...sources,
    });
  }

  return normalized;
}
