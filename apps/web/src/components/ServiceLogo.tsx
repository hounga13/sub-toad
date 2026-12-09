import React from 'react';

interface ServiceLogoProps {
  serviceId: string;
  name: string;
  brandColor?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 28,
  md: 36,
  lg: 48,
};

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/**
 * 서비스별 공식 앱/웹사이트 아이콘 로컬 정적 에셋 매핑
 */
const SERVICE_LOGO_FILES: Record<string, string> = {
  netflix: 'netflix.jpg',
  'youtube-premium': 'youtube-premium.jpg',
  'youtube-lite': 'youtube-premium.jpg',
  'disney-plus': 'disney-plus.jpg',
  tving: 'tving.jpg',
  wavve: 'wavve.jpg',
  spotify: 'spotify.jpg',
  'apple-music': 'apple-music.jpg',
  melon: 'melon.jpg',
  'google-ai': 'google-ai.jpg',
  'chatgpt-plus': 'chatgpt-plus.jpg',
  'claude-pro': 'claude-pro.jpg',
  'perplexity-pro': 'perplexity-pro.jpg',
  'notion-plus': 'notion-plus.jpg',
  'google-one': 'google-one.jpg',
  'icloud-plus': 'icloud-plus.png',
  'microsoft-365': 'microsoft-365.jpg',
  'naver-plus': 'naver-plus.jpg',
  'coupang-wow': 'coupang-wow.jpg',
  millie: 'millie.jpg',
  'uplus-udok': 'uplus-udok.png',
  'skt-t-universe': 'skt-t-universe.jpg',
  'kt-subscribe': 'kt-subscribe.jpg',
  'apple-one': 'apple-one.png',
  'pickle-plus': 'pickle-plus.jpg',
  linkid: 'linkid.jpg',
};

const LIGHT_BG_IDS = new Set([
  'apple-one',
  'icloud-plus',
  'uplus-udok',
  'notion-plus',
  'google-one',
  'microsoft-365',
  'pickle-plus',
]);

/**
 * 구독 서비스 공식 아이콘 컴포넌트
 * - 공식 앱스토어/웹사이트 아이콘을 로컬 번들링해 외부 링크 차단 없이 선명하게 표시합니다.
 */
export function ServiceLogo({
  serviceId,
  name,
  brandColor = '#2E7D5B',
  size = 'md',
  className = '',
}: ServiceLogoProps) {
  const px = SIZE_PX[size];
  const file = SERVICE_LOGO_FILES[serviceId];
  const hasLightBg = LIGHT_BG_IDS.has(serviceId);

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-xs ring-1 ring-black/10 dark:ring-white/15 ${
        hasLightBg ? 'bg-white' : ''
      } ${className}`}
      style={{
        width: px,
        height: px,
        backgroundColor: file ? undefined : brandColor,
      }}
      aria-hidden="true"
      title={name}
    >
      {file ? (
        <>
          <img
            src={`${BASE_PATH}/logos/${file}`}
            alt=""
            width={px}
            height={px}
            loading="lazy"
            decoding="async"
            className={`h-full w-full ${
              serviceId === 'uplus-udok'
                ? 'object-contain p-1'
                : 'object-cover'
            }`}
          />
          {serviceId === 'youtube-lite' && (
            <span className="absolute right-0 bottom-0 rounded-tl-md bg-[#FF0000] px-1 text-[7px] font-extrabold leading-tight text-white">
              Lite
            </span>
          )}
        </>
      ) : (
        <span className="text-sm font-bold text-white">
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}
