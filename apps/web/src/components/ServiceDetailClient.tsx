'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calculator,
  Check,
  ExternalLink,
  History,
  Users,
} from 'lucide-react';
import {
  calculateDiscountedMonthlyKrw,
  DISCOUNT_CATEGORY_LABELS,
  formatKrw,
  formatNativePrice,
  getAnnualSavings,
  getMonthlyEquivalentKrw,
  getPerPersonMonthlyKrw,
  isOfferApplicableToPlan,
  SERVICE_CATEGORY_LABELS,
  type ChangeEvent,
  type SubscriptionService,
} from '@sub-toad/shared';
import { SafeExternalLinkButton } from './SafeExternalLinkModal';
import { ServiceLogo } from './ServiceLogo';
import { ToadMascot } from './ToadMascot';

interface ServiceDetailClientProps {
  service: SubscriptionService;
  usdToKrw: number;
  serviceChanges: ChangeEvent[];
}

export function ServiceDetailClient({
  service,
  usdToKrw,
  serviceChanges,
}: ServiceDetailClientProps) {
  const initialPlan = service.plans[0]!;
  const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlan.id);
  const [selectedDiscountId, setSelectedDiscountId] = useState<string>(
    service.discounts.find((d) => isOfferApplicableToPlan(initialPlan, d))?.id ??
      'NONE',
  );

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
      const firstMatch = service.discounts.find((d) =>
        isOfferApplicableToPlan(nextPlan, d),
      );
      setSelectedDiscountId(firstMatch?.id ?? 'NONE');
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
    <div className="space-y-8">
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
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-start gap-4">
          <ServiceLogo
            serviceId={service.id}
            name={service.name}
            brandColor={service.brandColor}
            size="lg"
            className="mt-1"
          />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)]">
                {SERVICE_CATEGORY_LABELS[service.category]}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {service.englishName}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              {service.name} 요금제 · 할인 상세 비교
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {service.tagline}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={service.pricingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:bg-[var(--brand-hover)]"
          >
            <span>공식 요금 안내 페이지</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 요금제 비교 카드 */}
      <section aria-labelledby="plans-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="plans-heading"
            className="text-xl font-bold text-[var(--text-primary)]"
          >
            요금제별 구성 및 1인 체감가
          </h2>
          {annualCompare && (
            <span className="rounded-full bg-[var(--positive-soft)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--positive)]">
              연간 결제 전환 시 연 {formatKrw(annualCompare.savingsKrw)} (
              {annualCompare.savingsPercent}%) 절감
            </span>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {service.plans.map((plan) => {
            const monthlyKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
            const perPerson = getPerPersonMonthlyKrw(plan, usdToKrw);
            const isSelected = plan.id === selectedPlan.id;

            return (
              <article
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  isSelected
                    ? 'border-[var(--brand)] bg-[var(--bg-surface)] ring-2 ring-[var(--brand)]/25'
                    : 'border-[var(--border)] bg-[var(--bg-surface)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                        {plan.billingCycle === 'YEARLY' ? '연간 결제' : '월간 결제'}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          plan.currency === 'USD'
                            ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                            : 'bg-[var(--brand-soft)] text-[var(--brand)]'
                        }`}
                      >
                        {plan.currency === 'USD' ? '달러 결제' : '원화 결제'}
                      </span>
                    </div>
                    <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                      {plan.lastVerifiedAt.slice(0, 10)} 확인
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-lg font-bold text-[var(--text-primary)]">
                    {plan.name}
                  </h3>

                  <div className="mt-3">
                    <div className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                      {formatNativePrice(plan.price, plan.currency)}
                      <span className="text-sm font-medium text-[var(--text-muted)]">
                        /{plan.billingCycle === 'YEARLY' ? '년' : '월'}
                      </span>
                    </div>
                    {plan.currency === 'USD' ? (
                      <div className="text-xs tabular-nums text-[var(--text-muted)]">
                        참고 원화 환산 약 {formatKrw(monthlyKrw)}/월
                      </div>
                    ) : (
                      plan.billingCycle === 'YEARLY' && (
                        <div className="text-xs tabular-nums text-[var(--text-muted)]">
                          월 환산 {formatKrw(monthlyKrw)}/월
                        </div>
                      )
                    )}
                  </div>

                  {plan.isFamilyOrShared && (
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--brand)]">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        최대 {plan.maxMembers}인 공유 · 1인당{' '}
                        {formatKrw(perPerson)}/월
                      </span>
                    </div>
                  )}

                  <ul className="mt-4 space-y-1.5 text-xs text-[var(--text-secondary)]">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--positive)]"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {plan.notes && (
                    <p className="mt-3 rounded-lg bg-[var(--bg-elevated)] p-2 text-[11px] text-[var(--text-muted)]">
                      참고: {plan.notes}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`mt-4 w-full rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                      : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--brand)]'
                  }`}
                >
                  {isSelected ? '체감가 계산기 선택됨' : '이 요금제로 체감가 계산'}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* 할인 적용 체감가 시뮬레이터 */}
      <section
        aria-labelledby="simulator-heading"
        className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-6"
      >
        <div className="grid items-center gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Calculator
                className="h-5 w-5 text-[var(--brand)]"
                aria-hidden="true"
              />
              <h2
                id="simulator-heading"
                className="text-lg font-bold text-[var(--text-primary)]"
              >
                할인 적용 체감가 계산기
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sim-plan"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  요금제 선택
                </label>
                <select
                  id="sim-plan"
                  value={selectedPlan.id}
                  onChange={(e) => handleSelectPlan(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                >
                  <option value="NONE">
                    {applicableDiscounts.length === 0
                      ? '이 요금제에 추가 적용 할인 없음 (정가)'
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

            {selectedDiscount && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-xs space-y-2">
                <div className="font-bold text-[var(--text-primary)]">
                  {selectedDiscount.title}
                </div>
                <p className="text-[var(--text-secondary)]">
                  {selectedDiscount.summary}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[var(--text-muted)]">
                    조건: {selectedDiscount.conditions.join(' · ')}
                  </span>
                  <SafeExternalLinkButton
                    url={selectedDiscount.url}
                    title={selectedDiscount.title}
                    serviceName={service.name}
                    status={selectedDiscount.linkStatus}
                    isAffiliate={selectedDiscount.isAffiliate}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center rounded-2xl bg-[var(--bg-elevated)] p-5 text-center">
            <ToadMascot
              variant={simulated.monthlySavingsKrw > 0 ? 'saved' : 'default'}
              size={112}
            />
            <div className="mt-2 text-xs font-semibold text-[var(--text-muted)]">
              예상 월 체감 구독료
            </div>
            <div className="mt-1 text-3xl font-bold tabular-nums text-[var(--positive)]">
              {formatKrw(simulated.discountedMonthlyKrw)}
              <span className="text-sm font-medium text-[var(--text-muted)]">
                /월
              </span>
            </div>
            {simulated.monthlySavingsKrw > 0 ? (
              <div className="mt-2 rounded-full bg-[var(--positive-soft)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--positive)]">
                월 {formatKrw(simulated.monthlySavingsKrw)} · 연{' '}
                {formatKrw(simulated.annualSavingsKrw)} 절감 (
                {simulated.effectiveDiscountPercent}%)
              </div>
            ) : simulated.isBundleBenefit ? (
              <div className="mt-2 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand)]">
                월 정가 동일 · 부가 서비스 포함 혜택
              </div>
            ) : (
              <div className="mt-2 text-xs text-[var(--text-muted)]">
                {applicableDiscounts.length === 0
                  ? '이미 최저/단독 요금제로 추가 차감 없이 이용합니다.'
                  : '할인 옵션을 선택하면 예상 절감액이 계산됩니다.'}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 최근 변경 이력 */}
      <section
        aria-labelledby="history-heading"
        className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          <h2
            id="history-heading"
            className="text-base font-bold text-[var(--text-primary)]"
          >
            {service.name} 최근 가격 · 할인 변동 이력
          </h2>
        </div>

        {serviceChanges.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            최근 일일 점검에서 감지된 가격 변동이나 링크 이상이 없습니다.
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {serviceChanges.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-elevated)] px-3.5 py-2.5"
              >
                <div>
                  <span className="mr-2 text-xs tabular-nums text-[var(--text-muted)]">
                    {ev.detectedAt.slice(0, 10)}
                  </span>
                  <span className="text-[var(--text-primary)]">{ev.summary}</span>
                </div>
                <a
                  href={ev.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[var(--brand)] hover:underline"
                >
                  출처 링크 ↗
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
