'use client';

import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock } from 'lucide-react';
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

type FeedFilterType = DiscountCategory | 'ALL' | 'LIMITED';

export function DiscountFeed({ catalog }: DiscountFeedProps) {
  const [selectedType, setSelectedType] = useState<FeedFilterType>('ALL');
  const [expanded, setExpanded] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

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
    if (selectedType === 'LIMITED') {
      return allOffers.filter((item) => Boolean(item.offer.expiresAt));
    }
    const activeOffers = allOffers.filter(
      (item) => item.daysLeft === null || item.daysLeft >= 0,
    );
    if (selectedType === 'ALL') return activeOffers;
    return activeOffers.filter((item) => item.offer.type === selectedType);
  }, [allOffers, selectedType]);

  const isCollapsedAll =
    selectedType === 'ALL' && !expanded && filtered.length > 6;
  const visibleOffers = isCollapsedAll ? filtered.slice(0, 6) : filtered;

  const discountTypes: Array<{ id: FeedFilterType; label: string }> = [
    { id: 'ALL', label: '전체' },
    { id: 'LIMITED', label: '기간한정·시즌' },
    ...(Object.keys(DISCOUNT_CATEGORY_LABELS) as DiscountCategory[]).map(
      (k) => ({
        id: k,
        label: DISCOUNT_CATEGORY_LABELS[k],
      }),
    ),
  ];

  const handleSelectType = (typeId: FeedFilterType) => {
    setSelectedType(typeId);
    trackRef.current?.scrollTo({ left: 0 });
  };

  const handleSlide = (direction: -1 | 1) => {
    trackRef.current?.scrollBy({ left: direction * 292 });
  };

  return (
    <section aria-labelledby="discount-feed-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2
            id="discount-feed-heading"
            className="text-lg font-bold text-[var(--text-primary)]"
          >
            할인 · 묶음 꿀팁
          </h2>

          <div className="flex items-center gap-1 md:hidden">
            <button
              type="button"
              onClick={() => handleSlide(-1)}
              aria-label="이전 할인 꿀팁"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)] focus-visible:outline-2 focus-visible:outline-[var(--brand)] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleSlide(1)}
              aria-label="다음 할인 꿀팁"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)] focus-visible:outline-2 focus-visible:outline-[var(--brand)] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="할인 유형 필터">
          {discountTypes.map((dt) => (
            <button
              key={dt.id}
              type="button"
              onClick={() => handleSelectType(dt.id)}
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

      <div
        ref={trackRef}
        tabIndex={0}
        role="region"
        aria-label="할인 및 묶음 꿀팁 목록"
        className="toad-hscroll flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-4 -mx-4 px-4 pb-2 md:mx-0 md:px-0 md:pb-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3.5 md:overflow-visible md:snap-none"
      >
        {visibleOffers.map(({ service, offer, daysLeft }) => {
          const showAlertBadge =
            offer.linkStatus === 'BROKEN' ||
            (offer.linkStatus === 'EXPIRING' &&
              (daysLeft === null || daysLeft >= 0));

          return (
            <article
              key={offer.id}
              className="flex w-[280px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 md:w-auto"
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
                    <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                      {service.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                      {DISCOUNT_CATEGORY_LABELS[offer.type]}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {daysLeft !== null && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--warning)]">
                        <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                        {daysLeft < 0
                          ? '종료'
                          : daysLeft <= 31
                            ? `D-${daysLeft}`
                            : `~${offer.expiresAt!.slice(5, 10).replace('-', '.')}`}
                      </span>
                    )}
                    {showAlertBadge && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          offer.linkStatus === 'EXPIRING'
                            ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                            : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                        }`}
                      >
                        {LINK_STATUS_LABELS[offer.linkStatus]}
                      </span>
                    )}
                  </div>
                </div>

                <h3 className="mt-2.5 text-sm font-bold leading-snug text-[var(--text-primary)]">
                  {offer.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {offer.summary}
                </p>

                {offer.conditions.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {offer.conditions.slice(0, 2).map((cond, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                      >
                        {cond}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                  {offer.lastVerifiedAt.slice(5, 10).replace('-', '.')} 확인
                </span>
                <SafeExternalLinkButton
                  url={offer.url}
                  title={offer.title}
                  serviceName={service.name}
                  status={offer.linkStatus}
                  isAffiliate={offer.isAffiliate}
                  label="바로가기"
                />
              </div>
            </article>
          );
        })}
      </div>

      {selectedType === 'ALL' && filtered.length > 6 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)] cursor-pointer"
          >
            {expanded ? (
              <>
                <span>접기</span>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                <span>할인 꿀팁 전체 보기 ({filtered.length}건)</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
