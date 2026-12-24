import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ChevronRight, Lock } from 'lucide-react';
import {
  BLOG_CATEGORY_LABELS,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  formatKrw,
} from '@sub-toad/shared';
import { BlogEngagementBar } from '@/components/BlogEngagementBar';
import { Header } from '@/components/Header';
import { ServiceLogo } from '@/components/ServiceLogo';
import { VisitorCounterBanner } from '@/components/VisitorCounterBanner';
import { loadDashboardDataset } from '@/lib/dataLoader';

export function generateStaticParams() {
  const { blogPosts } = loadDashboardDataset();
  return blogPosts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { blogPosts } = loadDashboardDataset();
  const post = blogPosts.find((p) => p.slug === slug);

  if (!post) {
    return { title: '글을 찾을 수 없습니다 | 구독 두꺼비' };
  }

  return {
    title: `${post.title} | 구독 두꺼비`,
    description: post.summary,
    alternates: {
      canonical: `/blog/${post.slug}/`,
    },
    openGraph: {
      title: post.title,
      description: post.summary,
      url: `https://gudoktip.com/blog/${post.slug}/`,
      siteName: '구독 두꺼비',
      locale: 'ko_KR',
      type: 'article',
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
    },
  };
}

function formatKoreanDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10).replaceAll('-', '.');
  const parts = new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Seoul',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '';
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  return `${y}.${m}.${d}`;
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { catalog, fxRates, batches, blogPosts } = loadDashboardDataset();
  const post = blogPosts.find((p) => p.slug === slug);

  if (!post) {
    notFound();
  }

  const latestBatch = batches[0];
  const usdToKrw = fxRates.rates.KRW;

  const relatedServices = post.relatedServiceSlugs
    .map((s) => catalog.services.find((svc) => svc.slug === s))
    .filter((svc): svc is NonNullable<typeof svc> => Boolean(svc));

  const otherPosts = blogPosts
    .filter((p) => p.slug !== post.slug)
    .slice(0, 3);

  const pageUrl = `https://gudoktip.com/blog/${post.slug}/`;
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
            name: '블로그',
            item: 'https://gudoktip.com/blog/',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: post.title,
            item: pageUrl,
          },
        ],
      },
      {
        '@type': 'Article',
        headline: post.title,
        description: post.summary,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        author: {
          '@type': 'Organization',
          name: '구독 두꺼비',
          url: 'https://gudoktip.com/',
        },
        publisher: {
          '@type': 'Organization',
          name: '구독 두꺼비',
          url: 'https://gudoktip.com/',
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': pageUrl,
        },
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

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <Link
            href="/blog/"
            className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>블로그 목록으로</span>
          </Link>
          <span>/</span>
          <span>{BLOG_CATEGORY_LABELS[post.category]}</span>
        </div>

        <VisitorCounterBanner variant="compact" />

        <article className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 sm:p-8">
          <header className="space-y-3 border-b border-[var(--border)] pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)]">
                {BLOG_CATEGORY_LABELS[post.category]}
              </span>
              <time
                dateTime={post.publishedAt}
                className="text-xs tabular-nums text-[var(--text-muted)]"
              >
                작성 {formatKoreanDate(post.publishedAt)}
              </time>
              {post.updatedAt.slice(0, 10) !== post.publishedAt.slice(0, 10) && (
                <span className="text-xs tabular-nums text-[var(--text-muted)]">
                  · 업데이트 {formatKoreanDate(post.updatedAt)}
                </span>
              )}
            </div>

            <h1 className="text-xl font-bold leading-snug text-[var(--text-primary)] sm:text-3xl">
              {post.title}
            </h1>

            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {post.summary}
            </p>

            {post.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-xs text-[var(--text-secondary)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <BlogEngagementBar post={post} variant="top" />
          </header>

          <div
            className="toad-prose mt-6 text-sm leading-relaxed sm:text-[15px]"
            dangerouslySetInnerHTML={{ __html: post.bodyHtml }}
          />
        </article>

        <BlogEngagementBar post={post} variant="bottom" />

        {/* 관련 구독 서비스 바로가기 */}
        {relatedServices.length > 0 && (
          <section
            aria-labelledby="related-services-heading"
            className="space-y-3"
          >
            <h2
              id="related-services-heading"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              이 글에 언급된 구독 서비스
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {relatedServices.map((svc) => {
                const plan =
                  svc.plans.find((p) => p.billingCycle === 'MONTHLY') ??
                  svc.plans[0]!;
                const monthlyKrw = getMonthlyEquivalentKrw(plan, usdToKrw);

                return (
                  <Link
                    key={svc.id}
                    href={`/services/${svc.slug}/`}
                    className="group flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-3 transition hover:border-[var(--brand)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ServiceLogo
                        serviceId={svc.id}
                        name={svc.name}
                        brandColor={svc.brandColor}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--brand)]">
                          {svc.name}
                        </div>
                        <div className="truncate text-[11px] tabular-nums text-[var(--text-muted)]">
                          {plan.price === 0
                            ? '요금제 포함'
                            : plan.currency === 'USD'
                              ? `약 ${formatKrw(monthlyKrw)}/월`
                              : `${formatNativePrice(plan.price, plan.currency)}/월`}
                        </div>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--brand)]"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* 최근 다른 글 */}
        {otherPosts.length > 0 && (
          <section aria-labelledby="other-posts-heading" className="space-y-3">
            <h2
              id="other-posts-heading"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              함께 읽어보면 좋은 글
            </h2>
            <div className="grid gap-3 md:grid-cols-3">
              {otherPosts.map((other) => (
                <Link
                  key={other.slug}
                  href={`/blog/${other.slug}/`}
                  className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 transition hover:border-[var(--brand)]"
                >
                  <div>
                    <span className="text-[11px] font-semibold text-[var(--brand)]">
                      {BLOG_CATEGORY_LABELS[other.category]}
                    </span>
                    <div className="mt-1 line-clamp-2 text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand)]">
                      {other.title}
                    </div>
                  </div>
                  <div className="mt-3 text-[11px] tabular-nums text-[var(--text-muted)]">
                    {formatKoreanDate(other.publishedAt)}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 메인 대시보드 CTA */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--brand)]/35 bg-[var(--brand-soft)]/50 p-5">
          <div>
            <div className="text-sm font-bold text-[var(--text-primary)]">
              내 구독료, 지금 얼마나 아낄 수 있을까요?
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              26개 주요 구독 서비스와 유독·T우주·공동구독 결합 할인을 한눈에 비교해 보세요.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-text)] transition hover:bg-[var(--brand-hover)]"
          >
            <span>구독료 한눈에 비교하기</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-5 text-xs text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span>구독 두꺼비 · 공식 요금표 확인 기준</span>
            <Link href="/blog/" className="hover:text-[var(--brand)] hover:underline">
              블로그
            </Link>
            <a href="/rss.xml" className="hover:text-[var(--brand)] hover:underline">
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
