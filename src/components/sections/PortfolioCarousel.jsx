'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import Icon from '@/components/ui/Icon';
import { REEL_PORTFOLIO } from '@/lib/data';
import { fetchPublicCms, getCachedPublicCms } from '@/lib/publicCmsClient';
import { normalizeHeroSlides, getMediaCdnUrl } from '@/lib/mediaCdn';

function formatTime(seconds) {
  if (!seconds || isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

const INITIAL_REELS = normalizeHeroSlides(REEL_PORTFOLIO);

function getWrappedDiff(index, activeIndex, totalCards) {
  const rawDiff = index - activeIndex;
  let diff = ((rawDiff % totalCards) + totalCards) % totalCards;
  if (diff > totalCards / 2) {
    diff -= totalCards;
  }
  return diff;
}

function buildCardSlotStyle(diff, totalCards, windowWidth) {
  const isMobile = windowWidth < 640;
  const isTablet = windowWidth >= 640 && windowWidth < 1024;

  let spacing = 165;
  if (isMobile) {
    spacing = Math.min(Math.round(windowWidth * 0.26), 114);
  } else if (isTablet) {
    spacing = 124;
  } else if (windowWidth < 1320) {
    spacing = Math.max(122, Math.round(windowWidth * 0.115));
  }

  const absDiff = Math.abs(diff);
  const maxDesktopSide = totalCards >= 5 ? 3 : totalCards >= 3 ? 1 : 0;
  const maxTabletSide = totalCards >= 5 ? 2 : totalCards >= 3 ? 1 : 0;

  let tx = 0;
  let ty = 0;
  let scale = 1;
  let rot = 0;
  let zIndex = 10;
  let opacity = 1;
  let filter = 'brightness(1)';
  let pointerEvents = 'auto';

  if (isMobile) {
    const cardWidth = Math.min(Math.round(windowWidth * 0.70), 248);
    const cardGap = 15;
    const mobileSpacing = cardWidth + cardGap;
    tx = diff * mobileSpacing;
    scale = absDiff === 0 ? 1 : 0.94;
    zIndex = absDiff === 0 ? 30 : Math.max(1, 20 - absDiff);
    opacity = absDiff === 0 ? 1 : absDiff === 1 ? 0.72 : 0;
    filter = absDiff === 0 ? 'brightness(1) contrast(1)' : 'brightness(0.8) contrast(0.95)';
    pointerEvents = absDiff <= 1 ? 'auto' : 'none';
  } else if (isTablet) {
    tx = diff * spacing;
    ty = absDiff === 0 ? 0 : absDiff === 1 ? 10 : absDiff === 2 ? 20 : 30;
    scale = absDiff === 0 ? 1.08 : absDiff === 1 ? 0.92 : absDiff === 2 ? 0.78 : 0.65;
    rot = diff === 0 ? 0 : diff < 0 ? (diff === -1 ? -4.5 : diff === -2 ? -9 : -13) : diff === 1 ? 4.5 : diff === 2 ? 9 : 13;
    zIndex = absDiff === 0 ? 30 : absDiff === 1 ? 20 : absDiff === 2 ? 10 : 5;
    opacity =
      absDiff === 0
        ? 1
        : absDiff <= maxTabletSide
        ? absDiff === 1
          ? 0.9
          : 0.72
        : 0;
    pointerEvents = absDiff <= maxTabletSide ? 'auto' : 'none';
    filter =
      absDiff === 0
        ? 'brightness(1) contrast(1)'
        : absDiff === 1
        ? 'brightness(0.9) contrast(0.96)'
        : absDiff === 2
        ? 'brightness(0.78) contrast(0.92)'
        : 'brightness(0.65) contrast(0.88)';
  } else {
    tx = diff * spacing;
    ty = absDiff === 0 ? 0 : absDiff === 1 ? 12 : absDiff === 2 ? 24 : 36;
    scale = absDiff === 0 ? 1.1 : absDiff === 1 ? 0.95 : absDiff === 2 ? 0.82 : 0.70;
    rot = diff === 0 ? 0 : diff < 0 ? (diff === -1 ? -5.5 : diff === -2 ? -11 : -16) : diff === 1 ? 5.5 : diff === 2 ? 11 : 16;
    zIndex = absDiff === 0 ? 30 : absDiff === 1 ? 20 : absDiff === 2 ? 10 : 5;
    opacity =
      absDiff === 0
        ? 1
        : absDiff <= maxDesktopSide
        ? absDiff === 1
          ? 0.94
          : absDiff === 2
          ? 0.82
          : 0.65
        : 0;
    pointerEvents = absDiff <= maxDesktopSide ? 'auto' : 'none';
    filter =
      absDiff === 0
        ? 'brightness(1) contrast(1)'
        : absDiff === 1
        ? 'brightness(0.92) contrast(0.98)'
        : absDiff === 2
        ? 'brightness(0.84) contrast(0.94)'
        : 'brightness(0.74) contrast(0.90)';
  }

  if (opacity === 0) {
    pointerEvents = 'none';
  }

  return {
    '--slot-tx': `${tx}px`,
    '--slot-scale': `${scale}`,
    transform: isMobile
      ? `translateX(calc(-50% + ${tx}px)) translateY(-50%) scale(${scale})`
      : `translateX(calc(-50% + ${tx}px)) translateY(calc(-50% + ${ty}px)) scale(${scale}) rotate(${rot}deg)`,
    zIndex,
    opacity,
    filter,
    pointerEvents,
    visibility: opacity === 0 ? 'hidden' : 'visible',
  };
}

export default function PortfolioCarousel({ onShowToast: _onShowToast } = {}) {
  const [reels, setReels] = useState(INITIAL_REELS);
  const [activeReelIndex, setActiveReelIndex] = useState(() => Math.floor(INITIAL_REELS.length / 2));
  const [windowWidth, setWindowWidth] = useState(1200);
  const [isMounted, setIsMounted] = useState(false);
  const [isInViewport, setIsInViewport] = useState(false);

  const containerRef = useRef(null);
  const activeVideoRef = useRef(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const [fullscreenIndex, setFullscreenIndex] = useState(null);
  const [isFullscreenPlaying, setIsFullscreenPlaying] = useState(false);
  const [isFullscreenMuted, setIsFullscreenMuted] = useState(true);
  const [fullscreenCurrentTime, setFullscreenCurrentTime] = useState(0);
  const [fullscreenDuration, setFullscreenDuration] = useState(0);
  const fullscreenVideoRef = useRef(null);

  const [unmutedIndex, setUnmutedIndex] = useState(null);
  const [failedPosters, setFailedPosters] = useState({});

  const [toast, setToast] = useState({ visible: false, message: '', icon: '' });
  const toastTimer = useRef(null);

  const showToast = useCallback((message, icon = '') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ visible: true, message, icon });
    toastTimer.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2800);
  }, []);

  const dragStartX = useRef(0);
  const dragStartY = useRef(0);
  const hasDragged = useRef(false);
  const hasUserInteractedRef = useRef(false);

  const totalCards = reels.length;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInViewport(Boolean(entry?.isIntersecting));
      },
      { threshold: 0.05, rootMargin: '200px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let isSubscribed = true;

    const isPlayableReel = (item) =>
      Boolean(item && (item.videoUrl || item.videoSrc) && item.mediaType !== 'image');

    const applySlides = (slides) => {
      if (!isSubscribed || !Array.isArray(slides) || slides.length === 0) return;
      const normalized = normalizeHeroSlides(slides);
      if (normalized.length > 0) {
        setReels(normalized);
        setActiveReelIndex((prev) => {
          const mid = Math.floor(normalized.length / 2);
          if (!hasUserInteractedRef.current) {
            if (isPlayableReel(normalized[mid])) return mid;
            for (let offset = 1; offset < normalized.length; offset++) {
              const right = (mid + offset) % normalized.length;
              if (isPlayableReel(normalized[right])) return right;
              const left = (mid - offset + normalized.length) % normalized.length;
              if (isPlayableReel(normalized[left])) return left;
            }
            return mid;
          }
          return prev >= normalized.length ? mid : prev;
        });
      }
    };

    const cached = getCachedPublicCms('hero');
    if (cached && cached.length > 0) {
      applySlides(cached);
    }

    fetchPublicCms('hero').then(applySlides).catch(() => {});

    const handleCmsUpdate = (e) => {
      if (!e.detail?.type || e.detail.type === 'hero') {
        fetchPublicCms('hero', { forceRefresh: true }).then(applySlides);
      }
    };
    window.addEventListener('cms-cache-invalidated', handleCmsUpdate);

    return () => {
      isSubscribed = false;
      window.removeEventListener('cms-cache-invalidated', handleCmsUpdate);
    };
  }, []);

  useEffect(() => {
    function handleResize() {
      setWindowWidth(window.innerWidth);
    }
    setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const videoEl = activeVideoRef.current;
    if (!videoEl) return;

    if (!isInViewport || fullscreenIndex !== null) {
      if (!videoEl.paused) videoEl.pause();
      videoEl.muted = true;
      return;
    }

    const shouldUnmute = unmutedIndex === activeReelIndex;
    videoEl.muted = !shouldUnmute;
    if (shouldUnmute) {
      videoEl.volume = 1.0;
    }
    videoEl.play().catch(() => {
      if (videoEl) {
        videoEl.muted = true;
        videoEl.play().catch(() => {});
      }
    });
  }, [activeReelIndex, reels, isInViewport, unmutedIndex, fullscreenIndex]);

  const getCardStyle = useCallback(
    (index) => {
      const diff = getWrappedDiff(index, activeReelIndex, totalCards);
      return buildCardSlotStyle(diff, totalCards, windowWidth);
    },
    [activeReelIndex, totalCards, windowWidth]
  );

  const selectCard = useCallback(
    (index) => {
      hasUserInteractedRef.current = true;
      const nextIndex = (index + totalCards) % totalCards;
      setActiveReelIndex(nextIndex);
      setUnmutedIndex((prev) => (prev !== null ? nextIndex : null));
    },
    [totalCards]
  );

  const openFullscreen = useCallback(
    (index, e) => {
      if (e) e.stopPropagation();
      hasUserInteractedRef.current = true;

      setUnmutedIndex(null);

      setFullscreenIndex(index);
      setFullscreenCurrentTime(0);
      setIsFullscreenPlaying(true);
      setIsFullscreenMuted(false);

      if (typeof document !== 'undefined') {
        document.body.style.overflow = 'hidden';
      }

      showToast('Sound ON', 'volume_up');
    },
    [showToast]
  );

  const closeFullscreen = useCallback(() => {
    if (fullscreenIndex === null) return;

    if (fullscreenVideoRef.current && !fullscreenVideoRef.current.paused) {
      fullscreenVideoRef.current.pause();
    }

    const returningIndex = fullscreenIndex;
    setFullscreenIndex(null);
    setIsFullscreenPlaying(false);

    setUnmutedIndex(returningIndex);

    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }, [fullscreenIndex]);

  const handleCardClick = useCallback(
    (index) => {
      if (hasDragged.current) return;
      hasUserInteractedRef.current = true;
      if (index !== activeReelIndex) {
        selectCard(index);
        setUnmutedIndex(index);
      } else {
        setUnmutedIndex((prev) => (prev === index ? null : index));
      }
    },
    [activeReelIndex, selectCard]
  );

  const toggleFullscreenPlay = useCallback((e) => {
    if (e) e.stopPropagation();
    if (!fullscreenVideoRef.current) return;
    if (fullscreenVideoRef.current.paused) {
      fullscreenVideoRef.current.play().then(() => {
        setIsFullscreenPlaying(true);
      }).catch(() => {});
    } else {
      fullscreenVideoRef.current.pause();
      setIsFullscreenPlaying(false);
    }
  }, []);

  const handleVideoTap = useCallback((e) => {
    if (e) e.stopPropagation();
    if (!fullscreenVideoRef.current) return;

    if (isFullscreenMuted) {
      fullscreenVideoRef.current.muted = false;
      fullscreenVideoRef.current.volume = 1.0;
      setIsFullscreenMuted(false);
      showToast('Sound ON', 'volume_up');
      if (fullscreenVideoRef.current.paused) {
        fullscreenVideoRef.current.play().then(() => setIsFullscreenPlaying(true)).catch(() => {});
      }
    } else {
      if (fullscreenVideoRef.current.paused) {
        fullscreenVideoRef.current.play().then(() => setIsFullscreenPlaying(true)).catch(() => {});
      } else {
        fullscreenVideoRef.current.pause();
        setIsFullscreenPlaying(false);
      }
    }
  }, [isFullscreenMuted, showToast]);

  const handleFullscreenSeek = useCallback((e) => {
    if (e) e.stopPropagation();
    if (!fullscreenVideoRef.current || !fullscreenDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const fraction = Math.max(0, Math.min(1, clickX / rect.width));
    fullscreenVideoRef.current.currentTime = fraction * fullscreenDuration;
    setFullscreenCurrentTime(fraction * fullscreenDuration);
  }, [fullscreenDuration]);

  useEffect(() => {
    if (fullscreenIndex !== null && fullscreenVideoRef.current) {
      fullscreenVideoRef.current.currentTime = 0;
      fullscreenVideoRef.current.muted = isFullscreenMuted;
      fullscreenVideoRef.current
        .play()
        .then(() => {
          setIsFullscreenPlaying(true);
        })
        .catch(() => {
          if (fullscreenVideoRef.current) {
            fullscreenVideoRef.current.muted = true;
            setIsFullscreenMuted(true);
            fullscreenVideoRef.current.play().then(() => setIsFullscreenPlaying(true)).catch(() => {});
          }
        });
    }
  }, [fullscreenIndex, isFullscreenMuted]);

  useEffect(() => {
    if (fullscreenIndex === null) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeFullscreen();
      } else if (e.code === 'Space') {
        e.preventDefault();
        toggleFullscreenPlay();
      } else if (e.key === 'm' || e.key === 'M') {
        if (!fullscreenVideoRef.current) return;
        const nextMuted = !fullscreenVideoRef.current.muted;
        fullscreenVideoRef.current.muted = nextMuted;
        if (!nextMuted) fullscreenVideoRef.current.volume = 1.0;
        setIsFullscreenMuted(nextMuted);
        showToast(nextMuted ? 'Sound muted' : 'Sound ON', nextMuted ? 'volume_off' : 'volume_up');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fullscreenIndex, closeFullscreen, toggleFullscreenPlay, showToast]);

  const handleTouchStart = (e) => {
    dragStartX.current = e.changedTouches[0].clientX;
    dragStartY.current = e.changedTouches[0].clientY;
    hasDragged.current = false;
  };

  const handleTouchEnd = (e) => {
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const diffX = endX - dragStartX.current;
    const diffY = endY - dragStartY.current;

    if (Math.abs(diffX) > 30 && Math.abs(diffX) > Math.abs(diffY)) {
      hasDragged.current = true;
      if (diffX > 0) {
        selectCard(activeReelIndex - 1);
      } else {
        selectCard(activeReelIndex + 1);
      }
    }
  };

  return (
    <div
      id="fanned-carousel-container"
      ref={containerRef}
      suppressHydrationWarning
      className="my-6 md:my-10 relative w-full overflow-hidden sm:overflow-visible"
    >
      <div
        id="fanned-carousel-track"
        suppressHydrationWarning
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {reels.map((reel, index) => {
          const isCenter = index === activeReelIndex;
          const cardStyle = getCardStyle(index);
          const reelIdKey = String(reel.id !== undefined && reel.id !== null ? reel.id : index);
          const fallbackPoster = getMediaCdnUrl(`/thumbnails/hero-video-${(index % 7) + 1}.webp`);
          const rawPoster = reel.mediaType === 'image' ? (reel.imageUrl || reel.poster || fallbackPoster) : (reel.poster || fallbackPoster);
          const posterSrc = failedPosters[reelIdKey] ? fallbackPoster : rawPoster;
          const videoMp4 = reel.videoUrl || reel.videoSrc || '';
          const videoWebm = reel.videoWebmUrl || '';
          const isVideoReel = Boolean(videoMp4) && reel.mediaType !== 'image';
          const shouldRenderActiveVideo = isVideoReel && isCenter && isInViewport && fullscreenIndex === null;

          return (
            <div
              key={`portfolio-reel-${reelIdKey}-${index}`}
              suppressHydrationWarning
              onClick={() => handleCardClick(index)}
              style={cardStyle}
              className={`fanned-card group cursor-pointer overflow-hidden ${
                isCenter ? 'is-active ring-1 ring-white/30 shadow-[0_25px_60px_rgba(0,0,0,0.9)]' : 'ring-1 ring-white/10'
              }`}
              data-reel={index}
              role="button"
              tabIndex={0}
              aria-label={reel.title ? `${reel.title} - Watch Fullscreen` : 'Watch video'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCardClick(index);
                }
              }}
            >
              <Image
                src={posterSrc}
                alt={reel.title || 'ReelXpress Visual'}
                fill
                sizes="(max-width: 640px) 248px, 275px"
                loading={Math.abs(getWrappedDiff(index, activeReelIndex, totalCards)) <= 3 ? 'eager' : 'lazy'}
                className="object-cover transition-transform duration-500 z-10 pointer-events-none"
                onError={() => {
                  if (!failedPosters[reelIdKey]) {
                    setFailedPosters((prev) => ({ ...prev, [reelIdKey]: true }));
                  }
                }}
              />

              {shouldRenderActiveVideo && (
                <video
                  key={`active-vid-${reelIdKey}-${videoMp4}`}
                  ref={activeVideoRef}
                  poster={posterSrc}
                  autoPlay
                  muted={unmutedIndex !== index}
                  loop
                  playsInline
                  webkit-playsinline="true"
                  x5-playsinline="true"
                  preload="metadata"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 z-20 pointer-events-none"
                >
                  {videoWebm && <source src={videoWebm} type="video/webm" />}
                  <source src={videoMp4} type="video/mp4" />
                </video>
              )}

              {isCenter && isVideoReel && (
                <div
                  className="absolute top-3 right-3 z-30 pointer-events-auto"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (unmutedIndex === index) {
                      setUnmutedIndex(null);
                    } else {
                      if (index !== activeReelIndex) selectCard(index);
                      setUnmutedIndex(index);
                    }
                  }}
                >
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full backdrop-blur-md border transition-all cursor-pointer shadow-lg active:scale-95 ${
                      unmutedIndex === index
                        ? 'bg-[#ff6d29] border-[#ff6d29] text-white shadow-[0_0_15px_rgba(255,109,41,0.6)]'
                        : 'bg-black/60 border-white/20 text-white/90'
                    }`}
                    title={unmutedIndex === index ? 'Mute audio' : 'Play sound'}
                  >
                    <Icon
                      name={unmutedIndex === index ? 'volume_up' : 'volume_off'}
                      size={15}
                      className="text-current"
                    />
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
                      {unmutedIndex === index ? 'Sound ON' : 'Tap for sound'}
                    </span>
                  </div>
                </div>
              )}

              {isCenter && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openFullscreen(index, e);
                  }}
                  className="absolute bottom-3 right-3 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/25 text-white flex items-center justify-center transition-all shadow-xl active:scale-95 cursor-pointer pointer-events-auto"
                  aria-label="Watch fullscreen"
                  title="Watch fullscreen"
                >
                  <Icon
                    name="open_in_full"
                    size={16}
                  />
                </button>
              )}
            </div>
          );
        })}

        {isMounted && windowWidth >= 1024 && totalCards >= 5 && totalCards < 7 && (
          totalCards === 6 ? [-3] : [-3, 3]
        ).map((wingDiff) => {
          const targetIdx = ((activeReelIndex + wingDiff) % totalCards + totalCards) % totalCards;
          const reel = reels[targetIdx];
          if (!reel) return null;
          const reelIdKey = String(reel.id !== undefined && reel.id !== null ? reel.id : targetIdx);
          const fallbackPoster = getMediaCdnUrl(`/thumbnails/hero-video-${(targetIdx % 7) + 1}.webp`);
          const rawPoster = reel.mediaType === 'image' ? (reel.imageUrl || reel.poster || fallbackPoster) : (reel.poster || fallbackPoster);
          const posterSrc = failedPosters[reelIdKey] ? fallbackPoster : rawPoster;
          const wingStyle = buildCardSlotStyle(wingDiff, totalCards, windowWidth);
          return (
            <div
              key={`portfolio-wing-${wingDiff}`}
              suppressHydrationWarning
              onClick={() => handleCardClick(targetIdx)}
              style={wingStyle}
              className="fanned-card cursor-pointer overflow-hidden ring-1 ring-white/10"
              role="button"
              tabIndex={0}
              aria-label={reel.title ? `${reel.title} - Select Reel` : 'Select video'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCardClick(targetIdx);
                }
              }}
            >
              <Image
                src={posterSrc}
                alt={reel.title || 'ReelXpress Visual'}
                fill
                sizes="275px"
                loading="eager"
                className="object-cover transition-transform duration-500 z-10 pointer-events-none"
                onError={() => {
                  if (!failedPosters[reelIdKey]) {
                    setFailedPosters((prev) => ({ ...prev, [reelIdKey]: true }));
                  }
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-4 sm:gap-6 mt-4 md:mt-8 relative z-20">
        <button
          onClick={() => selectCard(activeReelIndex - 1)}
          aria-label="Previous Reel Card"
          className="w-11 h-11 sm:w-12 sm:h-12 min-w-[44px] min-h-[44px] rounded-full bg-[#181216] border border-white/15 text-white flex items-center justify-center active:scale-95 transition-all shadow-lg cursor-pointer touch-manipulation"
        >
          <Icon name="arrow_back" size={18} />
        </button>

        <div id="carousel-dots" className="flex items-center gap-1.5 sm:gap-2 py-2">
          {reels.map((_, dotIdx) => (
            <button
              key={dotIdx}
              onClick={() => selectCard(dotIdx)}
              aria-label={`Go to slide ${dotIdx + 1}`}
              className="p-1.5 cursor-pointer touch-manipulation group flex items-center justify-center"
            >
              <span
                className={`block rounded-full transition-all duration-200 ${
                  dotIdx === activeReelIndex
                    ? 'w-6 h-2 bg-primary-container shadow-[0_0_8px_rgba(255,109,41,0.7)]'
                    : 'w-2 h-2 bg-white/30'
                }`}
              />
            </button>
          ))}
        </div>

        <button
          onClick={() => selectCard(activeReelIndex + 1)}
          aria-label="Next Reel Card"
          className="w-11 h-11 sm:w-12 sm:h-12 min-w-[44px] min-h-[44px] rounded-full bg-[#181216] border border-white/15 text-white flex items-center justify-center active:scale-95 transition-all shadow-lg cursor-pointer touch-manipulation"
        >
          <Icon name="arrow_forward" size={18} />
        </button>
      </div>

      {isMounted && fullscreenIndex !== null && reels[fullscreenIndex] && typeof document !== 'undefined' && createPortal(
        <div
          id="reel-fullscreen-mode"
          className="fixed inset-0 z-[100050] bg-black/98 backdrop-blur-2xl flex flex-col justify-between items-center p-3 sm:p-6 select-none animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-label="Full Screen Video Player"
        >
          <div className="w-full max-w-2xl flex items-center justify-between z-50 py-1 sm:py-2">
            <button
              type="button"
              onClick={closeFullscreen}
              className="flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full bg-white/15 active:scale-95 text-white font-bold text-xs sm:text-sm backdrop-blur-md border border-white/20 transition-all cursor-pointer shadow-xl group"
              aria-label="Back to carousel"
            >
              <Icon
                name="arrow_back"
                size={16}
                className="transition-transform"
              />
              <span>Back</span>
            </button>

            <div
              className={`transition-all duration-300 transform ${
                toast.visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
              }`}
            >
              <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/85 border border-white/25 backdrop-blur-xl shadow-2xl text-white text-xs font-semibold">
                {toast.icon && (
                  <Icon name={toast.icon} size={14} className="text-[#ff6d29]" />
                )}
                <span>{toast.message}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={closeFullscreen}
              className="w-10 h-10 rounded-full bg-white/10 active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer border border-white/15"
              aria-label="Close Fullscreen (Esc)"
              title="Back / Close"
            >
              <Icon name="close" size={20} />
            </button>
          </div>

          <div className="relative flex-1 flex items-center justify-center w-full min-h-0 my-2">
            <div
              className="relative w-full max-w-[420px] sm:max-w-[440px] h-full max-h-[76vh] sm:max-h-[82vh] aspect-[9/16] rounded-2xl sm:rounded-3xl overflow-hidden bg-black shadow-[0_25px_80px_rgba(0,0,0,0.95)] border border-white/20 flex items-center justify-center cursor-pointer group"
              onClick={handleVideoTap}
            >
              {reels[fullscreenIndex].mediaType === 'image' || (!reels[fullscreenIndex].videoUrl && !reels[fullscreenIndex].videoSrc) ? (
                <Image
                  src={reels[fullscreenIndex].imageUrl || reels[fullscreenIndex].poster || getMediaCdnUrl(`/thumbnails/hero-video-${(fullscreenIndex % 7) + 1}.webp`)}
                  alt={reels[fullscreenIndex].title || 'Reel visual'}
                  fill
                  sizes="440px"
                  className="object-cover"
                />
              ) : (
                <video
                  ref={fullscreenVideoRef}
                  poster={reels[fullscreenIndex].poster || getMediaCdnUrl(`/thumbnails/hero-video-${(fullscreenIndex % 7) + 1}.webp`)}
                  playsInline
                  loop
                  webkit-playsinline="true"
                  x5-playsinline="true"
                  preload="metadata"
                  muted={isFullscreenMuted}
                  onTimeUpdate={() => {
                    if (fullscreenVideoRef.current) {
                      setFullscreenCurrentTime(fullscreenVideoRef.current.currentTime);
                    }
                  }}
                  onLoadedMetadata={() => {
                    if (fullscreenVideoRef.current) {
                      setFullscreenDuration(fullscreenVideoRef.current.duration);
                    }
                  }}
                  onEnded={() => {
                    if (fullscreenVideoRef.current) {
                      fullscreenVideoRef.current.currentTime = 0;
                      fullscreenVideoRef.current.play().catch(() => {});
                    }
                  }}
                  className="w-full h-full object-cover"
                >
                  {reels[fullscreenIndex].videoWebmUrl && (
                    <source src={reels[fullscreenIndex].videoWebmUrl} type="video/webm" />
                  )}
                  <source
                    src={reels[fullscreenIndex].videoUrl || reels[fullscreenIndex].videoSrc}
                    type="video/mp4"
                  />
                </video>
              )}

              {!isFullscreenPlaying && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[2px] z-20 pointer-events-none">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#ff6d29] text-white flex items-center justify-center shadow-[0_0_30px_rgba(255,109,41,0.8)] transform scale-100 transition-transform">
                    <svg className="w-7 h-7 sm:w-8 sm:h-8 fill-white translate-x-0.5" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="w-full max-w-xl z-50 flex flex-col gap-2 p-3 sm:p-3.5 rounded-2xl bg-[#141015]/95 border border-white/15 backdrop-blur-xl shadow-2xl">
            <div
              onClick={(e) => handleFullscreenSeek(e)}
              className="relative w-full h-5 flex items-center cursor-pointer"
            >
              <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-[#ff6d29] transition-all duration-75"
                  style={{
                    width: `${fullscreenDuration ? (fullscreenCurrentTime / fullscreenDuration) * 100 : 0}%`,
                  }}
                />
              </div>
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white shadow-lg border-2 border-[#ff6d29] scale-100 transition-transform"
                style={{
                  left: `${fullscreenDuration ? (fullscreenCurrentTime / fullscreenDuration) * 100 : 0}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggleFullscreenPlay}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/15 text-white flex items-center justify-center transition-all active:scale-90 cursor-pointer"
                  aria-label={isFullscreenPlaying ? 'Pause' : 'Play'}
                >
                  <Icon
                    name={isFullscreenPlaying ? 'pause' : 'play_arrow'}
                    size={22}
                  />
                </button>
                <span className="text-xs font-mono text-white/90">
                  {formatTime(fullscreenCurrentTime)} / {formatTime(fullscreenDuration)}
                </span>
              </div>

              <button
                type="button"
                onClick={closeFullscreen}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-white/80 transition-colors cursor-pointer"
              >
                <Icon name="arrow_back" size={16} />
                <span>Back to reels</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
