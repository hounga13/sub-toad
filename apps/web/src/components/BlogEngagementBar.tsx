'use client';

import {
  blogItemId,
  buildBlogSharePayload,
  type BlogPost,
} from '@sub-toad/shared';
import { useEngagement } from './EngagementProvider';
import { LikeButton } from './LikeButton';
import { ShareButton } from './ShareButton';

interface BlogEngagementBarProps {
  post: Pick<BlogPost, 'slug' | 'title' | 'summary' | 'tags'>;
  variant?: 'top' | 'bottom';
}

export function BlogEngagementBar({
  post,
  variant = 'bottom',
}: BlogEngagementBarProps) {
  const { getStats } = useEngagement();
  const itemId = blogItemId(post.slug);
  const stats = getStats(itemId);
  const sharePayload = buildBlogSharePayload(post);

  if (variant === 'top') {
    return (
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <LikeButton
          itemId={itemId}
          label="도움 됐어요"
          size="sm"
          showLabel
        />
        <ShareButton
          payload={sharePayload}
          size="sm"
          showCount
          label="공유하기"
        />
        {stats.referrals > 0 && (
          <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
            공유 링크 유입 {stats.referrals.toLocaleString('ko-KR')}회
          </span>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="글 반응 및 공유"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-5 py-4"
    >
      <div>
        <div className="text-sm font-bold text-[var(--text-primary)]">
          이 가이드가 구독료 절약에 도움이 됐나요?
        </div>
        <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
          좋아요 {stats.likes.toLocaleString('ko-KR')}명 · 공유{' '}
          {stats.shares.toLocaleString('ko-KR')}회 · 링크 유입{' '}
          {stats.referrals.toLocaleString('ko-KR')}회
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <LikeButton
          itemId={itemId}
          label="유용했어요"
          size="md"
          showLabel
        />
        <ShareButton
          payload={sharePayload}
          size="md"
          showCount
          label="친구에게 공유"
        />
      </div>
    </section>
  );
}
