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

function formatShortKoreanDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(5, 10);
  const parts = new Intl.DateTimeFormat('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Seoul',
  }).formatToParts(date);
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  return `${m}.${d}`;
}

export function Header({
  lastUpdatedAt,
  batchStatus = 'SUCCESS',
  draftCount = 0,
}: HeaderProps) {
  const pathname = usePathname();
  const isStudio = pathname?.includes('/studio');

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-xl transition hover:opacity-90"
        >
          <ToadMascot size={32} variant="default" />
          <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">
            구독 두꺼비
          </span>
        </Link>

        <nav aria-label="주요 메뉴" className="flex items-center gap-1.5">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
              !isStudio
                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>대시보드</span>
          </Link>

          <Link
            href="/studio/"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
              isStudio
                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
            <span>스튜디오</span>
            {draftCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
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

        <div className="flex items-center gap-2">
          <span
            className="hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[var(--text-secondary)] sm:inline-flex"
            title={`최근 확인: ${lastUpdatedAt}`}
          >
            <CheckCircle2
              className={`h-3 w-3 ${
                batchStatus === 'SUCCESS'
                  ? 'text-[var(--positive)]'
                  : 'text-[var(--warning)]'
              }`}
              aria-hidden="true"
            />
            {formatShortKoreanDate(lastUpdatedAt)} 확인
          </span>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
