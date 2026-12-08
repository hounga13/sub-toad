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

/**
 * 구독 서비스별 플랫 벡터 SVG 심볼 마크
 * - 외부 이미지 URL 의존 없이 라이트/다크 모드에서 항상 선명하게 렌더링됩니다.
 */
export function ServiceLogo({
  serviceId,
  name,
  brandColor = '#2E7D5B',
  size = 'md',
  className = '',
}: ServiceLogoProps) {
  const px = SIZE_PX[size];

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-xs ring-1 ring-black/8 dark:ring-white/10 ${className}`}
      style={{ width: px, height: px }}
      aria-hidden="true"
      title={name}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {renderSymbol(serviceId, name, brandColor)}
      </svg>
    </span>
  );
}

function renderSymbol(serviceId: string, name: string, brandColor: string) {
  switch (serviceId) {
    case 'netflix':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#18181B" />
          <path d="M12 31V9h4.6l7.8 14.3V9H28v22h-4.4l-8-14.6V31H12z" fill="#E50914" />
        </>
      );

    case 'youtube-premium':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#FF0000" />
          <rect x="7" y="11" width="26" height="18" rx="5.5" fill="#FFFFFF" />
          <path d="M17.5 15.8L25 20l-7.5 4.2v-8.4z" fill="#FF0000" />
        </>
      );

    case 'tving':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#FF153C" />
          <path
            d="M11 13.5h18v4h-6.8V29h-4.4V17.5H11v-4z"
            fill="#FFFFFF"
          />
          <circle cx="27.5" cy="26.5" r="2.2" fill="#FFE4E8" />
        </>
      );

    case 'spotify':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#1DB954" />
          <path
            d="M10.5 15.8c5.8-1.7 13.8-1.4 19 1.2"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M12.2 21c4.8-1.3 11.4-1 15.6 1"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M14 25.8c3.6-.9 8.6-.7 12 .8"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </>
      );

    case 'apple-music':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#FA243C" />
          <path
            d="M25.5 11.2l-9 2.3a1.2 1.2 0 00-.9 1.2v10.2a3.3 3.3 0 102.3 3.1V17.6l6.7-1.7v7a3.3 3.3 0 102.3 3.1V12.4a1.2 1.2 0 00-1.4-1.2z"
            fill="#FFFFFF"
          />
        </>
      );

    case 'chatgpt-plus':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#10A37F" />
          <circle
            cx="20"
            cy="20"
            r="9.2"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeDasharray="4.5 2.5"
          />
          <path
            d="M20 11.5v17M12.6 15.8l14.8 8.4M27.4 15.8l-14.8 8.4"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="20" cy="20" r="3" fill="#10A37F" stroke="#FFFFFF" strokeWidth="1.8" />
        </>
      );

    case 'claude-pro':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#D97757" />
          <path
            d="M20 9v22M9 20h22M12.2 12.2l15.6 15.6M27.8 12.2L12.2 27.8"
            stroke="#FFF8F3"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="20" cy="20" r="3.4" fill="#FFF8F3" />
        </>
      );

    case 'notion-plus':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#F7F5F0" />
          <rect
            x="9.5"
            y="9.5"
            width="21"
            height="21"
            rx="3.5"
            fill="#FFFFFF"
            stroke="#1F2328"
            strokeWidth="2"
          />
          <path
            d="M15.2 26V14h3l6.4 8.2V14h2.7v12h-2.9L18 17.7V26h-2.8z"
            fill="#1F2328"
          />
        </>
      );

    case 'google-one':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#FFFFFF" />
          <path
            d="M21.5 10.5L13 17.2l2.6 3.1 3.7-2.9v12.1h4.4V10.5h-2.2z"
            fill="#4285F4"
          />
          <path d="M13 17.2l6.3-4.9 2.2 2.9-5.9 5.1L13 17.2z" fill="#EA4335" />
          <path d="M19.3 22v7.5h4.4V22h-4.4z" fill="#34A853" />
          <path d="M19.3 17.4v4.6h4.4v-4.6h-4.4z" fill="#FBBC04" />
        </>
      );

    case 'icloud-plus':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#3B9EFF" />
          <path
            d="M14 27h12.8a4.7 4.7 0 00.7-9.3 6.2 6.2 0 00-11.9-1.2A4.8 4.8 0 0014 27z"
            fill="#FFFFFF"
          />
        </>
      );

    case 'naver-plus':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#03C75A" />
          <path
            d="M10.5 27V13h4.2l5.6 8.2V13h4.2v14h-4.2l-5.6-8.2V27h-4.2z"
            fill="#FFFFFF"
          />
          <path
            d="M27.5 16v6M24.5 19h6"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>
      );

    case 'millie':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#FFE000" />
          <path
            d="M11 25.5V16.2a2.5 2.5 0 014.4-1.6l1.4 1.7a2 2 0 003.2 0l1.4-1.7a2.5 2.5 0 014.4 1.6v9.3"
            stroke="#242424"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 28.2c2.8 1.5 6.2 1.5 9 0"
            stroke="#242424"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </>
      );

    case 'google-ai':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#1A56DB" />
          <path
            d="M20 7.5c1.1 6.7 5.8 11.4 12.5 12.5-6.7 1.1-11.4 5.8-12.5 12.5-1.1-6.7-5.8-11.4-12.5-12.5C14.2 18.9 18.9 14.2 20 7.5z"
            fill="#93C5FD"
          />
          <path
            d="M20 11.2c.8 4.6 4.2 8 8.8 8.8-4.6.8-8 4.2-8.8 8.8-.8-4.6-4.2-8-8.8-8.8 4.6-.8 8-4.2 8.8-8.8z"
            fill="#FFFFFF"
          />
        </>
      );

    case 'youtube-lite':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#FFF1F2" />
          <rect
            x="6.5"
            y="10.5"
            width="27"
            height="19"
            rx="5.5"
            fill="#FFFFFF"
            stroke="#FF3B30"
            strokeWidth="2.4"
          />
          <path d="M16.5 16l7.5 4-7.5 4v-8z" fill="#FF3B30" />
          <circle cx="30" cy="11.5" r="4.5" fill="#FF3B30" />
          <path d="M28.6 9.5v4h2.8" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case 'disney-plus':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#0A1A4A" />
          <path
            d="M8.5 22.5c5.5-7 16.5-8 22.5-2.5"
            stroke="#38BDF8"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M15.5 19.5v9M11.5 24h8"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M27.5 18.5v7M24 22h7"
            stroke="#7DD3FC"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      );

    case 'wavve':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#1351F9" />
          <path
            d="M8.5 16l4 10 4.2-7.5L21 26l4.2-7.5L29.5 26l2-10"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="30.5" cy="12" r="2" fill="#93C5FD" />
        </>
      );

    case 'melon':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#00CD3C" />
          <path
            d="M10.5 26V16.5c0-1.7 1.4-3 3.1-3 1.4 0 2.5.9 2.9 2.2l1.5 5.1 1.5-5.1c.4-1.3 1.5-2.2 2.9-2.2 1.7 0 3.1 1.3 3.1 3V26"
            stroke="#FFFFFF"
            strokeWidth="2.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="30" cy="14" r="2.2" fill="#FFFFFF" />
        </>
      );

    case 'perplexity-pro':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#145863" />
          <path
            d="M20 9v22M11 14l9 6 9-6M11 26l9-6 9 6M14 10v20M26 10v20"
            stroke="#5EEAD4"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'microsoft-365':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#FFFFFF" />
          <rect x="9.5" y="9.5" width="9.5" height="9.5" rx="1.5" fill="#F25022" />
          <rect x="21" y="9.5" width="9.5" height="9.5" rx="1.5" fill="#7FBA00" />
          <rect x="9.5" y="21" width="9.5" height="9.5" rx="1.5" fill="#00A4EF" />
          <rect x="21" y="21" width="9.5" height="9.5" rx="1.5" fill="#FFB900" />
        </>
      );

    case 'coupang-wow':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#0074E9" />
          <path
            d="M9 15.5l3 9.5 3.3-6.5 3.3 6.5 3-9.5"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="27.5" cy="20" r="4.5" stroke="#FBBF24" strokeWidth="2.5" />
        </>
      );

    case 'uplus-udok':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#E6007E" />
          <path
            d="M11 13.5v8.2a6.2 6.2 0 0012.4 0v-8.2"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M27.5 14v8M23.5 18h8"
            stroke="#FFD1EB"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      );

    case 'skt-t-universe':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#3617CE" />
          <circle cx="20" cy="20" r="10.5" stroke="#818CF8" strokeWidth="2.2" />
          <path
            d="M14 15h12M20 15v11.5"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="28.5" cy="12" r="2.2" fill="#F43F5E" />
        </>
      );

    case 'kt-subscribe':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#18181B" />
          <path
            d="M11 12v16M11 20l6.5-6.5M14.5 17.5L18.5 28"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M22.5 14h8M26.5 14v14"
            stroke="#EF4444"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>
      );

    case 'apple-one':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#1D1D1F" />
          <circle cx="17" cy="21" r="6.5" fill="#FFFFFF" />
          <path d="M18.2 11.2c1.4-.9 2.9-.5 3.3.7-1.4.8-2.8.5-3.3-.7z" fill="#A1A1AA" />
          <path d="M26.5 14.5l3-1.5v13" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case 'pickle-plus':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#5B4BFF" />
          <rect x="13" y="10" width="14" height="20" rx="7" fill="#34D399" />
          <circle cx="17.5" cy="16" r="1.4" fill="#065F46" />
          <circle cx="22" cy="20" r="1.4" fill="#065F46" />
          <circle cx="18" cy="24" r="1.4" fill="#065F46" />
        </>
      );

    case 'linkid':
      return (
        <>
          <rect width="40" height="40" rx="10" fill="#7C3AED" />
          <path
            d="M16.5 23.5l-2.2 2.2a4 4 0 01-5.6-5.6l3.5-3.5a4 4 0 015.6 0M23.5 16.5l2.2-2.2a4 4 0 015.6 5.6l-3.5 3.5a4 4 0 01-5.6 0"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M17.5 22.5l5-5"
            stroke="#DDD6FE"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      );

    default:
      return (
        <>
          <rect width="40" height="40" rx="10" fill={brandColor} />
          <text
            x="20"
            y="25"
            textAnchor="middle"
            fontSize="16"
            fontWeight="700"
            fill="#FFFFFF"
          >
            {name.slice(0, 1).toUpperCase()}
          </text>
        </>
      );
  }
}
