import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '구독 두꺼비 (Gudok Dukkeobi) — 구독 가격·할인 비교 & 자동 홍보 스튜디오',
  description:
    '밑 빠진 독을 막는 구독 두꺼비와 함께 매일 07:00 KST 최신 구독 요금제, 통신사·카드·연간 할인, 공식 링크를 한눈에 확인하세요.',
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
        {children}
      </body>
    </html>
  );
}
