'use client';

import { useMemo, useState } from 'react';
import { Clock, Tag } from 'lucide-react';
import {
  DISCOUNT_CATEGORY_LABELS,
  getDaysUntilExpiry,
  LINK_STATUS_LABELS,
  type Catalog,
  type DiscountCategory,
} from '@sub-toad/shared';
import { SafeExternalLinkButton } from './SafeExternalLinkModal';
import { ServiceLogo } from './ServiceLogo';

interface DiscountFeedProps {
  catalog: Catalog;
}

export function DiscountFeed({ catalog }: DiscountFeedProps) {
  const [selectedType, setSelectedType] = useState<DiscountCategory | 'ALL'>(
    'ALL',
  );

  const allOffers = useMemo(() => {
    return catalog.services.flatMap((service) =>
      service.discounts.map((offer) => ({
        service,
        offer,
        daysLeft: getDaysUntilExpiry(offer.expiresAt),
      })),
    );
  }, [catalog.services]);

  const filtered = useMemo(() => {
    if (selectedType === 'ALL') return allOffers;
    return allOffers.filter((item) => item.offer.type === selectedType);
  }, [allOffers, selectedType]);

  const discountTypes: Array<{ id: DiscountCategory | 'ALL'; label: string }> = [
    { id: 'ALL', label: '전체 꿀팁' },
    ...(Object.keys(DISCOUNT_CATEGORY_LABELS) as DiscountCategory[]).map(
      (k) => ({
        id: k,
        label: DISCOUNT_CATEGORY_LABELS[k],
      }),
    ),
  ];

  return (
    <section aria-labelledby="discount-feed-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="discount-feed-heading"
            className="text-xl font-bold text-[var(--text-primary)]"
          >
            이벤트 · 묶음 할인 실전 꿀팁
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            통신사 결합, 카드 청구할인, 학생·가족·연간 결제 조건과 공식 안내
            링크 상태를 바로 확인하세요.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="할인 유형 필터">
          {discountTypes.map((dt) => (
            <button
              key={dt.id}
              type="button"
              onClick={() => setSelectedType(dt.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                selectedType === dt.id
                  ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                  : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {dt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map(({ service, offer, daysLeft }) => {
          const statusStyle =
            offer.linkStatus === 'OK'
              ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
              : offer.linkStatus === 'EXPIRING'
                ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                : 'bg-[var(--danger-soft)] text-[var(--danger)]';

          return (
            <article
              key={offer.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <ServiceLogo
                      serviceId={service.id}
                      name={service.name}
                      brandColor={service.brandColor}
                      size="sm"
                    />
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {service.name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)]">
                      <Tag className="h-3 w-3" aria-hidden="true" />
                      {DISCOUNT_CATEGORY_LABELS[offer.type]}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {daysLeft !== null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {daysLeft >= 0 ? `D-${daysLeft}` : '기간 경과'}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle}`}
                    >
                      {LINK_STATUS_LABELS[offer.linkStatus]}
                    </span>
                  </div>
                </div>

                <h3 className="mt-3 text-base font-bold text-[var(--text-primary)]">
                  {offer.title}
                </h3>
                <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                  {offer.summary}
                </p>

                <div className="mt-3 space-y-2 rounded-xl bg-[var(--bg-elevated)] p-3 text-xs">
                  <div>
                    <span className="font-semibold text-[var(--text-primary)]">
                      적용 조건:
                    </span>{' '}
                    <span className="text-[var(--text-secondary)]">
                      {offer.conditions.join(' · ')}
                    </span>
                  </div>
                  {offer.caveats.length > 0 && (
                    <div>
                      <span className="font-semibold text-[var(--warning)]">
                        유의사항:
                      </span>{' '}
                      <span className="text-[var(--text-secondary)]">
                        {offer.caveats.join(' · ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                  최종 확인: {offer.lastVerifiedAt.slice(0, 10)}
                </span>
                <SafeExternalLinkButton
                  url={offer.url}
                  title={offer.title}
                  serviceName={service.name}
                  status={offer.linkStatus}
                  isAffiliate={offer.isAffiliate}
                />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
