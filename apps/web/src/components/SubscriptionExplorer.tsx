'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  ChevronRight,
  LayoutGrid,
  Search,
  Table2,
  Users,
} from 'lucide-react';
import {
  calculateDiscountedMonthlyKrw,
  formatKrw,
  formatNativePrice,
  getAnnualSavings,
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

type SortKey = 'name' | 'monthly' | 'annualSavings' | 'bestDiscounted';
type SortDir = 'ascending' | 'descending';

interface ServiceRow {
  service: SubscriptionService;
  representativePlan: SubscriptionPlan;
  monthlyKrw: number;
  perPersonKrw: number;
  annualSavingsKrw: number;
  annualSavingsPercent: number;
  bestDiscountTitle: string;
  bestDiscountedMonthlyKrw: number;
  hasSharedPlan: boolean;
}

function formatVerifiedDate(iso: string): string {
  return iso.slice(0, 10);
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
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [sortKey, setSortKey] = useState<SortKey>('monthly');
  const [sortDir, setSortDir] = useState<SortDir>('ascending');
  const [sortAnnouncement, setSortAnnouncement] = useState('');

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
          const hay = `${service.name} ${service.englishName} ${service.tagline} ${service.plans.map((p) => p.name).join(' ')}`.toLowerCase();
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
        const annual = getAnnualSavings(service.plans, usdToKrw);

        let bestDiscountedMonthlyKrw = monthlyKrw;
        let bestDiscountTitle = '공식 기본가';
        for (const offer of service.discounts) {
          const calc = calculateDiscountedMonthlyKrw(monthlyKrw, offer);
          if (calc.discountedMonthlyKrw < bestDiscountedMonthlyKrw) {
            bestDiscountedMonthlyKrw = calc.discountedMonthlyKrw;
            bestDiscountTitle = offer.title;
          }
        }

        return {
          service,
          representativePlan,
          monthlyKrw,
          perPersonKrw,
          annualSavingsKrw: annual?.savingsKrw ?? 0,
          annualSavingsPercent: annual?.savingsPercent ?? 0,
          bestDiscountTitle,
          bestDiscountedMonthlyKrw,
          hasSharedPlan: service.plans.some((p) => p.isFamilyOrShared),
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
        case 'annualSavings':
          return factor * (a.annualSavingsKrw - b.annualSavingsKrw);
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
      `${label} 기준 ${nextDir === 'ascending' ? '오름차순' : '내림차순'} 정렬됨, ${sortedRows.length}개 서비스`,
    );
  };

  const categories: Array<{ id: ServiceCategory | 'ALL'; label: string }> = [
    { id: 'ALL', label: '전체' },
    ...(Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[]).map((k) => ({
      id: k,
      label: SERVICE_CATEGORY_LABELS[k],
    })),
  ];

  return (
    <section aria-labelledby="explorer-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="explorer-heading"
            className="text-xl font-bold text-[var(--text-primary)]"
          >
            구독 서비스 요금 비교
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            월간 환산 가격 정렬, 연간 결제 절감액, 공유 1인당 체감가까지 한 번에
            비교하세요.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 결제 주기 기준 전환 */}
          <div
            role="group"
            aria-label="기준 요금제 주기"
            className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              onClick={() => setCyclePreference('MONTHLY')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                cyclePreference === 'MONTHLY'
                  ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              월간 기준
            </button>
            <button
              type="button"
              onClick={() => setCyclePreference('YEARLY')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                cyclePreference === 'YEARLY'
                  ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              연간 환산 우선
            </button>
          </div>

          {/* 뷰 전환 */}
          <div
            role="group"
            aria-label="보기 방식"
            className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="테이블 보기"
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[var(--bg-muted)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>표</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="카드 보기"
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-[var(--bg-muted)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>카드</span>
            </button>
          </div>
        </div>
      </div>

      {/* 검색 및 필터 바 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="서비스명, 요금제 검색 (예: 넷플릭스, ChatGPT, 4K)"
              aria-label="구독 서비스 검색"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>

          <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyShared}
              onChange={(e) => setOnlyShared(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            <Users className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
            <span>공유·패밀리 요금제만</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="카테고리 필터">
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 스크린리더용 정렬 상태 알림 */}
      <div role="status" className="sr-only-live">
        {sortAnnouncement}
      </div>

      {sortedRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            조건에 맞는 구독 서비스가 없습니다.
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            검색어 또는 카테고리 필터를 초기화해 보세요.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="subscription-table-caption"
          className="toad-table-region"
        >
          <table className="toad-table">
            <caption id="subscription-table-caption" className="sr-only-live">
              구독 서비스별 월간 환산 요금 및 할인 비교 표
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
                <th scope="col">기준 요금제</th>
                <th
                  scope="col"
                  aria-sort={sortKey === 'monthly' ? sortDir : undefined}
                >
                  <button
                    type="button"
                    aria-description="정렬 가능"
                    onClick={() => handleSort('monthly', '월 환산 요금')}
                    className="sort-btn"
                  >
                    <span>월 환산 요금</span>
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
                    onClick={() =>
                      handleSort('bestDiscounted', '최대 할인 체감가')
                    }
                    className="sort-btn"
                  >
                    <span>최대 할인 체감가</span>
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === 'annualSavings' ? sortDir : undefined}
                >
                  <button
                    type="button"
                    aria-description="정렬 가능"
                    onClick={() => handleSort('annualSavings', '연간 절감액')}
                    className="sort-btn"
                  >
                    <span>연간 결제 절감</span>
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col">확인일 / 상세</th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row) => (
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
                        <div className="text-xs text-[var(--text-muted)]">
                          {SERVICE_CATEGORY_LABELS[row.service.category]}
                        </div>
                      </div>
                    </div>
                  </th>

                  <td data-label="기준 요금제">
                    <div className="font-medium text-[var(--text-primary)]">
                      {row.representativePlan.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          row.representativePlan.currency === 'USD'
                            ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                            : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {row.representativePlan.currency === 'USD'
                          ? '달러 결제'
                          : '원화 결제'}
                      </span>
                      <span className="tabular-nums">
                        {formatNativePrice(
                          row.representativePlan.price,
                          row.representativePlan.currency,
                        )}
                        /{row.representativePlan.billingCycle === 'YEARLY' ? '년' : '월'}
                      </span>
                      {row.representativePlan.isFamilyOrShared && (
                        <span className="rounded-md bg-[var(--brand-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--brand)] tabular-nums">
                          최대 {row.representativePlan.maxMembers}인 · 1인{' '}
                          {formatKrw(row.perPersonKrw)}
                        </span>
                      )}
                    </div>
                  </td>

                  <td data-label="월 환산 요금" className="tabular-nums">
                    {row.representativePlan.currency === 'USD' ? (
                      <div>
                        <div className="text-base font-bold text-[var(--text-primary)]">
                          {formatNativePrice(
                            row.representativePlan.billingCycle === 'YEARLY'
                              ? row.representativePlan.price / 12
                              : row.representativePlan.price,
                            'USD',
                          )}
                          /월
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          참고 약 {formatKrw(row.monthlyKrw)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-base font-bold text-[var(--text-primary)]">
                        {formatKrw(row.monthlyKrw)}
                      </span>
                    )}
                  </td>

                  <td data-label="최대 할인 체감가">
                    <div className="font-bold tabular-nums text-[var(--positive)]">
                      {formatKrw(row.bestDiscountedMonthlyKrw)}
                    </div>
                    <div className="max-w-[200px] truncate text-xs text-[var(--text-muted)]">
                      {row.bestDiscountTitle}
                    </div>
                  </td>

                  <td data-label="연간 결제 절감" className="tabular-nums">
                    {row.annualSavingsKrw > 0 ? (
                      <span className="inline-flex items-center rounded-full bg-[var(--positive-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--positive)]">
                        연 {formatKrw(row.annualSavingsKrw)} ({row.annualSavingsPercent}%)
                      </span>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">
                        월간 전용
                      </span>
                    )}
                  </td>

                  <td data-label="확인일 / 상세">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs tabular-nums text-[var(--text-muted)]">
                        {formatVerifiedDate(row.representativePlan.lastVerifiedAt)}
                      </span>
                      <Link
                        href={`/services/${row.service.slug}/`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-muted)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--brand)] hover:text-[var(--brand-text)]"
                      >
                        <span>비교</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sortedRows.map((row) => (
            <article
              key={row.service.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-xs transition hover:border-[var(--border-strong)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ServiceLogo
                      serviceId={row.service.id}
                      name={row.service.name}
                      brandColor={row.service.brandColor}
                      size="sm"
                    />
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {SERVICE_CATEGORY_LABELS[row.service.category]}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      row.representativePlan.currency === 'USD'
                        ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                        : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {row.representativePlan.currency === 'USD'
                      ? '달러 결제'
                      : '원화 결제'}
                  </span>
                </div>

                <h3 className="mt-2 text-lg font-bold text-[var(--text-primary)]">
                  {row.service.name}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {row.service.tagline}
                </p>

                <div className="mt-4 rounded-xl bg-[var(--bg-elevated)] p-3.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[var(--text-muted)]">
                      {row.representativePlan.name}
                    </span>
                    <span className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                      {formatKrw(row.monthlyKrw)}/월
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between border-t border-[var(--border)] pt-2">
                    <span className="text-xs font-medium text-[var(--positive)]">
                      할인 적용 시
                    </span>
                    <span className="text-base font-bold tabular-nums text-[var(--positive)]">
                      {formatKrw(row.bestDiscountedMonthlyKrw)}/월
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                {row.annualSavingsKrw > 0 ? (
                  <span className="text-xs font-semibold tabular-nums text-[var(--brand)]">
                    연간 결제 시 {formatKrw(row.annualSavingsKrw)} 절감
                  </span>
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">
                    할인 {row.service.discounts.length}건 보유
                  </span>
                )}
                <Link
                  href={`/services/${row.service.slug}/`}
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand)] hover:text-[var(--brand-text)]"
                >
                  <span>상세 비교</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
