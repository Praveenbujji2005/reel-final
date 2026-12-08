'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { toWebpAsset } from '@/lib/mediaCdn';

const STAR_PATH =
  'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z';

export default function TestimonialCard({ name, role, quote, review, rating = 5, avatar }) {
  const displayText = (quote || review || '').trim();
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedAvatar = toWebpAsset(avatar, '');
  const starCount = Math.max(1, Math.min(5, Number(rating) || 5));

  return (
    <article
      className="w-full max-w-[380px] md:w-[323px] min-h-[200px] shrink-0 rounded-2xl bg-[#110e13] border border-white/10 p-4 sm:p-5 md:p-6 flex flex-col justify-between cursor-default select-none mx-auto"
    >
      <div>
        <div
          className="flex items-center text-primary-container mb-3.5 origin-left"
          aria-label={`${starCount} out of 5 stars`}
        >
          <svg
            width={starCount * 20}
            height="16"
            viewBox={`0 0 ${starCount * 28} 24`}
            className="fill-[#ff6d29] text-[#ff6d29] drop-shadow-[0_0_6px_rgba(255,109,41,0.35)]"
            aria-hidden="true"
          >
            {[...Array(starCount)].map((_, i) => (
              <path key={i} d={STAR_PATH} transform={`translate(${i * 28}, 0)`} />
            ))}
          </svg>
        </div>

        <p className="text-text-primary font-bold text-[13.5px] xs:text-sm sm:text-[15px] md:text-base leading-relaxed mb-4 sm:mb-6">
          &ldquo;{displayText}&rdquo;
        </p>
      </div>

      <div className="pt-3.5 sm:pt-4 border-t border-border-specular/40 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden shrink-0 border border-[#FF7A33]/45 bg-[#1b151e] shadow-[0_0_12px_rgba(255,122,51,0.22)] flex items-center justify-center relative">
            {resolvedAvatar && !imgFailed ? (
              <Image
                src={resolvedAvatar}
                alt={name || 'Client avatar'}
                width={44}
                height={44}
                sizes="44px"
                loading="lazy"
                className="w-full h-full object-cover"
                onError={() => setImgFailed(true)}
              />
            ) : (
              <span
                className="avatar-fallback flex w-full h-full items-center justify-center font-bold text-xs sm:text-sm text-[#FF7A33] bg-gradient-to-br from-[#2a1d26] to-[#161218]"
              >
                {name ? name.charAt(0).toUpperCase() : 'R'}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-text-primary font-bold text-xs sm:text-sm md:text-base leading-snug truncate">
              {name}
            </div>
            <div className="text-primary text-[11px] sm:text-xs md:text-sm font-medium leading-snug mt-0.5 truncate">
              {role}
            </div>
          </div>
        </div>

        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-surface-container flex items-center justify-center text-primary-container border border-border-specular/40 shrink-0">
          <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#ff6d29]" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z" />
          </svg>
        </div>
      </div>
    </article>
  );
}
