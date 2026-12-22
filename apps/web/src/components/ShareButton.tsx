'use client';

import { Share2 } from 'lucide-react';
import type { SharePayload } from '@sub-toad/shared';
import { useEngagement } from './EngagementProvider';

interface ShareButtonProps {
  payload: SharePayload;
  size?: 'xs' | 'sm' | 'md';
  showCount?: boolean;
  label?: string;
  className?: string;
}

export function ShareButton({
  payload,
  size = 'sm',
  showCount = false,
  label,
  className = '',
}: ShareButtonProps) {
  const { getStats, openShare } = useEngagement();
  const count = getStats(payload.itemId).shares;

  const sizeClass =
    size === 'xs'
      ? 'min-h-[28px] min-w-[28px] px-1.5 py-0.5 text-[11px] gap-1'
      : size === 'md'
        ? 'min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5'
        : 'min-h-[30px] min-w-[30px] px-2.5 py-1 text-xs gap-1';

  const iconClass = size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  return (
    <button
      type="button"
      aria-label={label ? undefined : `${payload.title} 공유하기`}
      onClick={(e) => {
        e.stopPropagation();
        openShare(payload);
      }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-surface)] font-semibold tabular-nums text-[var(--text-secondary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer ${sizeClass} ${className}`}
    >
      <Share2 className={iconClass} aria-hidden="true" />
      {label && <span>{label}</span>}
      {showCount && count > 0 && (
        <span className="text-[var(--brand)]">{count.toLocaleString('ko-KR')}</span>
      )}
    </button>
  );
}
