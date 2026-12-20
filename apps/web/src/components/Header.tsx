import Link from 'next/link';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { ToadMascot } from './ToadMascot';

interface HeaderProps {
  lastUpdatedAt: string;
  batchStatus?: 'SUCCESS' | 'PARTIAL_FALLBACK' | 'FAILED';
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
}: HeaderProps) {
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

        <div className="flex items-center gap-2">
          <Link
            href="/blog/"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            <span>블로그</span>
          </Link>
          <span
            className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[var(--text-secondary)]"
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
