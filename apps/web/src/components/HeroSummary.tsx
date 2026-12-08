import Link from 'next/link';
import { ArrowRight, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import {
  formatKrw,
  getAnnualSavings,
  type Catalog,
  type ChangeEvent,
  type FxRates,
} from '@sub-toad/shared';
import { ToadMascot } from './ToadMascot';

interface HeroSummaryProps {
  catalog: Catalog;
  fxRates: FxRates;
  changes: ChangeEvent[];
  draftCount: number;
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
  const maxAnnualSaving = catalog.services.reduce((max, s) => {
    const annual = getAnnualSavings(s.plans, fxRates.rates.KRW);
    return Math.max(max, annual?.savingsKrw ?? 0);
  }, 0);

  const recentChanges = changes.slice(0, 3);
  const mascotVariant = recentChanges.length > 0 ? 'deal' : 'default';

  return (
    <section
      aria-label="오늘의 구독 두꺼비 요약"
      className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8"
    >
      <div className="grid items-center gap-6 lg:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center justify-center rounded-2xl bg-[var(--bg-elevated)] px-6 py-4">
          <ToadMascot variant={mascotVariant} size={148} />
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {recentChanges.length > 0
              ? `오늘 ${recentChanges.length}건 변동 포착`
              : '밑 빠진 독 단단히 지키는 중'}
          </span>
        </div>

        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[var(--brand)] uppercase">
                Daily Subscription Leak Guard
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                오늘 새로 잡은 구독 할인과 가격 변동
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
                매일 오전 07:00 KST, 공식 요금표와 환율(1 USD ={' '}
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {fxRates.rates.KRW.toLocaleString('ko-KR')}원
                </strong>
                {fxRates.isFallback ? ' · 기존 환율 보존' : ''})을 반영해 새는
                구독료를 막아드립니다.
              </p>
            </div>

            <Link
              href="/studio/"
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-text)] shadow-sm transition hover:bg-[var(--brand-hover)]"
            >
              <span>오늘의 홍보 초안 {draftCount}건 검수</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* 핵심 KPI 3종 */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                모니터링 구독 서비스
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {totalServices}종
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                확인된 할인 · 결합 혜택
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--positive)]">
                {totalDiscounts}건
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                연간 결제 최대 절감액
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--brand)]">
                {formatKrw(maxAnnualSaving)}
              </div>
            </div>
          </div>

          {/* 오늘의 변경 감지 하이라이트 */}
          {recentChanges.length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-4">
              <h2 className="text-xs font-bold text-[var(--text-secondary)]">
                최근 감지된 가격 · 혜택 변동
              </h2>
              <ul className="mt-2 space-y-2">
                {recentChanges.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      {ev.severity === 'WARNING' || ev.severity === 'CRITICAL' ? (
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
                      출처 확인 ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
