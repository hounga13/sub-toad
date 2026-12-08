import Link from 'next/link';
import { ChevronRight, Layers } from 'lucide-react';
import { formatKrw, type Catalog, type SubscriptionService } from '@sub-toad/shared';
import { ServiceLogo } from './ServiceLogo';

interface BundlePlatformsSectionProps {
  catalog: Catalog;
}

const PLATFORM_BADGES: Record<string, { label: string; tone: 'brand' | 'positive' }> = {
  'uplus-udok': { label: '타 통신사 가능', tone: 'positive' },
  'skt-t-universe': { label: '타 통신사 가능', tone: 'positive' },
  'kt-subscribe': { label: 'KT 결합 할인', tone: 'brand' },
  'apple-one': { label: '공식 4종 묶음', tone: 'brand' },
  'pickle-plus': { label: '자동 공동구독', tone: 'positive' },
  linkid: { label: '보증금 공동구독', tone: 'brand' },
};

function pickLowestMonthlyPlan(service: SubscriptionService) {
  return [...service.plans].sort((a, b) => a.price - b.price)[0]!;
}

export function BundlePlatformsSection({ catalog }: BundlePlatformsSectionProps) {
  const bundles = catalog.services.filter((s) => s.category === 'BUNDLE');
  if (bundles.length === 0) return null;

  return (
    <section
      aria-labelledby="bundle-platforms-heading"
      className="space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          <h2
            id="bundle-platforms-heading"
            className="text-lg font-bold text-[var(--text-primary)]"
          >
            구독 결합 · 공유 할인 플랫폼
          </h2>
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          유독 · T우주 · KT · Apple One · 공동구독
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {bundles.map((service) => {
          const plan = pickLowestMonthlyPlan(service);
          const badge = PLATFORM_BADGES[service.id];
          const offer = service.discounts[0];

          return (
            <Link
              key={service.id}
              href={`/services/${service.slug}/`}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
            >
              <div>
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

                  {badge && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        badge.tone === 'positive'
                          ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                          : 'bg-[var(--brand-soft)] text-[var(--brand)]'
                      }`}
                    >
                      {badge.label}
                    </span>
                  )}
                </div>

                <p className="mt-2.5 line-clamp-1 text-xs text-[var(--text-secondary)]">
                  {service.tagline}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                <div className="text-base font-bold tabular-nums text-[var(--text-primary)]">
                  {formatKrw(plan.price)}
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    ~/월
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {offer?.badgeText && (
                    <span className="rounded-full bg-[var(--positive-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--positive)]">
                      {offer.badgeText}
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
    </section>
  );
}
