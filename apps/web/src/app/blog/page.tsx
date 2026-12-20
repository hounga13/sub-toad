import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Lock, Rss } from 'lucide-react';
import { BlogListClient } from '@/components/BlogListClient';
import { Header } from '@/components/Header';
import { ToadMascot } from '@/components/ToadMascot';
import { VisitorCounterBanner } from '@/components/VisitorCounterBanner';
import { loadDashboardDataset } from '@/lib/dataLoader';

export const metadata: Metadata = {
  title: '구독 절약 블로그 · 가이드 | 구독 두꺼비',
  description:
    'OTT 통신사 결합, AI 요금제 절약, 대학생 무료·할인 인증 방법과 매일 갱신되는 구독료 점검 노트를 모아보세요.',
  alternates: {
    canonical: '/blog/',
  },
  openGraph: {
    title: '구독 절약 블로그 · 가이드 | 구독 두꺼비',
    description:
      'OTT·AI·음악·클라우드 공식 할인과 결합 꿀팁을 쉽게 정리한 구독 두꺼비 아카이브',
    url: 'https://gudoktip.com/blog/',
    siteName: '구독 두꺼비',
    locale: 'ko_KR',
    type: 'website',
  },
};

export default function BlogIndexPage() {
  const { catalog, batches, blogPosts } = loadDashboardDataset();
  const latestBatch = batches[0];

  const servicesBySlug = Object.fromEntries(
    catalog.services.map((s) => [
      s.slug,
      { id: s.id, slug: s.slug, name: s.name, brandColor: s.brandColor },
    ]),
  );

  return (
    <div className="min-h-screen">
      <Header
        lastUpdatedAt={latestBatch?.finishedAt ?? catalog.updatedAt}
        batchStatus={latestBatch?.status ?? 'SUCCESS'}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <ToadMascot size={64} variant="deal" />
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                <BookOpen className="h-3 w-3" aria-hidden="true" />
                <span>구독 두꺼비 블로그</span>
              </div>
              <h1 className="mt-1.5 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                구독 절약 가이드 &amp; 오늘의 체크
              </h1>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
                공식 요금표와 할인 조건만 근거로 정리한 실속 절약 노트입니다.
              </p>
            </div>
          </div>

          <a
            href="/rss.xml"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            <Rss className="h-3.5 w-3.5" aria-hidden="true" />
            <span>RSS 피드</span>
          </a>
        </section>

        <VisitorCounterBanner variant="banner" />

        <BlogListClient posts={blogPosts} servicesBySlug={servicesBySlug} />
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-5 text-xs text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span>구독 두꺼비 · 공식 요금표 확인 기준</span>
            <Link href="/" className="hover:text-[var(--brand)] hover:underline">
              대시보드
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
