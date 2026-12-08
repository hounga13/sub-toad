'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type ThemeScheme = 'light' | 'dark';

function getSystemScheme(): ThemeScheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function getEffectiveScheme(): ThemeScheme {
  if (typeof document === 'undefined') return 'light';
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (meta?.content === 'dark') return 'dark';
  if (meta?.content === 'light') return 'light';
  return getSystemScheme();
}

export function ThemeToggle() {
  const [rendered, setRendered] = useState<ThemeScheme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setRendered(getEffectiveScheme());

    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setRendered(getEffectiveScheme());
    mql.addEventListener('change', sync);

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'color-scheme') {
        const meta = document.querySelector<HTMLMetaElement>(
          'meta[name="color-scheme"]',
        );
        if (meta) {
          meta.content = e.newValue ?? 'light dark';
        }
        sync();
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mql.removeEventListener('change', sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const handleToggle = () => {
    const current = getEffectiveScheme();
    const target: ThemeScheme = current === 'dark' ? 'light' : 'dark';
    const system = getSystemScheme();

    try {
      if (target === system) {
        localStorage.removeItem('color-scheme');
      } else {
        localStorage.setItem('color-scheme', target);
      }
    } catch {
      // 사이트 데이터 차단 환경에서도 페이지 내 테마 전환은 동작하도록 유지
    }

    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="color-scheme"]',
    );
    if (meta) {
      meta.content = target === system ? 'light dark' : target;
    }
    setRendered(target);
  };

  const label =
    rendered === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
    >
      {mounted && rendered === 'dark' ? (
        <>
          <Sun className="h-3.5 w-3.5 text-[var(--warning)]" aria-hidden="true" />
          <span>라이트</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
          <span>다크</span>
        </>
      )}
    </button>
  );
}
