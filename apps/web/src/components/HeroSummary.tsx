import Link from 'next/link';
import { ArrowRight, Tag, TrendingDown, TrendingUp } from 'lucide-react';
import type { Catalog, ChangeEvent } from '@sub-toad/shared';
import { ToadMascot } from './ToadMascot';

interface HeroSummaryProps {
  catalog: Catalog;
  changes: ChangeEvent[];
  draftCount: number;
}

export function HeroSummary({
  catalog,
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
      aria-label="오늘의 요약"
      className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-5 py-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <ToadMascot variant={mascotVariant} size={64} className="shrink-0" />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl">
              오늘의 구독료 &amp; 할인 꿀팁
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 font-semibold tabular-nums text-[var(--text-primary)]">
                구독 {totalServices}종
              </span>
              <a
                href="#discount-feed-heading"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--positive-soft)] px-2.5 py-0.5 font-semibold tabular-nums text-[var(--positive)] hover:underline"
              >
                <Tag className="h-3 w-3" aria-hidden="true" />
                <span>할인 꿀팁 {totalDiscounts}건</span>
              </a>
            </div>
          </div>
        </div>

        <Link
          href="/studio/"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--brand-text)] transition hover:bg-[var(--brand-hover)]"
        >
          <span>홍보 초안 {draftCount}건</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {recentChanges.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
          {recentChanges.map((ev) => (
            <a
              key={ev.id}
              href={ev.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-1 text-xs transition hover:border-[var(--brand)]"
            >
              {ev.severity === 'WARNING' || ev.severity === 'CRITICAL' ? (
                <TrendingUp
                  className="h-3.5 w-3.5 text-[var(--warning)]"
                  aria-hidden="true"
                />
              ) : (
                <TrendingDown
                  className="h-3.5 w-3.5 text-[var(--positive)]"
                  aria-hidden="true"
                />
              )}
              <span className="font-bold text-[var(--text-primary)]">
                {ev.serviceName}
              </span>
              <span className="text-[var(--text-secondary)]">
                {ev.currentValue ?? ev.targetName}
              </span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
