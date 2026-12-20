'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  BLOG_CATEGORY_LABELS,
  type BlogCategory,
  type BlogPost,
} from '@sub-toad/shared';
import { ServiceLogo } from './ServiceLogo';

interface BlogServiceMeta {
  id: string;
  slug: string;
  name: string;
  brandColor: string;
}

interface BlogListClientProps {
  posts: BlogPost[];
  servicesBySlug: Record<string, BlogServiceMeta>;
}

const FILTER_ORDER: Array<BlogCategory | 'ALL'> = [
  'ALL',
  'GUIDE',
  'BUNDLE_TIP',
  'EVENT',
  'DAILY_CHECK',
];

function formatKoreanDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10).replaceAll('-', '.');
  const parts = new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Seoul',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '';
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  return `${y}.${m}.${d}`;
}

export function BlogListClient({ posts, servicesBySlug }: BlogListClientProps) {
  const [selected, setSelected] = useState<BlogCategory | 'ALL'>('ALL');

  const filtered = useMemo(() => {
    if (selected === 'ALL') return posts;
    return posts.filter((p) => p.category === selected);
  }, [posts, selected]);

  return (
    <div className="space-y-5">
      <div
        className="toad-hscroll flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        role="group"
        aria-label="블로그 카테고리 필터"
      >
        {FILTER_ORDER.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelected(cat)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              selected === cat
                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--text-primary)]'
            }`}
          >
            {cat === 'ALL' ? `전체 (${posts.length})` : BLOG_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
          해당 카테고리에 아직 등록된 글이 없습니다.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((post) => {
            const relatedServices = post.relatedServiceSlugs
              .map((slug) => servicesBySlug[slug])
              .filter((s): s is BlogServiceMeta => Boolean(s))
              .slice(0, 4);

            return (
              <article
                key={post.slug}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                      {BLOG_CATEGORY_LABELS[post.category]}
                    </span>
                    <time
                      dateTime={post.publishedAt}
                      className="text-xs tabular-nums text-[var(--text-muted)]"
                    >
                      {formatKoreanDate(post.publishedAt)}
                    </time>
                  </div>

                  <h2 className="mt-3 text-base font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand)] sm:text-lg">
                    <Link href={`/blog/${post.slug}/`}>{post.title}</Link>
                  </h2>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                    {post.summary}
                  </p>

                  {post.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {post.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                  <div className="flex items-center -space-x-1.5">
                    {relatedServices.map((svc) => (
                      <ServiceLogo
                        key={svc.slug}
                        serviceId={svc.id}
                        name={svc.name}
                        brandColor={svc.brandColor}
                        size="sm"
                        className="ring-2 ring-[var(--bg-surface)]"
                      />
                    ))}
                  </div>

                  <Link
                    href={`/blog/${post.slug}/`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline"
                  >
                    <span>읽어보기</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
