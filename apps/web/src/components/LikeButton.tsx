'use client';

import { Heart } from 'lucide-react';
import { useEngagement } from './EngagementProvider';

interface LikeButtonProps {
  itemId: string;
  label?: string;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export function LikeButton({
  itemId,
  label = '유용해요',
  size = 'sm',
  showLabel = false,
  className = '',
}: LikeButtonProps) {
  const { getStats, isLiked, toggleLike } = useEngagement();
  const liked = isLiked(itemId);
  const count = getStats(itemId).likes;

  const sizeClass =
    size === 'xs'
      ? 'min-h-[28px] min-w-[28px] px-2 py-0.5 text-[11px] gap-1'
      : size === 'md'
        ? 'min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5'
        : 'min-h-[30px] min-w-[30px] px-2.5 py-1 text-xs gap-1';

  const iconClass = size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={`${label} ${liked ? '좋아요 취소' : '좋아요'} (현재 ${count}명)`}
      onClick={(e) => {
        e.stopPropagation();
        toggleLike(itemId);
      }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-semibold tabular-nums transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${sizeClass} ${
        liked
          ? 'border-rose-400/60 bg-rose-500/12 text-rose-600 dark:text-rose-400'
          : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-rose-400/50 hover:text-rose-500'
      } ${className}`}
    >
      <Heart
        className={`${iconClass} transition-transform ${
          liked ? 'scale-110 fill-current' : ''
        }`}
        aria-hidden="true"
      />
      {showLabel && <span>{label}</span>}
      <span>{count > 0 ? count.toLocaleString('ko-KR') : showLabel ? '0' : ''}</span>
    </button>
  );
}
