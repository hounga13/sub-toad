import type { Metadata } from 'next';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { BundlePlatformsSection } from '@/components/BundlePlatformsSection';
import { DiscountFeed } from '@/components/DiscountFeed';
import { Header } from '@/components/Header';
import { HeroSummary } from '@/components/HeroSummary';
import { PopularRankingSection } from '@/components/PopularRankingSection';
import { QuickPriceGrid } from '@/components/QuickPriceGrid';
import { ServiceInclusionFinder } from '@/components/ServiceInclusionFinder';
import { SubscriptionExplorer } from '@/components/SubscriptionExplorer';
import { VisitorCounterBanner } from '@/components/VisitorCounterBanner';
import { loadDashboardDataset } from '@/lib/dataLoader';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: '구독 두꺼비 (Gudok Dukkeobi) — 구독 가격·결합·할인 꿀팁 비교',
    description:
      'OTT·AI·음악·클라우드 요금제와 통신사·카드·공동구독 할인 꿀팁을 한눈에 비교하세요.',
    url: 'https://gudoktip.com/',
    siteName: '구독 두꺼비',
    locale: 'ko_KR',
    type: 'website',
  },
};

export default function HomePage() {
  const { catalog, fxRates, changes, batches } = loadDashboardDataset();
  const latestBatch = batches[0];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: '구독 두꺼비',
        alternateName: 'Gudok Dukkeobi',
        url: 'https://gudoktip.com/',
        inLanguage: 'ko-KR',
        description:
          '한국어 사용자를 위한 구독 요금제·통신사 결합·카드·대학생 할인 꿀팁 비교 대시보드',
      },
      {
        '@type': 'Organization',
        name: '구독 두꺼비',
        url: 'https://gudoktip.com/',
      },
    ],
  };

  return (
    <div className="min-h-screen">
      <Header
        lastUpdatedAt={latestBatch?.finishedAt ?? catalog.updatedAt}
        batchStatus={latestBatch?.status ?? 'SUCCESS'}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replaceAll('<', '\\u003c'),
        }}
      />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
        <HeroSummary catalog={catalog} changes={changes} />

        <VisitorCounterBanner variant="banner" />

        <ServiceInclusionFinder
          catalog={catalog}
          usdToKrw={fxRates.rates.KRW}
        />

        <QuickPriceGrid catalog={catalog} usdToKrw={fxRates.rates.KRW} />

        <PopularRankingSection
          catalog={catalog}
          usdToKrw={fxRates.rates.KRW}
        />

        <BundlePlatformsSection catalog={catalog} />

        <DiscountFeed catalog={catalog} />

        <SubscriptionExplorer
          catalog={catalog}
          usdToKrw={fxRates.rates.KRW}
        />
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-5 text-xs text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span>구독 두꺼비 · 공식 요금표 확인 기준</span>
            <Link
              href="/blog/"
              className="hover:text-[var(--brand)] hover:underline"
            >
              블로그
            </Link>
            <a
              href="/rss.xml"
              className="hover:text-[var(--brand)] hover:underline"
            >
              RSS
            </a>
          </div>
          <Link
            href="/admin/"
            rel="nofollow"
            aria-label="관리자 콘솔"
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] opacity-35 transition hover:opacity-100"
          >
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>관리</span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
