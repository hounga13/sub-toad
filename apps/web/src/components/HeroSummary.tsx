'use client';

import { Layers, Table2, Tag, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import {
  buildHomeSharePayload,
  type Catalog,
  type ChangeEvent,
} from '@sub-toad/shared';
import { ShareButton } from './ShareButton';
import { ToadMascot } from './ToadMascot';

interface HeroSummaryProps {
  catalog: Catalog;
  changes: ChangeEvent[];
}

export function HeroSummary({ catalog, changes }: HeroSummaryProps) {
  const totalServices = catalog.services.length;
  const bundleCount = catalog.services.filter(
    (s) => s.category === 'BUNDLE',
  ).length;
  const totalDiscounts = catalog.services.reduce(
    (sum, s) => sum + s.discounts.length,
    0,
  );
  const recentChanges = changes
    .filter((ev) => ev.type !== 'LINK_BROKEN' && ev.type !== 'LINK_CHANGED')
    .slice(0, 3);
  const mascotVariant = recentChanges.length > 0 ? 'deal' : 'default';

  const homeSharePayload = buildHomeSharePayload(totalServices, totalDiscounts);

  return (
    <section
      aria-label="오늘의 요약"
      className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-5 py-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <ToadMascot variant={mascotVariant} size={60} className="shrink-0" />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl">
              오늘의 구독료 &amp; 할인 꿀팁
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              구독 {totalServices}종 · 결합 플랫폼 {bundleCount}종 · 할인 꿀팁{' '}
              {totalDiscounts}건
            </p>
          </div>
        </div>

        {/* 빠른 섹션 점프 칩 */}
        <nav
          aria-label="섹션 바로가기"
          className="flex flex-wrap items-center gap-1.5 text-xs"
        >
          <a
            href="#quick-prices-heading"
            className="rounded-full bg-[var(--bg-muted)] px-3 py-1.5 font-semibold text-[var(--text-primary)] transition hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
          >
            구독료
          </a>
          <a
            href="#popular-ranking-heading"
            className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-3 py-1.5 font-semibold text-rose-600 dark:text-rose-400 transition hover:opacity-90"
          >
            <Trophy className="h-3 w-3" aria-hidden="true" />
            <span>인기 랭킹</span>
          </a>
          <a
            href="#bundle-platforms-heading"
            className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 py-1.5 font-semibold text-[var(--brand)] transition hover:opacity-90"
          >
            <Layers className="h-3 w-3" aria-hidden="true" />
            <span>결합 플랫폼</span>
          </a>
          <a
            href="#discount-feed-heading"
            className="inline-flex items-center gap-1 rounded-full bg-[var(--positive-soft)] px-3 py-1.5 font-semibold text-[var(--positive)] transition hover:opacity-90"
          >
            <Tag className="h-3 w-3" aria-hidden="true" />
            <span>할인 꿀팁</span>
          </a>
          <a
            href="#explorer-heading"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--text-secondary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            <Table2 className="h-3 w-3" aria-hidden="true" />
            <span>비교표</span>
          </a>
          <ShareButton
            payload={homeSharePayload}
            size="sm"
            label="공유"
            showCount
          />
        </nav>
      </div>

      {recentChanges.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
          {recentChanges.map((ev) => (
            <a
              key={ev.id}
              href={ev.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-1 text-xs transition hover:border-[var(--brand)]"
            >
              {ev.severity === 'WARNING' || ev.severity === 'CRITICAL' ? (
                <TrendingUp
                  className="h-3.5 w-3.5 text-[var(--warning)]"
                  aria-hidden="true"
                />
              ) : (
                <TrendingDown
                  className="h-3.5 w-3.5 text-[var(--positive)]"
                  aria-hidden="true"
                />
              )}
              <span className="font-bold text-[var(--text-primary)]">
                {ev.serviceName}
              </span>
              <span className="text-[var(--text-secondary)]">
                {ev.currentValue ?? ev.targetName}
              </span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
