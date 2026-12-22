'use client';

import Link from 'next/link';
import { ChevronRight, Layers } from 'lucide-react';
import {
  buildServiceSharePayload,
  formatKrw,
  serviceItemId,
  type Catalog,
  type SubscriptionService,
} from '@sub-toad/shared';
import { LikeButton } from './LikeButton';
import { ServiceLogo } from './ServiceLogo';
import { ShareButton } from './ShareButton';

interface BundlePlatformsSectionProps {
  catalog: Catalog;
}

const PLATFORM_BADGES: Record<string, { label: string; tone: 'brand' | 'positive' }> = {
  'uplus-udok': { label: '타통신사 OK', tone: 'positive' },
  'skt-t-universe': { label: '타통신사 OK', tone: 'positive' },
  'kt-subscribe': { label: 'KT 결합', tone: 'brand' },
  'apple-one': { label: '공식 묶음', tone: 'brand' },
  'pickle-plus': { label: '공동구독', tone: 'positive' },
  linkid: { label: '공동구독', tone: 'brand' },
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

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
        {bundles.map((service) => {
          const plan = pickLowestMonthlyPlan(service);
          const badge = PLATFORM_BADGES[service.id];
          const offer = service.discounts[0];
          const itemId = serviceItemId(service.id);
          const sharePayload = buildServiceSharePayload(service, 1350);

          return (
            <article
              key={service.id}
              className="group relative flex min-h-[160px] flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <ServiceLogo
                    serviceId={service.id}
                    name={service.name}
                    brandColor={service.brandColor}
                    size="md"
                  />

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

                <div className="mt-2.5 min-w-0">
                  <Link
                    href={`/services/${service.slug}/`}
                    className="block truncate text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand)] after:absolute after:inset-0"
                  >
                    {service.name}
                  </Link>
                  <div className="mt-0.5 text-base font-bold leading-tight tabular-nums text-[var(--text-primary)]">
                    {formatKrw(plan.price)}
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      ~/월
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-1">
                  {offer?.badgeText ? (
                    <span className="max-w-full truncate rounded-full bg-[var(--positive-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--positive)]">
                      {offer.badgeText}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      상품 {service.plans.length}종
                    </span>
                  )}
                </div>
              </div>

              <div className="relative z-10 mt-2.5 flex items-center justify-between gap-1 border-t border-[var(--border)] pt-2">
                <div className="flex items-center gap-1">
                  <LikeButton itemId={itemId} label={service.name} size="xs" />
                  <ShareButton payload={sharePayload} size="xs" />
                </div>
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--brand)]"
                  aria-hidden="true"
                />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
