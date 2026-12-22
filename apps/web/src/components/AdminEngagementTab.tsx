'use client';

import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Heart,
  MousePointerClick,
  RefreshCw,
  Share2,
  TrendingUp,
} from 'lucide-react';
import {
  blogItemId,
  discountItemId,
  HOME_ITEM_ID,
  serviceItemId,
  SHARE_CHANNEL_LABELS,
  SHARE_CHANNELS,
  summarizeEngagementTotals,
  type BlogPost,
  type Catalog,
} from '@sub-toad/shared';
import { useEngagement } from './EngagementProvider';

interface AdminEngagementTabProps {
  catalog: Catalog;
  blogPosts: BlogPost[];
}

type ItemKind = 'ALL' | 'SERVICE' | 'DISCOUNT' | 'BLOG';
type SortMetric = 'LIKES' | 'SHARES' | 'REFERRALS';

interface RankedRow {
  itemId: string;
  kind: Exclude<ItemKind, 'ALL'> | 'HOME';
  kindLabel: string;
  title: string;
  subLabel: string;
  likes: number;
  shares: number;
  referrals: number;
}

export function AdminEngagementTab({
  catalog,
  blogPosts,
}: AdminEngagementTabProps) {
  const { summary, mode, refreshSummary } = useEngagement();
  const [kindFilter, setKindFilter] = useState<ItemKind>('ALL');
  const [sortBy, setSortBy] = useState<SortMetric>('LIKES');
  const [refreshing, setRefreshing] = useState(false);

  const totals = useMemo(() => summarizeEngagementTotals(summary), [summary]);

  const allRows = useMemo<RankedRow[]>(() => {
    const rows: RankedRow[] = [];

    const homeStats = summary.items[HOME_ITEM_ID];
    if (homeStats && (homeStats.likes || homeStats.shares || homeStats.referrals)) {
      rows.push({
        itemId: HOME_ITEM_ID,
        kind: 'HOME',
        kindLabel: '메인',
        title: '구독 두꺼비 메인 대시보드',
        subLabel: 'https://gudoktip.com/',
        likes: homeStats.likes,
        shares: homeStats.shares,
        referrals: homeStats.referrals,
      });
    }

    for (const svc of catalog.services) {
      const id = serviceItemId(svc.id);
      const st = summary.items[id] ?? { likes: 0, shares: 0, referrals: 0 };
      rows.push({
        itemId: id,
        kind: 'SERVICE',
        kindLabel: '구독 서비스',
        title: svc.name,
        subLabel: svc.tagline,
        likes: st.likes,
        shares: st.shares,
        referrals: st.referrals,
      });

      for (const offer of svc.discounts) {
        const dId = discountItemId(offer.id);
        const dst = summary.items[dId] ?? { likes: 0, shares: 0, referrals: 0 };
        rows.push({
          itemId: dId,
          kind: 'DISCOUNT',
          kindLabel: '할인 꿀팁',
          title: offer.title,
          subLabel: svc.name,
          likes: dst.likes,
          shares: dst.shares,
          referrals: dst.referrals,
        });
      }
    }

    for (const post of blogPosts) {
      const id = blogItemId(post.slug);
      const st = summary.items[id] ?? { likes: 0, shares: 0, referrals: 0 };
      rows.push({
        itemId: id,
        kind: 'BLOG',
        kindLabel: '블로그 글',
        title: post.title,
        subLabel: `/blog/${post.slug}/`,
        likes: st.likes,
        shares: st.shares,
        referrals: st.referrals,
      });
    }

    return rows;
  }, [catalog.services, blogPosts, summary.items]);

  const filteredRows = useMemo(() => {
    const base =
      kindFilter === 'ALL'
        ? allRows
        : allRows.filter((r) => r.kind === kindFilter);

    return [...base].sort((a, b) => {
      if (sortBy === 'LIKES') {
        if (b.likes !== a.likes) return b.likes - a.likes;
        if (b.shares !== a.shares) return b.shares - a.shares;
        return b.referrals - a.referrals;
      }
      if (sortBy === 'SHARES') {
        if (b.shares !== a.shares) return b.shares - a.shares;
        if (b.referrals !== a.referrals) return b.referrals - a.referrals;
        return b.likes - a.likes;
      }
      if (b.referrals !== a.referrals) return b.referrals - a.referrals;
      if (b.shares !== a.shares) return b.shares - a.shares;
      return b.likes - a.likes;
    });
  }, [allRows, kindFilter, sortBy]);

  const channelMax = useMemo(() => {
    let maxVal = 1;
    for (const ch of SHARE_CHANNELS) {
      maxVal = Math.max(
        maxVal,
        summary.channels[ch] ?? 0,
        summary.referralChannels[ch] ?? 0,
      );
    }
    return maxVal;
  }, [summary.channels, summary.referralChannels]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshSummary();
    } finally {
      setRefreshing(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([`${JSON.stringify(summary, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `engagement-stats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="tabpanel"
      aria-labelledby="admin-tab-engagement"
      className="space-y-6"
    >
      {/* 연동 상태 바 */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
              mode === 'remote'
                ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                : 'bg-[var(--warning-soft)] text-[var(--warning)]'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
            {mode === 'remote'
              ? 'Cloudflare Worker 전역 실시간 집계 중'
              : '로컬 테스트 모드 (현재 브라우저 데이터)'}
          </span>
          {mode === 'local' && (
            <span className="text-[var(--text-muted)]">
              GitHub Variables에 <code className="font-mono">NEXT_PUBLIC_VISITOR_API_URL</code> 설정 시 전역 집계로 자동 전환됩니다.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {mode === 'remote' && (
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefresh}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--brand)] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>새로고침</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--brand)] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>JSON 내보내기</span>
          </button>
        </div>
      </section>

      {/* KPI 4카드 */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Heart className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
            <span>총 좋아요</span>
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {totals.totalLikes.toLocaleString('ko-KR')}개
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Share2 className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
            <span>총 공유 횟수</span>
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {totals.totalShares.toLocaleString('ko-KR')}회
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <MousePointerClick
              className="h-3.5 w-3.5 text-[var(--positive)]"
              aria-hidden="true"
            />
            <span>공유 링크 유입</span>
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--positive)]">
            {totals.totalReferrals.toLocaleString('ko-KR')}회
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <TrendingUp className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            <span>공유당 유입 전환율</span>
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {totals.referralRatePerShare.toLocaleString('ko-KR')}%
          </div>
        </div>
      </div>

      {/* 채널별 공유 & 유입 성과 */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          <h2 className="text-base font-bold">채널별 공유 · 링크 유입 성과</h2>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {SHARE_CHANNELS.map((ch) => {
            const shares = summary.channels[ch] ?? 0;
            const refs = summary.referralChannels[ch] ?? 0;
            const sharePct = Math.round((shares / channelMax) * 100);
            const refPct = Math.round((refs / channelMax) * 100);

            return (
              <div
                key={ch}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{SHARE_CHANNEL_LABELS[ch]}</span>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    공유 {shares} · 유입 {refs}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-7 text-[10px] text-[var(--text-muted)]">공유</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div
                        className="h-full rounded-full bg-[var(--brand)] transition-all"
                        style={{ width: `${sharePct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-7 text-[10px] text-[var(--text-muted)]">유입</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <div
                        className="h-full rounded-full bg-[var(--positive)] transition-all"
                        style={{ width: `${refPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 아이템별 상세 랭킹 테이블 */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold">
            아이템별 좋아요 · 공유 · 유입 랭킹 ({filteredRows.length}건)
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1" role="group" aria-label="유형 필터">
              {(
                [
                  ['ALL', '전체'],
                  ['SERVICE', '구독 서비스'],
                  ['DISCOUNT', '할인 꿀팁'],
                  ['BLOG', '블로그 글'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setKindFilter(id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    kindFilter === id
                      ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                      : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMetric)}
              aria-label="랭킹 정렬 기준"
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold"
            >
              <option value="LIKES">좋아요순</option>
              <option value="SHARES">공유순</option>
              <option value="REFERRALS">유입순</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                <th className="py-2 pr-3">순위</th>
                <th className="py-2 pr-3">유형</th>
                <th className="py-2 pr-3">이름</th>
                <th className="py-2 pr-3 text-right">좋아요</th>
                <th className="py-2 pr-3 text-right">공유</th>
                <th className="py-2 pr-3 text-right">링크 유입</th>
                <th className="py-2 text-right">유입률</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, idx) => {
                const rate =
                  row.shares > 0
                    ? `${(Math.round((row.referrals / row.shares) * 1000) / 10).toLocaleString('ko-KR')}%`
                    : '-';
                return (
                  <tr
                    key={row.itemId}
                    className="border-b border-[var(--border)] last:border-0"
                  >
                    <td className="py-2.5 pr-3 tabular-nums font-bold text-[var(--text-muted)]">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="whitespace-nowrap rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                        {row.kindLabel}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 max-w-[320px]">
                      <div className="truncate font-semibold text-[var(--text-primary)]">
                        {row.title}
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {row.subLabel}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                      {row.likes.toLocaleString('ko-KR')}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums font-semibold text-[var(--brand)]">
                      {row.shares.toLocaleString('ko-KR')}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums font-semibold text-[var(--positive)]">
                      {row.referrals.toLocaleString('ko-KR')}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-[var(--text-secondary)]">
                      {rate}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
