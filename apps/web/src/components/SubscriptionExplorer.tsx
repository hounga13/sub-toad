'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Search,
  Users,
} from 'lucide-react';
import {
  calculateDiscountedMonthlyKrw,
  formatKrw,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  getPerPersonMonthlyKrw,
  SERVICE_CATEGORY_LABELS,
  type Catalog,
  type ServiceCategory,
  type SubscriptionPlan,
  type SubscriptionService,
} from '@sub-toad/shared';
import { ServiceLogo } from './ServiceLogo';

interface SubscriptionExplorerProps {
  catalog: Catalog;
  usdToKrw: number;
}

type SortKey = 'name' | 'monthly' | 'bestDiscounted';
type SortDir = 'ascending' | 'descending';

interface ServiceRow {
  service: SubscriptionService;
  representativePlan: SubscriptionPlan;
  monthlyKrw: number;
  perPersonKrw: number;
  bestDiscountTitle: string;
  bestDiscountedMonthlyKrw: number;
  hasDirectDiscount: boolean;
}

export function SubscriptionExplorer({
  catalog,
  usdToKrw,
}: SubscriptionExplorerProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    ServiceCategory | 'ALL'
  >('ALL');
  const [query, setQuery] = useState('');
  const [cyclePreference, setCyclePreference] = useState<'MONTHLY' | 'YEARLY'>(
    'MONTHLY',
  );
  const [onlyShared, setOnlyShared] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('monthly');
  const [sortDir, setSortDir] = useState<SortDir>('ascending');
  const [sortAnnouncement, setSortAnnouncement] = useState('');
  const [expanded, setExpanded] = useState(false);

  const rows = useMemo<ServiceRow[]>(() => {
    const q = query.trim().toLowerCase();

    return catalog.services
      .filter((service) => {
        if (
          selectedCategory !== 'ALL' &&
          service.category !== selectedCategory
        ) {
          return false;
        }
        if (onlyShared && !service.plans.some((p) => p.isFamilyOrShared)) {
          return false;
        }
        if (q) {
          const hay = `${service.name} ${service.englishName} ${service.plans.map((p) => p.name).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((service) => {
        const preferredPool = onlyShared
          ? service.plans.filter((p) => p.isFamilyOrShared)
          : service.plans;

        const representativePlan =
          preferredPool.find((p) => p.billingCycle === cyclePreference) ??
          preferredPool[0] ??
          service.plans[0]!;

        const monthlyKrw = getMonthlyEquivalentKrw(representativePlan, usdToKrw);
        const perPersonKrw = getPerPersonMonthlyKrw(
          representativePlan,
          usdToKrw,
        );

        let bestDiscountedMonthlyKrw = monthlyKrw;
        let bestDiscountTitle = '기본가';
        let hasDirectDiscount = false;
        let bundleTipTitle: string | null = null;

        for (const offer of service.discounts) {
          const calc = calculateDiscountedMonthlyKrw(
            monthlyKrw,
            offer,
            representativePlan,
          );
          if (!calc.applied) continue;

          if (calc.isBundleBenefit) {
            bundleTipTitle = bundleTipTitle ?? (offer.badgeText ?? offer.title);
            continue;
          }

          if (calc.discountedMonthlyKrw < bestDiscountedMonthlyKrw) {
            bestDiscountedMonthlyKrw = calc.discountedMonthlyKrw;
            bestDiscountTitle = offer.badgeText ?? offer.title;
            hasDirectDiscount = true;
          }
        }

        if (!hasDirectDiscount && bundleTipTitle) {
          bestDiscountTitle = bundleTipTitle;
        }

        return {
          service,
          representativePlan,
          monthlyKrw,
          perPersonKrw,
          bestDiscountTitle,
          bestDiscountedMonthlyKrw,
          hasDirectDiscount,
        };
      });
  }, [catalog.services, selectedCategory, query, cyclePreference, onlyShared, usdToKrw]);

  const sortedRows = useMemo(() => {
    const collator = new Intl.Collator('ko-KR', {
      numeric: true,
      sensitivity: 'base',
    });
    const factor = sortDir === 'ascending' ? 1 : -1;

    return [...rows].sort((a, b) => {
      switch (sortKey) {
        case 'name':
          return factor * collator.compare(a.service.name, b.service.name);
        case 'monthly':
          return factor * (a.monthlyKrw - b.monthlyKrw);
        case 'bestDiscounted':
          return (
            factor *
            (a.bestDiscountedMonthlyKrw - b.bestDiscountedMonthlyKrw)
          );
      }
    });
  }, [rows, sortKey, sortDir]);

  const handleSort = (key: SortKey, label: string) => {
    const nextDir: SortDir =
      sortKey === key && sortDir === 'ascending' ? 'descending' : 'ascending';
    setSortKey(key);
    setSortDir(nextDir);
    setSortAnnouncement(
      `${label} 기준 ${nextDir === 'ascending' ? '오름차순' : '내림차순'} 정렬됨`,
    );
  };

  const hasFilterOrSearch =
    selectedCategory !== 'ALL' || query.trim() !== '' || onlyShared;
  const isCollapsed = !hasFilterOrSearch && !expanded && sortedRows.length > 8;
  const visibleRows = isCollapsed ? sortedRows.slice(0, 8) : sortedRows;

  const categories: Array<{ id: ServiceCategory | 'ALL'; label: string }> = [
    { id: 'ALL', label: '전체' },
    ...(Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[]).map((k) => ({
      id: k,
      label: SERVICE_CATEGORY_LABELS[k],
    })),
  ];

  return (
    <section aria-labelledby="explorer-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="explorer-heading"
          className="text-lg font-bold text-[var(--text-primary)]"
        >
          전체 요금제 비교표
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-52 sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="서비스 · 요금제 검색"
              aria-label="구독 서비스 검색"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] py-1.5 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="결제 주기"
            className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setCyclePreference('MONTHLY')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                cyclePreference === 'MONTHLY'
                  ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              월간
            </button>
            <button
              type="button"
              onClick={() => setCyclePreference('YEARLY')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                cyclePreference === 'YEARLY'
                  ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              연간
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyShared}
              onChange={(e) => setOnlyShared(e.target.checked)}
              className="h-3.5 w-3.5 rounded"
            />
            <Users className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
            <span>공유</span>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="카테고리 필터">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
              selectedCategory === cat.id
                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div role="status" className="sr-only-live">
        {sortAnnouncement}
      </div>

      {sortedRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
          일치하는 서비스가 없습니다.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="subscription-table-caption"
          className="toad-table-region"
        >
          <table className="toad-table">
            <caption id="subscription-table-caption" className="sr-only-live">
              구독 서비스별 요금 및 할인 체감가 비교 표
            </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  aria-sort={sortKey === 'name' ? sortDir : undefined}
                >
                  <button
                    type="button"
                    aria-description="정렬 가능"
                    onClick={() => handleSort('name', '서비스')}
                    className="sort-btn"
                  >
                    <span>서비스</span>
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col">요금제</th>
                <th
                  scope="col"
                  aria-sort={sortKey === 'monthly' ? sortDir : undefined}
                >
                  <button
                    type="button"
                    aria-description="정렬 가능"
                    onClick={() => handleSort('monthly', '월 요금')}
                    className="sort-btn"
                  >
                    <span>월 요금</span>
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === 'bestDiscounted' ? sortDir : undefined}
                >
                  <button
                    type="button"
                    aria-description="정렬 가능"
                    onClick={() => handleSort('bestDiscounted', '할인 체감가')}
                    className="sort-btn"
                  >
                    <span>할인 체감가</span>
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col">상세</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.service.id}>
                  <th scope="row" className="text-left font-normal">
                    <div className="flex items-center gap-2.5">
                      <ServiceLogo
                        serviceId={row.service.id}
                        name={row.service.name}
                        brandColor={row.service.brandColor}
                        size="sm"
                      />
                      <div>
                        <div className="font-bold text-[var(--text-primary)]">
                          {row.service.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {SERVICE_CATEGORY_LABELS[row.service.category]}
                        </div>
                      </div>
                    </div>
                  </th>

                  <td data-label="요금제">
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {row.representativePlan.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          row.representativePlan.currency === 'USD'
                            ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                            : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {row.representativePlan.currency === 'USD' ? 'USD' : 'KRW'}
                      </span>
                      {row.representativePlan.isFamilyOrShared && (
                        <span className="rounded bg-[var(--brand-soft)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--brand)]">
                          {row.representativePlan.maxMembers}인 · 1인{' '}
                          {formatKrw(row.perPersonKrw)}
                        </span>
                      )}
                    </div>
                  </td>

                  <td data-label="월 요금" className="tabular-nums">
                    {row.representativePlan.currency === 'USD' ? (
                      <div>
                        <div className="font-bold text-[var(--text-primary)]">
                          {formatNativePrice(
                            row.representativePlan.billingCycle === 'YEARLY'
                              ? row.representativePlan.price / 12
                              : row.representativePlan.price,
                            'USD',
                          )}
                          /월
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          약 {formatKrw(row.monthlyKrw)}
                        </div>
                      </div>
                    ) : (
                      <span className="font-bold text-[var(--text-primary)]">
                        {formatKrw(row.monthlyKrw)}
                      </span>
                    )}
                  </td>

                  <td data-label="할인 체감가">
                    <div
                      className={`font-bold tabular-nums ${
                        row.hasDirectDiscount
                          ? 'text-[var(--positive)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {formatKrw(row.bestDiscountedMonthlyKrw)}
                    </div>
                    <div className="max-w-[200px] truncate text-[11px] text-[var(--text-muted)]">
                      {row.bestDiscountTitle}
                    </div>
                  </td>

                  <td data-label="상세">
                    <Link
                      href={`/services/${row.service.slug}/`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-muted)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--brand)] hover:text-[var(--brand-text)]"
                    >
                      <span>비교</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!hasFilterOrSearch && sortedRows.length > 8 && (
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
                <span>전체 {sortedRows.length}종 비교표 펼치기</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
