'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Flame, Trophy } from 'lucide-react';
import {
  buildDiscountSharePayload,
  buildServiceSharePayload,
  discountItemId,
  DISCOUNT_CATEGORY_LABELS,
  pickBestDiscountForService,
  serviceItemId,
  type Catalog,
} from '@sub-toad/shared';
import { useEngagement } from './EngagementProvider';
import { LikeButton } from './LikeButton';
import { ServiceLogo } from './ServiceLogo';
import { ShareButton } from './ShareButton';

interface PopularRankingSectionProps {
  catalog: Catalog;
  usdToKrw: number;
}

type RankingTab = 'SERVICES' | 'DISCOUNTS';

function medalStyle(rank: number): string {
  if (rank === 1) return 'bg-amber-400/20 text-amber-700 dark:text-amber-300 border-amber-400/50';
  if (rank === 2) return 'bg-slate-400/20 text-slate-700 dark:text-slate-200 border-slate-400/50';
  if (rank === 3) return 'bg-orange-400/20 text-orange-700 dark:text-orange-300 border-orange-400/50';
  return 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border)]';
}

export function PopularRankingSection({
  catalog,
  usdToKrw,
}: PopularRankingSectionProps) {
  const { getStats } = useEngagement();
  const [tab, setTab] = useState<RankingTab>('SERVICES');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const rankedServices = useMemo(() => {
    return catalog.services
      .map((service) => {
        const stats = getStats(serviceItemId(service.id));
        const best = pickBestDiscountForService(service, usdToKrw);
        return {
          service,
          stats,
          bestBadge: best?.offer.badgeText ?? null,
          fallbackScore: best?.effectiveDiscountPercent ?? 0,
        };
      })
      .sort((a, b) => {
        if (b.stats.likes !== a.stats.likes) return b.stats.likes - a.stats.likes;
        if (b.stats.shares !== a.stats.shares) return b.stats.shares - a.stats.shares;
        return b.fallbackScore - a.fallbackScore;
      });
  }, [catalog.services, getStats, usdToKrw]);

  const rankedDiscounts = useMemo(() => {
    return catalog.services
      .flatMap((service) =>
        service.discounts.map((offer) => {
          const stats = getStats(discountItemId(offer.id));
          return {
            service,
            offer,
            stats,
          };
        }),
      )
      .sort((a, b) => {
        if (b.stats.likes !== a.stats.likes) return b.stats.likes - a.stats.likes;
        if (b.stats.shares !== a.stats.shares) return b.stats.shares - a.stats.shares;
        return b.offer.discountValue - a.offer.discountValue;
      });
  }, [catalog.services, getStats]);

  const totalTabLikes = useMemo(() => {
    if (tab === 'SERVICES') {
      return rankedServices.reduce((sum, r) => sum + r.stats.likes, 0);
    }
    return rankedDiscounts.reduce((sum, r) => sum + r.stats.likes, 0);
  }, [tab, rankedServices, rankedDiscounts]);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const tabs: RankingTab[] = ['SERVICES', 'DISCOUNTS'];
    const nextIdx = (idx + 1) % tabs.length;
    setTab(tabs[nextIdx]!);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <section
      aria-labelledby="popular-ranking-heading"
      className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
            <Trophy className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="popular-ranking-heading"
              className="text-base font-bold text-[var(--text-primary)] sm:text-lg"
            >
              사용자가 뽑은 유용한 TOP 5 랭킹
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              {totalTabLikes > 0
                ? '좋아요·공유 반응 기준으로 실시간 정렬됩니다.'
                : '유용한 구독이나 꿀팁에 하트를 눌러 랭킹을 함께 만들어 보세요!'}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="인기 랭킹 탭"
          className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-1"
        >
          <button
            ref={(el) => {
              tabRefs.current[0] = el;
            }}
            type="button"
            role="tab"
            id="ranking-tab-services"
            aria-selected={tab === 'SERVICES'}
            tabIndex={tab === 'SERVICES' ? 0 : -1}
            onClick={() => setTab('SERVICES')}
            onKeyDown={(e) => handleTabKeyDown(e, 0)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'SERVICES'
                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            인기 구독 TOP 5
          </button>
          <button
            ref={(el) => {
              tabRefs.current[1] = el;
            }}
            type="button"
            role="tab"
            id="ranking-tab-discounts"
            aria-selected={tab === 'DISCOUNTS'}
            tabIndex={tab === 'DISCOUNTS' ? 0 : -1}
            onClick={() => setTab('DISCOUNTS')}
            onKeyDown={(e) => handleTabKeyDown(e, 1)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'DISCOUNTS'
                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            할인 꿀팁 TOP 5
          </button>
        </div>
      </div>

      {tab === 'SERVICES' ? (
        <ol
          role="tabpanel"
          aria-labelledby="ranking-tab-services"
          className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-5"
        >
          {rankedServices.slice(0, 5).map(({ service, bestBadge, stats }, idx) => {
            const rank = idx + 1;
            const itemId = serviceItemId(service.id);
            const sharePayload = buildServiceSharePayload(service, usdToKrw);

            return (
              <li
                key={service.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5 transition hover:border-[var(--brand)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-extrabold tabular-nums ${medalStyle(rank)}`}
                    >
                      {rank}
                    </span>
                    {bestBadge && (
                      <span className="truncate rounded-full bg-[var(--positive-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--positive)]">
                        {bestBadge}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center gap-2.5">
                    <ServiceLogo
                      serviceId={service.id}
                      name={service.name}
                      brandColor={service.brandColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <Link
                        href={`/services/${service.slug}/`}
                        className="block truncate text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand)] after:absolute after:inset-0"
                      >
                        {service.name}
                      </Link>
                      <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                        {stats.likes > 0 || stats.shares > 0
                          ? `좋아요 ${stats.likes} · 공유 ${stats.shares}`
                          : service.tagline}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="relative z-10 mt-3 flex items-center justify-between gap-1.5 border-t border-[var(--border)] pt-2.5">
                  <div className="flex items-center gap-1">
                    <LikeButton itemId={itemId} label={service.name} size="xs" />
                    <ShareButton payload={sharePayload} size="xs" showCount />
                  </div>
                  <ChevronRight
                    className="h-3.5 w-3.5 text-[var(--text-muted)] group-hover:text-[var(--brand)]"
                    aria-hidden="true"
                  />
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <ol
          role="tabpanel"
          aria-labelledby="ranking-tab-discounts"
          className="space-y-2"
        >
          {rankedDiscounts.slice(0, 5).map(({ service, offer, stats }, idx) => {
            const rank = idx + 1;
            const itemId = discountItemId(offer.id);
            const sharePayload = buildDiscountSharePayload(service, offer);

            return (
              <li
                key={offer.id}
                className="group relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3.5 py-2.5 transition hover:border-[var(--brand)]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-extrabold tabular-nums ${medalStyle(rank)}`}
                  >
                    {rank}
                  </span>
                  <ServiceLogo
                    serviceId={service.id}
                    name={service.name}
                    brandColor={service.brandColor}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/services/${service.slug}/`}
                        className="truncate text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--brand)] sm:text-sm after:absolute after:inset-0"
                      >
                        {offer.title}
                      </Link>
                      <span className="shrink-0 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand)]">
                        {DISCOUNT_CATEGORY_LABELS[offer.type]}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {service.name}
                      {stats.likes > 0 || stats.shares > 0
                        ? ` · 좋아요 ${stats.likes} · 공유 ${stats.shares}`
                        : ` · ${offer.summary}`}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 flex shrink-0 items-center gap-1.5">
                  <LikeButton itemId={itemId} label={offer.title} size="xs" />
                  <ShareButton payload={sharePayload} size="xs" showCount />
                  {rank === 1 && stats.likes > 0 && (
                    <Flame
                      className="h-4 w-4 text-rose-500"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
