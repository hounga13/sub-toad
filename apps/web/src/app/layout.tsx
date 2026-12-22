import type { Metadata } from 'next';
import { EngagementProvider } from '@/components/EngagementProvider';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://gudoktip.com'),
  title: '구독 두꺼비 (Gudok Dukkeobi) — 구독 가격·결합·할인 꿀팁 비교',
  description:
    '밑 빠진 독을 막는 구독 두꺼비와 함께 매일 07:00 KST 최신 구독 요금제, 통신사·카드·연간 할인, 공식 링크를 한눈에 확인하세요.',
  alternates: {
    canonical: '/',
    types: {
      'application/rss+xml': 'https://gudoktip.com/rss.xml',
    },
  },
  openGraph: {
    title: '구독 두꺼비 (Gudok Dukkeobi) — 구독 가격·결합·할인 꿀팁 비교',
    description:
      'OTT·AI·음악·클라우드 요금제와 통신사·카드·공동구독 할인 꿀팁을 한눈에 비교하세요.',
    url: 'https://gudoktip.com',
    siteName: '구독 두꺼비',
    locale: 'ko_KR',
    type: 'website',
  },
  verification: {
    other: {
      'naver-site-verification': '85f1fe75c4871bcec49c273814d9f02a15ebc111',
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){document.querySelector('meta[name="color-scheme"]').content=s;}}catch(e){}`,
          }}
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-[var(--brand-soft)] selection:text-[var(--brand)]">
        <EngagementProvider>{children}</EngagementProvider>
      </body>
    </html>
  );
}
