'use client';

import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import {
  getKstDateKey,
  parseVisitorBadgeSvg,
  type VisitorStats,
} from '@/lib/visitorStats';

interface VisitorCounterBannerProps {
  variant?: 'banner' | 'compact';
  className?: string;
}

const STORAGE_KEY = 'gudoktip-visitor-stats-v1';
const DEFAULT_BADGE_ENDPOINT =
  'https://api.visitorbadge.io/api/combined?path=https%3A%2F%2Fgudoktip.com';

// React StrictMode 이중 마운트 및 같은 로드 내 중복 네트워크 호출 방지
let inflightPromise: Promise<VisitorStats | null> | null = null;

function readCachedStats(): VisitorStats | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VisitorStats>;
    if (
      typeof parsed.today === 'number' &&
      typeof parsed.total === 'number' &&
      typeof parsed.date === 'string'
    ) {
      return {
        today: parsed.today,
        total: parsed.total,
        date: parsed.date,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedStats(stats: VisitorStats): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // 저장 공간 제한 환경 무시
  }
}

async function fetchVisitorStats(): Promise<VisitorStats | null> {
  const todayKey = getKstDateKey();
  const cached = readCachedStats();
  const alreadyCountedToday = cached?.date === todayKey;
  const customApi = (process.env.NEXT_PUBLIC_VISITOR_API_URL ?? '')
    .trim()
    .replace(/\/$/, '');

  // 경우 A: 자체 Cloudflare Worker 연동
  if (customApi) {
    try {
      const endpoint = alreadyCountedToday
        ? `${customApi}/stats`
        : `${customApi}/hit`;
      const res = await fetch(endpoint, {
        method: alreadyCountedToday ? 'GET' : 'POST',
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { today?: number; total?: number };
      if (typeof json.today === 'number' && typeof json.total === 'number') {
        const next: VisitorStats = {
          today: Math.max(0, Math.round(json.today)),
          total: Math.max(0, Math.round(json.total)),
          date: todayKey,
        };
        writeCachedStats(next);
        return next;
      }
    } catch {
      return cached;
    }
  }

  // 경우 B: 기본 Zero-Setup 모드 (api.visitorbadge.io)
  if (alreadyCountedToday && cached) {
    return cached;
  }

  try {
    const res = await fetch(DEFAULT_BADGE_ENDPOINT, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const svgText = await res.text();
    const parsed = parseVisitorBadgeSvg(svgText);
    if (!parsed) throw new Error('Invalid badge SVG');

    const next: VisitorStats = {
      today: parsed.today,
      total: parsed.total,
      date: todayKey,
    };
    writeCachedStats(next);
    return next;
  } catch {
    return cached;
  }
}

function getSharedStatsPromise(): Promise<VisitorStats | null> {
  if (!inflightPromise) {
    inflightPromise = fetchVisitorStats();
  }
  return inflightPromise;
}

export function VisitorCounterBanner({
  variant = 'banner',
  className = '',
}: VisitorCounterBannerProps) {
  const [stats, setStats] = useState<VisitorStats | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const cached = readCachedStats();
    if (cached) {
      setStats(cached);
    }

    getSharedStatsPromise().then((result) => {
      if (!active) return;
      if (result) {
        setStats(result);
      }
      setLoaded(true);
    });

    return () => {
      active = false;
    };
  }, []);

  const todayText = stats
    ? `${stats.today.toLocaleString('ko-KR')}명`
    : loaded
      ? '집계 중'
      : '···';
  const totalText = stats
    ? `${stats.total.toLocaleString('ko-KR')}명`
    : loaded
      ? '집계 중'
      : '···';

  if (variant === 'compact') {
    return (
      <aside
        aria-label="방문자 통계"
        className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-[var(--brand)]/30 bg-[var(--brand-soft)]/45 px-4 py-2.5 text-xs text-[var(--text-primary)] ${className}`}
      >
        <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[var(--positive)] motion-safe:animate-pulse" aria-hidden="true" />
        <Users className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" aria-hidden="true" />
        <p className="leading-relaxed">
          오늘{' '}
          <strong className="font-bold tabular-nums text-[var(--positive)]">
            {todayText}
          </strong>{' '}
          · 누적{' '}
          <strong className="font-bold tabular-nums text-[var(--brand)]">
            {totalText}
          </strong>
          이 구독 두꺼비에서 알뜰한 구독생활 꿀팁을 받아갔어요.
        </p>
      </aside>
    );
  }

  return (
    <section
      aria-label="실시간 방문자 통계"
      className={`rounded-2xl border border-[var(--brand)]/35 bg-gradient-to-r from-[var(--brand-soft)] via-[var(--bg-surface)] to-[var(--positive-soft)]/70 px-4 py-3.5 shadow-xs sm:px-5 ${className}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 sm:items-center">
          <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0 sm:mt-0" aria-hidden="true">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[var(--positive)] motion-safe:animate-pulse" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)] sm:text-[15px]">
              <Users className="h-4 w-4 shrink-0 text-[var(--brand)]" aria-hidden="true" />
              <span>오늘도 알뜰한 구독생활 꿀팁을 받아갔어요</span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              구독 두꺼비와 함께 고정비를 점검한 방문자
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center sm:gap-2.5">
          <div className="flex flex-col rounded-xl border border-[var(--positive)]/25 bg-[var(--bg-surface)]/90 px-3.5 py-2 text-center sm:min-w-[110px]">
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">
              오늘
            </span>
            <span className="text-base font-extrabold tabular-nums text-[var(--positive)] sm:text-lg">
              {todayText}
            </span>
          </div>

          <div className="flex flex-col rounded-xl border border-[var(--brand)]/25 bg-[var(--bg-surface)]/90 px-3.5 py-2 text-center sm:min-w-[120px]">
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">
              누적
            </span>
            <span className="text-base font-extrabold tabular-nums text-[var(--brand)] sm:text-lg">
              {totalText}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
