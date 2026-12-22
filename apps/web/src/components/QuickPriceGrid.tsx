'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Heart } from 'lucide-react';
import {
  buildServiceSharePayload,
  formatKrw,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  pickBestDiscountForService,
  serviceItemId,
  type Catalog,
  type ServiceCategory,
  type SubscriptionService,
} from '@sub-toad/shared';
import { useEngagement } from './EngagementProvider';
import { LikeButton } from './LikeButton';
import { ServiceLogo } from './ServiceLogo';
import { ShareButton } from './ShareButton';

interface QuickPriceGridProps {
  catalog: Catalog;
  usdToKrw: number;
}

type QuickFilter = 'ALL' | 'OTT' | 'MUSIC' | 'AI' | 'CLOUD' | 'LIFE';

const QUICK_FILTERS: Array<{ id: QuickFilter; label: string }> = [
  { id: 'ALL', label: '전체' },
  { id: 'OTT', label: 'OTT' },
  { id: 'MUSIC', label: '음악' },
  { id: 'AI', label: 'AI' },
  { id: 'CLOUD', label: '클라우드' },
  { id: 'LIFE', label: '멤버십·도서' },
];

function matchQuickFilter(cat: ServiceCategory, filter: QuickFilter): boolean {
  if (cat === 'BUNDLE') return false;
  if (filter === 'ALL') return true;
  if (filter === 'LIFE') return cat === 'MEMBERSHIP' || cat === 'READING';
  return cat === filter;
}

function pickPrimaryPlan(service: SubscriptionService) {
  return (
    service.plans.find((p) => p.billingCycle === 'MONTHLY') ?? service.plans[0]!
  );
}

function formatShortTip(
  service: SubscriptionService,
  usdToKrw: number,
): string | null {
  const best = pickBestDiscountForService(service, usdToKrw);
  if (!best) return null;
  const { offer, effectiveDiscountPercent } = best;
  if (offer.badgeText) return offer.badgeText;

  switch (offer.discountType) {
    case 'PERCENT':
      return offer.discountValue === 100
        ? '학생 무료'
        : `최대 ${Math.round(effectiveDiscountPercent || offer.discountValue)}%↓`;
    case 'FIXED_KRW':
      return `-${formatKrw(offer.discountValue)}`;
    case 'FREE_MONTHS':
      return `${offer.discountValue}개월 무료`;
    case 'BUNDLE':
      return '묶음 혜택';
  }
}

export function QuickPriceGrid({ catalog, usdToKrw }: QuickPriceGridProps) {
  const { getStats } = useEngagement();
  const [filter, setFilter] = useState<QuickFilter>('ALL');
  const [sortBy, setSortBy] = useState<'DEFAULT' | 'POPULAR'>('DEFAULT');
  const [expanded, setExpanded] = useState(false);

  const services = useMemo(() => {
    const filtered = catalog.services.filter((s) =>
      matchQuickFilter(s.category, filter),
    );
    if (sortBy === 'DEFAULT') return filtered;
    return [...filtered].sort((a, b) => {
      const sa = getStats(serviceItemId(a.id));
      const sb = getStats(serviceItemId(b.id));
      if (sb.likes !== sa.likes) return sb.likes - sa.likes;
      if (sb.shares !== sa.shares) return sb.shares - sa.shares;
      return 0;
    });
  }, [catalog.services, filter, sortBy, getStats]);

  const isCollapsedAll = filter === 'ALL' && !expanded && services.length > 10;
  const visibleServices = isCollapsedAll ? services.slice(0, 10) : services;

  return (
    <section aria-labelledby="quick-prices-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="quick-prices-heading"
          className="text-lg font-bold text-[var(--text-primary)]"
        >
          구독료 한눈에 보기
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] p-0.5 text-[11px]"
            role="group"
            aria-label="정렬 기준"
          >
            <button
              type="button"
              onClick={() => setSortBy('DEFAULT')}
              className={`rounded-full px-2.5 py-0.5 font-semibold transition cursor-pointer ${
                sortBy === 'DEFAULT'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              기본순
            </button>
            <button
              type="button"
              onClick={() => setSortBy('POPULAR')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold transition cursor-pointer ${
                sortBy === 'POPULAR'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Heart className="h-3 w-3" aria-hidden="true" />
              <span>인기순</span>
            </button>
          </div>

          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="카테고리 필터"
          >
            {QUICK_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  filter === f.id
                    ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                    : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
        {visibleServices.map((service) => {
          const plan = pickPrimaryPlan(service);
          const isUsd = plan.currency === 'USD';
          const approxKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
          const tip = formatShortTip(service, usdToKrw);
          const itemId = serviceItemId(service.id);
          const sharePayload = buildServiceSharePayload(service, usdToKrw);

          return (
            <article
              key={service.id}
              className="group relative flex min-h-[156px] flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <ServiceLogo
                    serviceId={service.id}
                    name={service.name}
                    brandColor={service.brandColor}
                    size="md"
                  />

                  {isUsd && (
                    <span className="shrink-0 rounded-md bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--warning)]">
                      USD
                    </span>
                  )}
                </div>

                <div className="mt-2.5 min-w-0">
                  <Link
                    href={`/services/${service.slug}/`}
                    className="block truncate text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand)] after:absolute after:inset-0"
                  >
                    {service.name}
                  </Link>
                  <div className="mt-0.5 text-base font-bold leading-tight tabular-nums text-[var(--text-primary)] sm:text-lg">
                    {formatNativePrice(plan.price, plan.currency)}
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      /{plan.billingCycle === 'YEARLY' ? '년' : '월'}
                    </span>
                  </div>
                  {isUsd && (
                    <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                      약 {formatKrw(approxKrw)}
                    </div>
                  )}
                </div>

                <div className="mt-2 flex items-center gap-1">
                  {tip ? (
                    <span className="max-w-full truncate rounded-full bg-[var(--positive-soft)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--positive)]">
                      {tip}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      요금제 {service.plans.length}종
                    </span>
                  )}
                </div>
              </div>

              <div className="relative z-10 mt-2.5 flex items-center gap-1 border-t border-[var(--border)] pt-2">
                <LikeButton itemId={itemId} label={service.name} size="xs" />
                <ShareButton payload={sharePayload} size="xs" />
              </div>
            </article>
          );
        })}
      </div>

      {filter === 'ALL' && services.length > 10 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer"
          >
            {expanded ? (
              <>
                <span>접기</span>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                <span>전체 {services.length}종 펼쳐보기</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
