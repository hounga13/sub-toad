'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  formatKrw,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  type Catalog,
  type ServiceCategory,
  type SubscriptionService,
} from '@sub-toad/shared';
import { ServiceLogo } from './ServiceLogo';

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

function formatShortTip(service: SubscriptionService): string | null {
  const offer = service.discounts[0];
  if (!offer) return null;
  if (offer.badgeText) return offer.badgeText;

  switch (offer.discountType) {
    case 'PERCENT':
      return offer.discountValue === 100
        ? '학생 무료'
        : `최대 ${Math.round(offer.discountValue)}%↓`;
    case 'FIXED_KRW':
      return `-${formatKrw(offer.discountValue)}`;
    case 'FREE_MONTHS':
      return `${offer.discountValue}개월 무료`;
    case 'BUNDLE':
      return '묶음 혜택';
  }
}

export function QuickPriceGrid({ catalog, usdToKrw }: QuickPriceGridProps) {
  const [filter, setFilter] = useState<QuickFilter>('ALL');
  const [expanded, setExpanded] = useState(false);

  const services = useMemo(
    () => catalog.services.filter((s) => matchQuickFilter(s.category, filter)),
    [catalog.services, filter],
  );

  const isCollapsedAll = filter === 'ALL' && !expanded && services.length > 8;
  const visibleServices = isCollapsedAll ? services.slice(0, 8) : services;

  return (
    <section aria-labelledby="quick-prices-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="quick-prices-heading"
          className="text-lg font-bold text-[var(--text-primary)]"
        >
          구독료 한눈에 보기
        </h2>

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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {visibleServices.map((service) => {
          const plan = pickPrimaryPlan(service);
          const isUsd = plan.currency === 'USD';
          const approxKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
          const tip = formatShortTip(service);

          return (
            <Link
              key={service.id}
              href={`/services/${service.slug}/`}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ServiceLogo
                    serviceId={service.id}
                    name={service.name}
                    brandColor={service.brandColor}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand)]">
                      {service.name}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-muted)]">
                      {plan.name}
                    </div>
                  </div>
                </div>

                {isUsd && (
                  <span className="shrink-0 rounded-md bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--warning)]">
                    USD
                  </span>
                )}
              </div>

              <div className="mt-3.5 flex items-end justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                <div>
                  <div className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                    {formatNativePrice(plan.price, plan.currency)}
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      /{plan.billingCycle === 'YEARLY' ? '년' : '월'}
                    </span>
                  </div>
                  {isUsd && (
                    <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                      약 {formatKrw(approxKrw)}
                    </div>
                  )}
                </div>

                {tip && (
                  <span className="rounded-full bg-[var(--positive-soft)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--positive)]">
                    {tip}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>

      {filter === 'ALL' && services.length > 8 && (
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
