'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import {
  DISCOUNT_CATEGORY_LABELS,
  formatKrw,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  getOfferIncludedServiceIds,
  getPlanIncludedServiceIds,
  matchIncludedServices,
  type Catalog,
} from '@sub-toad/shared';
import { SafeExternalLinkButton } from './SafeExternalLinkModal';
import { ServiceLogo } from './ServiceLogo';

interface ServiceInclusionFinderProps {
  catalog: Catalog;
  usdToKrw: number;
}

const POPULAR_CHIP_IDS = [
  'netflix',
  'youtube-premium',
  'youtube-lite',
  'disney-plus',
  'tving',
  'wavve',
  'google-ai',
  'chatgpt-plus',
  'claude-pro',
  'perplexity-pro',
  'spotify',
  'apple-music',
  'millie',
  'google-one',
  'icloud-plus',
] as const;

export function ServiceInclusionFinder({
  catalog,
  usdToKrw,
}: ServiceInclusionFinderProps) {
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [matchMode, setMatchMode] = useState<'OR' | 'AND'>('OR');

  const serviceNameMap = useMemo(
    () => new Map(catalog.services.map((s) => [s.id, s.name])),
    [catalog.services],
  );

  const chipServices = useMemo(() => {
    const byId = new Map(catalog.services.map((s) => [s.id, s]));
    return POPULAR_CHIP_IDS.map((id) => byId.get(id)).filter(
      (s): s is NonNullable<typeof s> => Boolean(s),
    );
  }, [catalog.services]);

  const toggleChip = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const resetAll = () => {
    setQuery('');
    setSelectedIds([]);
    setMatchMode('OR');
  };

  const isActive = query.trim().length > 0 || selectedIds.length > 0;

  const matchedPlans = useMemo(() => {
    if (!isActive) return [];
    const q = query.trim().toLowerCase();

    const list = catalog.services.flatMap((service) =>
      service.plans
        .filter((plan) => {
          const includedIds = getPlanIncludedServiceIds(service.id, plan);
          if (!matchIncludedServices(includedIds, selectedIds, matchMode)) {
            return false;
          }
          if (q) {
            const includedNames = includedIds
              .map((id) => serviceNameMap.get(id) ?? id)
              .join(' ');
            const hay = `${service.name} ${service.englishName} ${plan.name} ${plan.features.join(' ')} ${includedNames}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .map((plan) => ({
          service,
          plan,
          includedIds: getPlanIncludedServiceIds(service.id, plan),
          monthlyKrw: getMonthlyEquivalentKrw(plan, usdToKrw),
        })),
    );

    return list.sort((a, b) => {
      // 결합 플랫폼을 우선 노출하되 같은 조건에서는 월 요금 낮은 순 정렬
      const aBundle = a.service.category === 'BUNDLE' ? 0 : 1;
      const bBundle = b.service.category === 'BUNDLE' ? 0 : 1;
      if (aBundle !== bBundle && selectedIds.length > 0) {
        return aBundle - bBundle;
      }
      return a.monthlyKrw - b.monthlyKrw;
    });
  }, [
    isActive,
    query,
    selectedIds,
    matchMode,
    catalog.services,
    serviceNameMap,
    usdToKrw,
  ]);

  const matchedOffers = useMemo(() => {
    if (!isActive) return [];
    const q = query.trim().toLowerCase();

    return catalog.services.flatMap((service) =>
      service.discounts
        .filter((offer) => {
          const includedIds = getOfferIncludedServiceIds(service.id, offer);
          if (!matchIncludedServices(includedIds, selectedIds, matchMode)) {
            return false;
          }
          if (q) {
            const includedNames = includedIds
              .map((id) => serviceNameMap.get(id) ?? id)
              .join(' ');
            const hay = `${service.name} ${service.englishName} ${offer.title} ${offer.summary} ${includedNames}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .map((offer) => ({ service, offer })),
    );
  }, [isActive, query, selectedIds, matchMode, catalog.services, serviceNameMap]);

  return (
    <section
      aria-labelledby="inclusion-finder-heading"
      className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3.5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          <h2
            id="inclusion-finder-heading"
            className="text-base font-bold text-[var(--text-primary)]"
          >
            내가 찾는 서비스가 포함된 결합·할인 찾기
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length >= 2 && (
            <div
              role="group"
              aria-label="포함 조건"
              className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] p-0.5 text-[11px]"
            >
              <button
                type="button"
                onClick={() => setMatchMode('OR')}
                className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                  matchMode === 'OR'
                    ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                하나라도 포함 (OR)
              </button>
              <button
                type="button"
                onClick={() => setMatchMode('AND')}
                className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                  matchMode === 'AND'
                    ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                모두 포함 (AND)
              </button>
            </div>
          )}

          {isActive && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>초기화</span>
            </button>
          )}
        </div>
      </div>

      {/* 검색창 */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="찾는 서비스나 결합 검색 (예: 유튜브, 제미나이, 챗GPT, 유독, 티빙)"
          aria-label="포함 서비스 및 결합 상품 검색"
          className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] py-2.5 pr-9 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="검색어 지우기"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 클릭 필터 칩 */}
      <div
        className="toad-hscroll flex flex-nowrap gap-1.5 overflow-x-auto pb-1.5 -mx-1 px-1 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible"
        role="group"
        aria-label="원하는 구독 서비스 선택"
      >
        {chipServices.map((s) => {
          const selected = selectedIds.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleChip(s.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                selected
                  ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-text)]'
                  : 'border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ServiceLogo
                serviceId={s.id}
                name={s.name}
                brandColor={s.brandColor}
                size="sm"
                className="!h-4 !w-4 !rounded"
              />
              <span>{s.name}</span>
            </button>
          );
        })}
      </div>

      {/* 검색 또는 칩 선택 시 즉시 결과 표시 */}
      {isActive && (
        <div className="space-y-4 border-t border-[var(--border)] pt-4">
          {matchedPlans.length === 0 && matchedOffers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-canvas)] p-6 text-center text-xs text-[var(--text-muted)]">
              선택한 조건에 모두 해당하는 결합·단독 상품이 없습니다. 조건을{' '}
              <strong>OR(하나라도 포함)</strong>로 바꾸거나 일부 서비스를 해제해
              보세요.
            </div>
          ) : (
            <>
              {matchedPlans.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-[var(--text-secondary)]">
                    포함된 결합 · 단독 요금제 ({matchedPlans.length}건)
                  </div>
                  <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                    {matchedPlans.slice(0, 9).map(({ service, plan, includedIds, monthlyKrw }) => (
                      <Link
                        key={plan.id}
                        href={`/services/${service.slug}/`}
                        className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5 transition hover:border-[var(--brand)]"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <ServiceLogo
                                serviceId={service.id}
                                name={service.name}
                                brandColor={service.brandColor}
                                size="sm"
                              />
                              <span className="truncate text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--brand)]">
                                {service.name}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                service.category === 'BUNDLE'
                                  ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                                  : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {service.category === 'BUNDLE' ? '결합/공유' : '단독'}
                            </span>
                          </div>

                          <div className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
                            {plan.name}
                          </div>

                          {includedIds.length > 1 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {includedIds
                                .filter((id) => id !== service.id)
                                .slice(0, 4)
                                .map((id) => (
                                  <span
                                    key={id}
                                    className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                                  >
                                    +{serviceNameMap.get(id) ?? id}
                                  </span>
                                ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border)] pt-2">
                          <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                            {plan.price === 0
                              ? '요금제 포함'
                              : `${formatNativePrice(plan.price, plan.currency)}/${plan.billingCycle === 'YEARLY' ? '년' : '월'}`}
                            {plan.currency === 'USD' && (
                              <span className="ml-1 text-[11px] font-normal text-[var(--text-muted)]">
                                (약 {formatKrw(monthlyKrw)})
                              </span>
                            )}
                          </span>
                          <ChevronRight
                            className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--brand)]"
                            aria-hidden="true"
                          />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {matchedOffers.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-[var(--text-secondary)]">
                    관련 할인 · 결합 꿀팁 ({matchedOffers.length}건)
                  </div>
                  <div className="grid gap-2.5 md:grid-cols-2">
                    {matchedOffers.slice(0, 6).map(({ service, offer }) => (
                      <div
                        key={offer.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-[var(--text-primary)]">
                              {service.name}
                            </span>
                            <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand)]">
                              {DISCOUNT_CATEGORY_LABELS[offer.type]}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-xs font-semibold text-[var(--text-primary)]">
                            {offer.title}
                          </div>
                          <div className="truncate text-[11px] text-[var(--text-muted)]">
                            {offer.conditions[0]}
                          </div>
                        </div>

                        <SafeExternalLinkButton
                          url={offer.url}
                          title={offer.title}
                          serviceName={service.name}
                          status={offer.linkStatus}
                          isAffiliate={offer.isAffiliate}
                          label="바로가기"
                          className="shrink-0"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
