import React from 'react';

export type ToadVariant = 'default' | 'deal' | 'updating' | 'saved';

interface ToadMascotProps {
  variant?: ToadVariant;
  size?: number;
  className?: string;
}

/**
 * 콩쥐팥쥐 민화의 '밑 빠진 독을 막는 두꺼비' 플랫 벡터 일러스트 마스코트
 * - 상태별(default, deal, updating, saved) 표정 및 소품 베리에이션 제공
 */
export function ToadMascot({
  variant = 'default',
  size = 152,
  className = '',
}: ToadMascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={
        variant === 'deal'
          ? '새 할인을 발견해 눈을 반짝이는 구독 두꺼비'
          : variant === 'updating'
            ? '돋보기로 구독 가격을 점검 중인 구독 두꺼비'
            : variant === 'saved'
              ? '구독료를 절약해 활짝 웃는 구독 두꺼비'
              : '밑 빠진 독을 든든하게 막고 있는 구독 두꺼비'
      }
      className={className}
    >
      {/* 바닥 그림자 */}
      <ellipse cx="100" cy="182" rx="68" ry="10" fill="#D5C8B2" opacity="0.55" />

      {/* 밑 빠진 독(금이 간 옹기 항아리) */}
      <path
        d="M52 104 C44 128, 48 164, 66 174 L134 174 C152 164, 156 128, 148 104 Z"
        fill="#C98A5B"
      />
      {/* 항아리 입구 테두리 */}
      <rect x="50" y="94" width="100" height="14" rx="7" fill="#B57445" />
      <ellipse cx="100" cy="96" rx="44" ry="5" fill="#8C532C" />

      {/* 항아리 하이라이트 및 금(균열) */}
      <path
        d="M66 118 C64 134, 66 148, 72 158"
        stroke="#DFA77C"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M128 112 L120 128 L127 138 L118 152"
        stroke="#7D4927"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 두꺼비가 막고 있는 독 하단 구멍 + 나뭇잎 마개 */}
      <ellipse cx="100" cy="160" rx="22" ry="11" fill="#5D341A" />
      <path
        d="M78 158 C88 150, 112 150, 122 158 C114 166, 86 166, 78 158 Z"
        fill="#4EA378"
      />

      {/* 통통한 두꺼비 몸통 (독 아래 구멍을 야무지게 막고 기대어 앉은 형태) */}
      <ellipse cx="100" cy="128" rx="44" ry="38" fill="#5BA87E" />
      {/* 크림 배 */}
      <ellipse cx="100" cy="136" rx="30" ry="25" fill="#F4EAD4" />

      {/* 두꺼비 팔 (나뭇잎/항아리를 꼭 붙잡음) */}
      <ellipse
        cx="60"
        cy="132"
        rx="11"
        ry="7"
        transform="rotate(-18 60 132)"
        fill="#4B956D"
      />
      <ellipse
        cx="140"
        cy="132"
        rx="11"
        ry="7"
        transform="rotate(18 140 132)"
        fill="#4B956D"
      />

      {/* 두꺼비 다리 */}
      <ellipse cx="66" cy="164" rx="14" ry="7" fill="#4B956D" />
      <ellipse cx="134" cy="164" rx="14" ry="7" fill="#4B956D" />

      {/* 머리 위 귀여운 새싹 */}
      <path
        d="M100 90 C100 81, 100 76, 100 72"
        stroke="#2E7D5B"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M100 76 C92 66, 82 68, 84 77 C86 84, 96 82, 100 76 Z"
        fill="#70C797"
      />
      <path
        d="M100 74 C108 64, 118 66, 116 75 C114 82, 104 80, 100 74 Z"
        fill="#4EA378"
      />

      {/* 두꺼비 눈 덩어리 */}
      <circle cx="80" cy="94" r="13" fill="#5BA87E" />
      <circle cx="120" cy="94" r="13" fill="#5BA87E" />
      <circle cx="80" cy="94" r="9" fill="#FFFFFF" />
      <circle cx="120" cy="94" r="9" fill="#FFFFFF" />

      {/* 상태별 눈동자 */}
      {variant === 'saved' ? (
        <>
          <path
            d="M74 95 C77 89, 83 89, 86 95"
            stroke="#1C241F"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M114 95 C117 89, 123 89, 126 95"
            stroke="#1C241F"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx="81" cy="94" r="4.5" fill="#1C241F" />
          <circle cx="119" cy="94" r="4.5" fill="#1C241F" />
          <circle cx="82.5" cy="92" r="1.7" fill="#FFFFFF" />
          <circle cx="117.5" cy="92" r="1.7" fill="#FFFFFF" />
        </>
      )}

      {/* 볼터치 */}
      <ellipse cx="67" cy="109" rx="6" ry="3.5" fill="#F29E8E" opacity="0.8" />
      <ellipse cx="133" cy="109" rx="6" ry="3.5" fill="#F29E8E" opacity="0.8" />

      {/* 상태별 입 표정 */}
      {variant === 'updating' ? (
        <ellipse cx="100" cy="112" rx="4" ry="3" fill="#24533B" />
      ) : variant === 'saved' ? (
        <path
          d="M89 109 Q100 120 111 109"
          stroke="#1C241F"
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <path
          d="M90 110 Q100 117 110 110"
          stroke="#1C241F"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* 상태별 소품 (동전 / 할인 반짝임 / 돋보기 / 땀방울) */}
      {variant === 'deal' && (
        <g>
          <circle cx="158" cy="70" r="13" fill="#F4C150" />
          <circle cx="158" cy="70" r="9.5" stroke="#D99B26" strokeWidth="1.5" />
          <text
            x="158"
            y="74"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#7A4E08"
          >
            ₩
          </text>
          <path
            d="M42 66 L44 72 L50 74 L44 76 L42 82 L40 76 L34 74 L40 72 Z"
            fill="#F4C150"
          />
        </g>
      )}

      {variant === 'updating' && (
        <g>
          {/* 땀방울 */}
          <path
            d="M144 82 C148 88, 148 93, 144 95 C140 93, 140 88, 144 82 Z"
            fill="#7EC8E3"
          />
          {/* 돋보기 */}
          <circle
            cx="154"
            cy="116"
            r="11"
            fill="#E3F2EB"
            stroke="#2E7D5B"
            strokeWidth="3"
          />
          <line
            x1="162"
            y1="124"
            x2="171"
            y2="133"
            stroke="#2E7D5B"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {variant === 'saved' && (
        <g>
          <circle cx="44" cy="78" r="10" fill="#F4C150" />
          <circle cx="158" cy="82" r="10" fill="#F4C150" />
          <path
            d="M100 50 L102 56 L108 58 L102 60 L100 66 L98 60 L92 58 L98 56 Z"
            fill="#F4C150"
          />
        </g>
      )}
    </svg>
  );
}
