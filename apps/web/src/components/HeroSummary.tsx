import Link from 'next/link';
import {
  ArrowRight,
  ChevronRight,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  formatKrw,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  type Catalog,
  type ChangeEvent,
  type FxRates,
  type SubscriptionService,
} from '@sub-toad/shared';
import { ServiceLogo } from './ServiceLogo';
import { ToadMascot } from './ToadMascot';

interface HeroSummaryProps {
  catalog: Catalog;
  fxRates: FxRates;
  changes: ChangeEvent[];
  draftCount: number;
}

function pickPrimaryPlan(service: SubscriptionService) {
  return (
    service.plans.find((p) => p.billingCycle === 'MONTHLY') ?? service.plans[0]!
  );
}

function formatShortTip(service: SubscriptionService): string | null {
  const offer = service.discounts[0];
  if (!offer) return null;

  switch (offer.discountType) {
    case 'PERCENT':
      return offer.discountValue === 100
        ? '학생 무료 팁'
        : `최대 ${Math.round(offer.discountValue)}%↓`;
    case 'FIXED_KRW':
      return `월 ${formatKrw(offer.discountValue)}↓`;
    case 'FREE_MONTHS':
      return `${offer.discountValue}개월 무료 팁`;
    case 'BUNDLE':
      return '묶음 할인 팁';
  }
}

export function HeroSummary({
  catalog,
  fxRates,
  changes,
  draftCount,
}: HeroSummaryProps) {
  const totalServices = catalog.services.length;
  const totalDiscounts = catalog.services.reduce(
    (sum, s) => sum + s.discounts.length,
    0,
  );

  const recentChanges = changes.slice(0, 3);
  const mascotVariant = recentChanges.length > 0 ? 'deal' : 'default';

  return (
    <section
      aria-label="구독 두꺼비 첫 화면 요약"
      className="space-y-6"
    >
      {/* 상단 인사 & 오늘의 변동 카드 */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-7">
        <div className="grid items-center gap-6 lg:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-[var(--bg-elevated)] px-5 py-4">
            <ToadMascot variant={mascotVariant} size={136} />
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {recentChanges.length > 0
                ? `오늘 ${recentChanges.length}건 소식 포착`
                : '새는 구독료 단단히 막는 중'}
            </span>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[var(--brand)] uppercase">
                  Gudok Dukkeobi · Smart Subscription Check
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  구독료 한눈에 보고, 묶음 할인·이벤트 꿀팁 챙기세요
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
                  원화·달러 결제 통화 기준의 실제 공식 요금과 통신사 결합·카드
                  청구할인·연간·학생 꿀팁을 매일 오전 07:00 KST에 확인해 드립니다.
                </p>
              </div>

              <Link
                href="/studio/"
                className="inline-flex items-center gap-2 rounded-2xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-text)] shadow-sm transition hover:bg-[var(--brand-hover)]"
              >
                <span>홍보 초안 {draftCount}건 검수</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 font-semibold text-[var(--text-primary)] tabular-nums">
                모니터링 구독 {totalServices}종
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--positive-soft)] px-3 py-1.5 font-semibold text-[var(--positive)] tabular-nums">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                묶음·이벤트 꿀팁 {totalDiscounts}건
              </span>
              <a
                href="#discount-feed-heading"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 py-1.5 font-semibold text-[var(--brand)] hover:underline"
              >
                <span>할인 꿀팁 바로 보기 ↓</span>
              </a>
            </div>

            {recentChanges.length > 0 && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5">
                <h2 className="text-xs font-bold text-[var(--text-secondary)]">
                  오늘 확인된 주요 변동 · 신규 꿀팁
                </h2>
                <ul className="mt-2 space-y-1.5">
                  {recentChanges.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                    >
                      <div className="flex items-center gap-2">
                        {ev.severity === 'WARNING' ||
                        ev.severity === 'CRITICAL' ? (
                          <TrendingUp
                            className="h-4 w-4 shrink-0 text-[var(--warning)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <TrendingDown
                            className="h-4 w-4 shrink-0 text-[var(--positive)]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-semibold text-[var(--text-primary)]">
                          {ev.serviceName}
                        </span>
                        <span className="text-[var(--text-secondary)]">
                          {ev.summary}
                        </span>
                      </div>
                      <a
                        href={ev.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[var(--brand)] hover:underline"
                      >
                        출처 ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 첫 화면 핵심: 주요 구독료 한눈에 보기 그리드 */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            주요 구독료 한눈에 보기
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            카드를 누르면 요금제 전체와 할인 체감가 계산기로 이동합니다
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {catalog.services.map((service) => {
            const plan = pickPrimaryPlan(service);
            const isUsd = plan.currency === 'USD';
            const approxKrw = getMonthlyEquivalentKrw(
              plan,
              fxRates.rates.KRW,
            );
            const tipLabel = formatShortTip(service);

            return (
              <Link
                key={service.id}
                href={`/services/${service.slug}/`}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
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

                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isUsd
                        ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                        : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {isUsd ? '달러 결제' : '원화 결제'}
                  </span>
                </div>

                <div className="mt-3.5 flex items-end justify-between gap-2 border-t border-[var(--border)] pt-3">
                  <div>
                    <div className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                      {formatNativePrice(plan.price, plan.currency)}
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        /{plan.billingCycle === 'YEARLY' ? '년' : '월'}
                      </span>
                    </div>
                    {isUsd && (
                      <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                        참고 약 {formatKrw(approxKrw)}/월
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {tipLabel && (
                      <span className="rounded-full bg-[var(--positive-soft)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--positive)]">
                        {tipLabel}
                      </span>
                    )}
                    <ChevronRight
                      className="h-4 w-4 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--brand)]"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
