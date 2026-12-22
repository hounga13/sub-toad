'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calculator,
  Check,
  Clock,
  ExternalLink,
  History,
  Layers,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import {
  buildDiscountSharePayload,
  buildServiceSharePayload,
  calculateDiscountedMonthlyKrw,
  DISCOUNT_CATEGORY_LABELS,
  discountItemId,
  formatKrw,
  formatNativePrice,
  getAnnualSavings,
  getDaysUntilExpiry,
  getMonthlyEquivalentKrw,
  getPerPersonMonthlyKrw,
  getPlanIncludedServiceIds,
  isOfferApplicableToPlan,
  pickBestDiscountForPlan,
  rankServiceDiscounts,
  SERVICE_CATEGORY_LABELS,
  serviceItemId,
  type ChangeEvent,
  type RelatedBundlesResult,
  type SubscriptionService,
} from '@sub-toad/shared';
import { LikeButton } from './LikeButton';
import { SafeExternalLinkButton } from './SafeExternalLinkModal';
import { ServiceLogo } from './ServiceLogo';
import { ShareButton } from './ShareButton';
import { ToadMascot } from './ToadMascot';

interface ServiceDetailClientProps {
  service: SubscriptionService;
  usdToKrw: number;
  serviceChanges: ChangeEvent[];
  serviceNames?: Record<string, string>;
  serviceSlugs?: Record<string, string>;
  relatedBundles?: RelatedBundlesResult;
}

const BUNDLE_KIND_LABELS: Record<'CARRIER' | 'OFFICIAL' | 'SHARED', string> = {
  CARRIER: '통신사 결합',
  OFFICIAL: '공식·멤버십 묶음',
  SHARED: '타 계정 공동구독',
};

export function ServiceDetailClient({
  service,
  usdToKrw,
  serviceChanges,
  serviceNames = {},
  serviceSlugs = {},
  relatedBundles = { plans: [], offers: [] },
}: ServiceDetailClientProps) {
  const initialPlan = service.plans[0]!;
  const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlan.id);
  const [planFilterId, setPlanFilterId] = useState<string>('ALL');
  const [bundleFilter, setBundleFilter] = useState<'ALL' | 'BUNDLE' | 'SHARED'>(
    'ALL',
  );
  const [selectedDiscountId, setSelectedDiscountId] = useState<string>(
    pickBestDiscountForPlan(initialPlan, service.discounts, usdToKrw)?.id ??
      'NONE',
  );

  const rankedDiscounts = useMemo(
    () => rankServiceDiscounts(service, usdToKrw),
    [service, usdToKrw],
  );

  const primaryBaseKrw = useMemo(() => {
    const basePlan =
      service.plans.find((p) => p.billingCycle === 'MONTHLY') ??
      service.plans[0]!;
    return getMonthlyEquivalentKrw(basePlan, usdToKrw);
  }, [service.plans, usdToKrw]);

  const hasCarrierOrOfficial = useMemo(
    () =>
      relatedBundles.plans.some(
        (p) => p.bundleKind === 'CARRIER' || p.bundleKind === 'OFFICIAL',
      ),
    [relatedBundles.plans],
  );

  const hasShared = useMemo(
    () => relatedBundles.plans.some((p) => p.bundleKind === 'SHARED'),
    [relatedBundles.plans],
  );

  const filteredBundlePlans = useMemo(() => {
    if (bundleFilter === 'ALL') return relatedBundles.plans;
    if (bundleFilter === 'SHARED') {
      return relatedBundles.plans.filter((p) => p.bundleKind === 'SHARED');
    }
    return relatedBundles.plans.filter(
      (p) => p.bundleKind === 'CARRIER' || p.bundleKind === 'OFFICIAL',
    );
  }, [relatedBundles.plans, bundleFilter]);

  const includedChipIds = useMemo(() => {
    const set = new Set<string>();
    for (const plan of service.plans) {
      for (const id of plan.includedServiceIds ?? []) {
        if (id !== service.id) set.add(id);
      }
    }
    return [...set];
  }, [service.plans, service.id]);

  const visiblePlans = useMemo(() => {
    if (planFilterId === 'ALL') return service.plans;
    return service.plans.filter((plan) =>
      getPlanIncludedServiceIds(service.id, plan).includes(planFilterId),
    );
  }, [service.plans, service.id, planFilterId]);

  const selectedPlan = useMemo(
    () =>
      service.plans.find((p) => p.id === selectedPlanId) ?? service.plans[0]!,
    [service.plans, selectedPlanId],
  );

  const applicableDiscounts = useMemo(
    () =>
      service.discounts.filter((d) =>
        isOfferApplicableToPlan(selectedPlan, d),
      ),
    [service.discounts, selectedPlan],
  );

  const handleSelectPlan = (nextPlanId: string) => {
    setSelectedPlanId(nextPlanId);
    const nextPlan =
      service.plans.find((p) => p.id === nextPlanId) ?? service.plans[0]!;
    const stillValid = service.discounts.some(
      (d) => d.id === selectedDiscountId && isOfferApplicableToPlan(nextPlan, d),
    );
    if (!stillValid) {
      const bestMatch = pickBestDiscountForPlan(
        nextPlan,
        service.discounts,
        usdToKrw,
      );
      setSelectedDiscountId(bestMatch?.id ?? 'NONE');
    }
  };

  const selectedDiscount = useMemo(
    () =>
      applicableDiscounts.find((d) => d.id === selectedDiscountId) ?? null,
    [applicableDiscounts, selectedDiscountId],
  );

  const baseMonthlyKrw = getMonthlyEquivalentKrw(selectedPlan, usdToKrw);
  const simulated = selectedDiscount
    ? calculateDiscountedMonthlyKrw(
        baseMonthlyKrw,
        selectedDiscount,
        selectedPlan,
      )
    : {
        baseMonthlyKrw,
        discountedMonthlyKrw: baseMonthlyKrw,
        monthlySavingsKrw: 0,
        annualSavingsKrw: 0,
        effectiveDiscountPercent: 0,
        applied: false,
        isBundleBenefit: false,
      };

  const annualCompare = getAnnualSavings(service.plans, usdToKrw);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>대시보드로 돌아가기</span>
        </Link>
      </div>

      {/* 상단 서비스 헤더 */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <ServiceLogo
            serviceId={service.id}
            name={service.name}
            brandColor={service.brandColor}
            size="lg"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)]">
                {SERVICE_CATEGORY_LABELS[service.category]}
              </span>
              {annualCompare && (
                <span className="rounded-full bg-[var(--positive-soft)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--positive)]">
                  연간 결제 {annualCompare.savingsPercent}%↓
                </span>
              )}
            </div>
            <h1 className="mt-1 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              {service.name}
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {service.tagline}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LikeButton
            itemId={serviceItemId(service.id)}
            label="유용해요"
            size="md"
            showLabel
          />
          <ShareButton
            payload={buildServiceSharePayload(service, usdToKrw)}
            size="md"
            showCount
            label="공유"
          />
          <a
            href={service.pricingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--brand-text)] hover:bg-[var(--brand-hover)]"
          >
            <span>공식 요금표</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 최상단 핵심 할인 · 결합 꿀팁 하이라이트 (최대 할인 순 정렬) */}
      {rankedDiscounts.length > 0 && (
        <section
          aria-labelledby="top-tips-heading"
          className="rounded-2xl border border-[var(--positive)]/35 bg-[var(--positive-soft)]/50 p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-[var(--positive)]" aria-hidden="true" />
              <h2
                id="top-tips-heading"
                className="text-sm font-bold text-[var(--text-primary)]"
              >
                핵심 할인 · 이벤트 꿀팁 ({rankedDiscounts.length}건 · 최대 할인 순)
              </h2>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {rankedDiscounts.map((item, idx) => {
              const { offer } = item;
              const isTopDirect =
                idx === 0 && !item.isBundleBenefit && item.monthlySavingsKrw > 0;
              const daysLeft = getDaysUntilExpiry(offer.expiresAt);

              return (
                <div
                  key={offer.id}
                  className={`flex flex-col justify-between rounded-xl border bg-[var(--bg-surface)] p-3.5 ${
                    isTopDirect
                      ? 'border-[var(--positive)] ring-1 ring-[var(--positive)]/25'
                      : 'border-[var(--border)]'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isTopDirect && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--positive)] px-2 py-0.5 text-[10px] font-bold text-white">
                            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                            최대 할인
                          </span>
                        )}
                        <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand)]">
                          {DISCOUNT_CATEGORY_LABELS[offer.type]}
                        </span>
                        {daysLeft !== null && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--warning)]">
                            <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                            {daysLeft <= 31
                              ? `기간한정 D-${daysLeft}`
                              : `~${offer.expiresAt!.slice(5, 10).replace('-', '.')}`}
                          </span>
                        )}
                      </div>

                      {offer.badgeText && (
                        <span className="rounded-full bg-[var(--positive-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--positive)]">
                          {offer.badgeText}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 text-sm font-bold text-[var(--text-primary)]">
                      {offer.title}
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {offer.summary}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <LikeButton
                        itemId={discountItemId(offer.id)}
                        label={offer.title}
                        size="xs"
                      />
                      <ShareButton
                        payload={buildDiscountSharePayload(service, offer)}
                        size="xs"
                        showCount
                      />
                      {offer.conditions[0] && (
                        <span className="text-[var(--text-muted)]">
                          · {offer.conditions[0]}
                        </span>
                      )}
                    </div>
                    <SafeExternalLinkButton
                      url={offer.url}
                      title={offer.title}
                      serviceName={service.name}
                      status={offer.linkStatus}
                      isAffiliate={offer.isAffiliate}
                      label="안내 보기"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 타 상품 결합 · 타 계정 공동구독 역참조 안내 */}
      {relatedBundles.plans.length > 0 && (
        <section
          aria-labelledby="related-bundles-heading"
          className="rounded-2xl border border-[var(--brand)]/30 bg-[var(--brand-soft)]/30 p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
              <h2
                id="related-bundles-heading"
                className="text-sm font-bold text-[var(--text-primary)]"
              >
                타 상품 결합 · 타 계정 공동구독으로 더 싸게 쓰기 ({relatedBundles.plans.length}종)
              </h2>
            </div>

            {hasCarrierOrOfficial && hasShared && (
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="결합 방식 필터"
              >
                {[
                  { id: 'ALL' as const, label: '전체' },
                  { id: 'BUNDLE' as const, label: '통신사·공식 결합' },
                  { id: 'SHARED' as const, label: '타 계정 공동구독' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBundleFilter(tab.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      bundleFilter === tab.id
                        ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                        : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredBundlePlans.map((item) => {
              const diff = primaryBaseKrw - item.monthlyKrw;
              const pct =
                primaryBaseKrw > 0 && diff > 0
                  ? Math.round((diff / primaryBaseKrw) * 100)
                  : 0;

              let compareBadge: string | null = null;
              if (item.plan.price === 0) {
                compareBadge = '초이스 요금제 포함';
              } else if (item.coIncludedServiceIds.length === 0 && diff > 0) {
                compareBadge = `단독 대비 -${formatKrw(diff)} (${pct}%↓)`;
              } else if (item.coIncludedServiceIds.length > 0 && diff > 0) {
                compareBadge = `단독보다 -${formatKrw(diff)} · +${item.coIncludedServiceIds.length}종 포함`;
              } else if (item.coIncludedServiceIds.length > 0) {
                compareBadge = `+${item.coIncludedServiceIds.length}종 함께 이용`;
              }

              return (
                <div
                  key={`${item.platformId}-${item.plan.id}`}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ServiceLogo
                          serviceId={item.platformId}
                          name={item.platformName}
                          brandColor={item.platformBrandColor}
                          size="sm"
                        />
                        <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                          {item.platformName}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          item.bundleKind === 'SHARED'
                            ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                            : 'bg-[var(--brand-soft)] text-[var(--brand)]'
                        }`}
                      >
                        {BUNDLE_KIND_LABELS[item.bundleKind]}
                      </span>
                    </div>

                    <div className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
                      {item.plan.name}
                    </div>

                    {item.coIncludedServiceIds.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {item.coIncludedServiceIds.slice(0, 4).map((id) => (
                          <span
                            key={id}
                            className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                          >
                            +{serviceNames[id] ?? id}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-base font-bold tabular-nums text-[var(--text-primary)]">
                        {item.plan.price === 0
                          ? '요금제 포함'
                          : `${formatKrw(item.monthlyKrw)}/월`}
                      </span>
                      {compareBadge && (
                        <span className="rounded-full bg-[var(--positive-soft)] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--positive)]">
                          {compareBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px]">
                    <Link
                      href={`/services/${item.platformSlug}/`}
                      className="font-semibold text-[var(--brand)] hover:underline"
                    >
                      결합 상세 보기 →
                    </Link>
                    <SafeExternalLinkButton
                      url={item.plan.sourceUrl}
                      title={`${item.platformName} ${item.plan.name}`}
                      serviceName={item.platformName}
                      status="OK"
                      isAffiliate={false}
                      label="공식 이동"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 본문 2컬럼: 좌측 컴팩트 요금제 목록 + 우측 스티키 체감가 계산기 */}
      <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        {/* 좌측: 요금제 선택 리스트 */}
        <section aria-labelledby="plans-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="plans-heading"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              요금제 비교 ({visiblePlans.length}종)
            </h2>
          </div>

          {includedChipIds.length > 0 && (
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="포함 서비스 필터"
            >
              <button
                type="button"
                onClick={() => setPlanFilterId('ALL')}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  planFilterId === 'ALL'
                    ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                    : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                전체
              </button>
              {includedChipIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPlanFilterId(id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    planFilterId === id
                      ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                      : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--brand)]'
                  }`}
                >
                  {serviceNames[id] ?? id}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-3">
            {visiblePlans.map((plan) => {
              const monthlyKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
              const perPerson = getPerPersonMonthlyKrw(plan, usdToKrw);
              const isSelected = plan.id === selectedPlan.id;

              return (
                <article
                  key={plan.id}
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    isSelected
                      ? 'border-[var(--brand)] bg-[var(--bg-surface)] ring-2 ring-[var(--brand)]/20'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          {plan.billingCycle === 'YEARLY' ? '연간' : '월간'}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            plan.currency === 'USD'
                              ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                              : 'bg-[var(--brand-soft)] text-[var(--brand)]'
                          }`}
                        >
                          {plan.currency === 'USD' ? 'USD' : 'KRW'}
                        </span>
                        {plan.isFamilyOrShared && (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--brand-soft)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--brand)]">
                            <Users className="h-3 w-3" aria-hidden="true" />
                            {plan.maxMembers}인 · 1인 {formatKrw(perPerson)}
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-[var(--text-primary)]">
                        {plan.name}
                      </h3>
                    </div>

                    <div className="text-right">
                      <div className="text-xl font-bold tabular-nums text-[var(--text-primary)]">
                        {formatNativePrice(plan.price, plan.currency)}
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                          /{plan.billingCycle === 'YEARLY' ? '년' : '월'}
                        </span>
                      </div>
                      {plan.currency === 'USD' ? (
                        <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                          약 {formatKrw(monthlyKrw)}/월
                        </div>
                      ) : (
                        plan.billingCycle === 'YEARLY' && (
                          <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                            월 {formatKrw(monthlyKrw)}
                          </div>
                        )
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {(plan.includedServiceIds ?? [])
                      .filter((id) => id !== service.id)
                      .map((id) =>
                        serviceSlugs[id] ? (
                          <Link
                            key={id}
                            href={`/services/${serviceSlugs[id]}/`}
                            onClick={(e) => e.stopPropagation()}
                            className="rounded-md bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand)] hover:underline"
                          >
                            +{serviceNames[id] ?? id}
                          </Link>
                        ) : (
                          <span
                            key={id}
                            className="rounded-md bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand)]"
                          >
                            +{serviceNames[id] ?? id}
                          </span>
                        ),
                      )}
                    {plan.features.map((feat, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                      >
                        <Check
                          className="h-3 w-3 text-[var(--positive)]"
                          aria-hidden="true"
                        />
                        {feat}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 우측: 스티키 체감가 계산기 */}
        <aside
          aria-labelledby="simulator-heading"
          className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4 lg:sticky lg:top-20"
        >
          <div className="flex items-center gap-2">
            <Calculator
              className="h-4 w-4 text-[var(--brand)]"
              aria-hidden="true"
            />
            <h2
              id="simulator-heading"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              할인 체감가 계산기
            </h2>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="sim-plan"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                요금제
              </label>
              <select
                id="sim-plan"
                value={selectedPlan.id}
                onChange={(e) => handleSelectPlan(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                {service.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatKrw(getMonthlyEquivalentKrw(p, usdToKrw))}/월)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sim-discount"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                적용 가능한 할인 · 혜택
              </label>
              <select
                id="sim-discount"
                value={selectedDiscount ? selectedDiscount.id : 'NONE'}
                onChange={(e) => setSelectedDiscountId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <option value="NONE">
                  {applicableDiscounts.length === 0
                    ? '추가 적용 할인 없음 (정가)'
                    : '할인 미적용 (기본 정가)'}
                </option>
                {applicableDiscounts.map((d) => (
                  <option key={d.id} value={d.id}>
                    [{DISCOUNT_CATEGORY_LABELS[d.type]}] {d.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col items-center rounded-2xl bg-[var(--bg-elevated)] p-4 text-center">
            <ToadMascot
              variant={simulated.monthlySavingsKrw > 0 ? 'saved' : 'default'}
              size={84}
            />
            <div className="mt-1 text-[11px] font-semibold text-[var(--text-muted)]">
              예상 월 체감 구독료
            </div>
            <div className="mt-0.5 text-2xl font-bold tabular-nums text-[var(--positive)]">
              {formatKrw(simulated.discountedMonthlyKrw)}
              <span className="text-xs font-medium text-[var(--text-muted)]">
                /월
              </span>
            </div>
            {simulated.monthlySavingsKrw > 0 ? (
              <div className="mt-2 rounded-full bg-[var(--positive-soft)] px-3 py-1 text-[11px] font-semibold tabular-nums text-[var(--positive)]">
                월 {formatKrw(simulated.monthlySavingsKrw)} · 연{' '}
                {formatKrw(simulated.annualSavingsKrw)} 절감 (
                {simulated.effectiveDiscountPercent}%)
              </div>
            ) : simulated.isBundleBenefit ? (
              <div className="mt-2 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--brand)]">
                월 정가 동일 · 부가 혜택 포함
              </div>
            ) : (
              <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                {applicableDiscounts.length === 0
                  ? '추가 차감 없이 정가로 이용'
                  : '할인을 선택하면 절감액이 계산됩니다'}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* 최근 변경 이력 (있을 때만 간결 표시) */}
      {serviceChanges.length > 0 && (
        <section
          aria-labelledby="history-heading"
          className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4"
        >
          <div className="flex items-center gap-2">
            <History
              className="h-4 w-4 text-[var(--brand)]"
              aria-hidden="true"
            />
            <h2
              id="history-heading"
              className="text-sm font-bold text-[var(--text-primary)]"
            >
              최근 변동 이력
            </h2>
          </div>

          <ul className="mt-2.5 space-y-1.5 text-xs">
            {serviceChanges.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-elevated)] px-3 py-2"
              >
                <div>
                  <span className="mr-2 tabular-nums text-[var(--text-muted)]">
                    {ev.detectedAt.slice(0, 10)}
                  </span>
                  <span className="text-[var(--text-primary)]">
                    {ev.summary}
                  </span>
                </div>
                <a
                  href={ev.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--brand)] hover:underline"
                >
                  출처 ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
