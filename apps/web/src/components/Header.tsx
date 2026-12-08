'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CheckCircle2, FileEdit, LayoutGrid } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { ToadMascot } from './ToadMascot';

interface HeaderProps {
  lastUpdatedAt: string;
  batchStatus?: 'SUCCESS' | 'PARTIAL_FALLBACK' | 'FAILED';
  draftCount?: number;
}

function formatKoreanTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Seoul',
  }).format(date);
}

export function Header({
  lastUpdatedAt,
  batchStatus = 'SUCCESS',
  draftCount = 0,
}: HeaderProps) {
  const pathname = usePathname();
  const isStudio = pathname?.includes('/studio');

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl pr-2 transition hover:opacity-90"
          >
            <ToadMascot size={40} variant="default" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  구독 두꺼비
                </span>
                <span className="hidden rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand)] sm:inline-block">
                  Gudok Dukkeobi
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                새는 구독료를 막아주는 매일 07:00 KST 가격·할인 점검
              </p>
            </div>
          </Link>
        </div>

        <nav
          aria-label="주요 메뉴"
          className="flex items-center gap-2 sm:gap-3"
        >
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              !isStudio
                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            <span>대시보드</span>
          </Link>

          <Link
            href="/studio/"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              isStudio
                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            <FileEdit className="h-4 w-4" aria-hidden="true" />
            <span>콘텐츠 스튜디오</span>
            {draftCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  isStudio
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--brand-soft)] text-[var(--brand)]'
                }`}
              >
                {draftCount}
              </span>
            )}
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <div
            className="hidden items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-secondary)] lg:inline-flex"
            title={`최근 갱신 시각: ${lastUpdatedAt}`}
          >
            <CheckCircle2
              className={`h-3.5 w-3.5 ${
                batchStatus === 'SUCCESS'
                  ? 'text-[var(--positive)]'
                  : 'text-[var(--warning)]'
              }`}
              aria-hidden="true"
            />
            <span className="tabular-nums">
              {formatKoreanTime(lastUpdatedAt)} 확인
            </span>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
