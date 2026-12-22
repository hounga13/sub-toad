'use client';

import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Heart } from 'lucide-react';
import {
  buildDiscountSharePayload,
  DISCOUNT_CATEGORY_LABELS,
  discountItemId,
  getDaysUntilExpiry,
  LINK_STATUS_LABELS,
  type Catalog,
  type DiscountCategory,
} from '@sub-toad/shared';
import { useEngagement } from './EngagementProvider';
import { LikeButton } from './LikeButton';
import { SafeExternalLinkButton } from './SafeExternalLinkModal';
import { ServiceLogo } from './ServiceLogo';
import { ShareButton } from './ShareButton';

interface DiscountFeedProps {
  catalog: Catalog;
}

type FeedFilterType = DiscountCategory | 'ALL' | 'LIMITED';

export function DiscountFeed({ catalog }: DiscountFeedProps) {
  const { getStats } = useEngagement();
  const [selectedType, setSelectedType] = useState<FeedFilterType>('ALL');
  const [sortBy, setSortBy] = useState<'DEFAULT' | 'POPULAR'>('DEFAULT');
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
    let list =
      selectedType === 'LIMITED'
        ? allOffers.filter((item) => Boolean(item.offer.expiresAt))
        : allOffers.filter((item) => item.daysLeft === null || item.daysLeft >= 0);

    if (selectedType !== 'ALL' && selectedType !== 'LIMITED') {
      list = list.filter((item) => item.offer.type === selectedType);
    }

    if (sortBy === 'POPULAR') {
      list = [...list].sort((a, b) => {
        const sa = getStats(discountItemId(a.offer.id));
        const sb = getStats(discountItemId(b.offer.id));
        if (sb.likes !== sa.likes) return sb.likes - sa.likes;
        if (sb.shares !== sa.shares) return sb.shares - sa.shares;
        return 0;
      });
    }
    return list;
  }, [allOffers, selectedType, sortBy, getStats]);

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

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] p-0.5 text-[11px]"
            role="group"
            aria-label="할인 꿀팁 정렬"
          >
            <button
              type="button"
              onClick={() => setSortBy('DEFAULT')}
              className={`rounded-full px-2.5 py-0.5 font-semibold transition cursor-pointer ${
                sortBy === 'DEFAULT'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              기본순
            </button>
            <button
              type="button"
              onClick={() => setSortBy('POPULAR')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold transition cursor-pointer ${
                sortBy === 'POPULAR'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Heart className="h-3 w-3" aria-hidden="true" />
              <span>인기순</span>
            </button>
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

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                <div className="flex items-center gap-1">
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
                </div>
                <div className="flex items-center gap-2">
                  <span className="hidden text-[11px] tabular-nums text-[var(--text-muted)] sm:inline">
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
