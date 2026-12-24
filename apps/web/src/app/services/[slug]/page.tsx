import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Lock } from 'lucide-react';
import {
  findRelatedBundlesForService,
  formatKrw,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  pickBestDiscountForService,
  SERVICE_CATEGORY_LABELS,
  type SubscriptionService,
} from '@sub-toad/shared';
import { Header } from '@/components/Header';
import { ServiceDetailClient } from '@/components/ServiceDetailClient';
import { loadDashboardDataset } from '@/lib/dataLoader';

function buildServiceSeoSummary(
  service: SubscriptionService,
  usdToKrw: number,
): { title: string; description: string; minPriceKrw: number } {
  const monthlyPlan =
    service.plans.find((p) => p.billingCycle === 'MONTHLY') ?? service.plans[0]!;
  const sortedByKrw = [...service.plans]
    .filter((p) => p.price > 0)
    .sort(
      (a, b) =>
        getMonthlyEquivalentKrw(a, usdToKrw) -
        getMonthlyEquivalentKrw(b, usdToKrw),
    );
  const lowestPlan = sortedByKrw[0] ?? monthlyPlan;
  const minPriceKrw = getMonthlyEquivalentKrw(lowestPlan, usdToKrw);

  const priceLabel =
    lowestPlan.currency === 'USD'
      ? `월 ${formatNativePrice(lowestPlan.price, 'USD')}·약 ${formatKrw(minPriceKrw)}`
      : `월 ${formatKrw(minPriceKrw)}부터`;

  const best = pickBestDiscountForService(service, usdToKrw);
  const bestTipText = best?.offer.badgeText ?? best?.offer.title ?? '공식 할인·결합 혜택';

  const title = `${service.name} 요금제·할인 꿀팁 비교 (${priceLabel}) | 구독 두꺼비`;
  const description = `${service.name}(${service.englishName}) 최신 요금제 ${service.plans.length}종(${priceLabel})과 ${bestTipText} 등 공식 할인·통신사 결합·공유 조건을 한눈에 비교하세요.`;

  return { title, description, minPriceKrw };
}

export function generateStaticParams() {
  const { catalog } = loadDashboardDataset();
  return catalog.services.map((service) => ({
    slug: service.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { catalog, fxRates } = loadDashboardDataset();
  const service = catalog.services.find((s) => s.slug === slug);

  if (!service) {
    return { title: '서비스를 찾을 수 없습니다 | 구독 두꺼비' };
  }

  const { title, description } = buildServiceSeoSummary(
    service,
    fxRates.rates.KRW,
  );
  const canonicalPath = `/services/${service.slug}/`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title,
      description,
      url: `https://gudoktip.com${canonicalPath}`,
      siteName: '구독 두꺼비',
      locale: 'ko_KR',
      type: 'website',
    },
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { catalog, fxRates, changes, batches } = loadDashboardDataset();

  const service = catalog.services.find((s) => s.slug === slug);
  if (!service) {
    notFound();
  }

  const usdToKrw = fxRates.rates.KRW;
  const { description } = buildServiceSeoSummary(service, usdToKrw);
  const serviceChanges = changes.filter((c) => c.serviceId === service.id);
  const latestBatch = batches[0];
  const serviceNames = Object.fromEntries(
    catalog.services.map((s) => [s.id, s.name]),
  );
  const serviceSlugs = Object.fromEntries(
    catalog.services.map((s) => [s.id, s.slug]),
  );
  const relatedBundles = findRelatedBundlesForService(
    catalog,
    service.id,
    usdToKrw,
  );

  const monthlyPricesKrw = service.plans
    .map((p) => getMonthlyEquivalentKrw(p, usdToKrw))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const lowPrice =
    monthlyPricesKrw.length > 0 ? Math.min(...monthlyPricesKrw) : 0;
  const highPrice =
    monthlyPricesKrw.length > 0 ? Math.max(...monthlyPricesKrw) : lowPrice;
  const best = pickBestDiscountForService(service, usdToKrw);

  const faqEntries = [
    {
      '@type': 'Question',
      name: `${service.name} 월 요금제는 얼마인가요?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `${service.name}에는 현재 ${service.plans.length}개 요금제가 있으며, 월 환산 기준 ${formatKrw(lowPrice)}~${formatKrw(highPrice)} 수준입니다.`,
      },
    },
    ...(best
      ? [
          {
            '@type': 'Question',
            name: `${service.name} 가장 크게 할인받는 방법은 무엇인가요?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${best.offer.title}: ${best.offer.summary}`,
            },
          },
        ]
      : []),
  ];

  const pageUrl = `https://gudoktip.com/services/${service.slug}/`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: '구독 두꺼비',
            item: 'https://gudoktip.com/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: SERVICE_CATEGORY_LABELS[service.category],
            item: 'https://gudoktip.com/',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: service.name,
            item: pageUrl,
          },
        ],
      },
      {
        '@type': 'SoftwareApplication',
        name: service.name,
        alternateName: service.englishName,
        applicationCategory: SERVICE_CATEGORY_LABELS[service.category],
        description,
        url: pageUrl,
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'KRW',
          lowPrice,
          highPrice,
          offerCount: service.plans.length,
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqEntries,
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

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <ServiceDetailClient
          service={service}
          usdToKrw={usdToKrw}
          serviceChanges={serviceChanges}
          serviceNames={serviceNames}
          serviceSlugs={serviceSlugs}
          relatedBundles={relatedBundles}
        />
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-5 text-xs text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span>구독 두꺼비 · 공식 요금표 확인 기준</span>
            <Link href="/" className="hover:text-[var(--brand)] hover:underline">
              대시보드
            </Link>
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
