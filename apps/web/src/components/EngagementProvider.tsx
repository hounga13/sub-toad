'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  applyLikeDelta,
  applyReferralEvent,
  applyShareEvent,
  createEmptyEngagementSummary,
  getItemEngagement,
  parseShareReferralParams,
  type EngagementSummary,
  type ItemEngagement,
  type ShareChannel,
  type SharePayload,
} from '@sub-toad/shared';
import { ShareModal } from './ShareModal';

const SUMMARY_STORAGE_KEY = 'gudoktip-engagement-summary-v1';
const MY_LIKES_STORAGE_KEY = 'gudoktip-my-likes-v1';
const REF_SESSION_PREFIX = 'gudoktip-ref-v1:';

interface EngagementContextValue {
  summary: EngagementSummary;
  mode: 'remote' | 'local';
  isSynced: boolean;
  getStats: (itemId: string) => ItemEngagement;
  isLiked: (itemId: string) => boolean;
  toggleLike: (itemId: string) => void;
  recordShare: (itemId: string, channel: ShareChannel) => void;
  openShare: (payload: SharePayload) => void;
  refreshSummary: () => Promise<void>;
}

const EngagementContext = createContext<EngagementContextValue | null>(null);

function resolveApiBase(): string {
  return (
    process.env.NEXT_PUBLIC_ENGAGEMENT_API_URL ||
    process.env.NEXT_PUBLIC_VISITOR_API_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
}

function readStoredSummary(): EngagementSummary {
  try {
    const raw = window.localStorage.getItem(SUMMARY_STORAGE_KEY);
    if (!raw) return createEmptyEngagementSummary();
    const parsed = JSON.parse(raw) as Partial<EngagementSummary>;
    const empty = createEmptyEngagementSummary();
    return {
      items: parsed && typeof parsed.items === 'object' ? parsed.items : {},
      channels: { ...empty.channels, ...(parsed?.channels ?? {}) },
      referralChannels: {
        ...empty.referralChannels,
        ...(parsed?.referralChannels ?? {}),
      },
      updatedAt:
        typeof parsed?.updatedAt === 'string'
          ? parsed.updatedAt
          : empty.updatedAt,
    };
  } catch {
    return createEmptyEngagementSummary();
  }
}

function writeStoredSummary(summary: EngagementSummary): void {
  try {
    window.localStorage.setItem(SUMMARY_STORAGE_KEY, JSON.stringify(summary));
  } catch {
    // 저장 공간 제한 환경 무시
  }
}

function readStoredLikes(): string[] {
  try {
    const raw = window.localStorage.getItem(MY_LIKES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeStoredLikes(likes: Set<string>): void {
  try {
    window.localStorage.setItem(
      MY_LIKES_STORAGE_KEY,
      JSON.stringify([...likes]),
    );
  } catch {
    // 무시
  }
}

export function EngagementProvider({ children }: { children: ReactNode }) {
  const apiBase = useMemo(() => resolveApiBase(), []);
  const mode: 'remote' | 'local' = apiBase ? 'remote' : 'local';

  const [summary, setSummary] = useState<EngagementSummary>(() =>
    createEmptyEngagementSummary(),
  );
  const [likedSet, setLikedSet] = useState<Set<string>>(() => new Set());
  const [isSynced, setIsSynced] = useState(false);
  const [activeShare, setActiveShare] = useState<SharePayload | null>(null);
  const hydratedRef = useRef(false);
  const referralTrackedRef = useRef(false);

  const commitSummary = useCallback(
    (updater: (prev: EngagementSummary) => EngagementSummary) => {
      setSummary((prev) => {
        const next = updater(prev);
        writeStoredSummary(next);
        return next;
      });
    },
    [],
  );

  const refreshSummary = useCallback(async () => {
    if (!apiBase) return;
    try {
      const res = await fetch(`${apiBase}/engagement/summary`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<EngagementSummary>;
      if (data && typeof data.items === 'object') {
        const empty = createEmptyEngagementSummary();
        const normalized: EngagementSummary = {
          items: data.items,
          channels: { ...empty.channels, ...(data.channels ?? {}) },
          referralChannels: {
            ...empty.referralChannels,
            ...(data.referralChannels ?? {}),
          },
          updatedAt:
            typeof data.updatedAt === 'string'
              ? data.updatedAt
              : empty.updatedAt,
        };
        setSummary(normalized);
        writeStoredSummary(normalized);
      }
    } catch {
      // 원격 조회 실패 시 로컬 캐시 유지
    }
  }, [apiBase]);

  const recordReferral = useCallback(
    (itemId: string, channel: ShareChannel) => {
      commitSummary((prev) => applyReferralEvent(prev, itemId, channel));
      if (!apiBase) return;
      void fetch(`${apiBase}/engagement/referral`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, channel }),
        keepalive: true,
      })
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as { summary?: EngagementSummary };
          if (json.summary) {
            setSummary(json.summary);
            writeStoredSummary(json.summary);
          }
        })
        .catch(() => {
          // 오프라인·일시 실패 무시
        });
    },
    [apiBase, commitSummary],
  );

  // 초기 복원 + 원격 동기화
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const storedSummary = readStoredSummary();
    const storedLikes = new Set(readStoredLikes());
    setSummary(storedSummary);
    setLikedSet(storedLikes);

    if (apiBase) {
      void refreshSummary().finally(() => setIsSynced(true));
    } else {
      setIsSynced(true);
    }
  }, [apiBase, refreshSummary]);

  // 공유 링크 유입(sh_src=share&sh_item=...&sh_ch=...) 자동 추적
  useEffect(() => {
    if (referralTrackedRef.current) return;
    referralTrackedRef.current = true;

    const parsed = parseShareReferralParams(window.location.search);
    if (!parsed) return;

    const sessionKey = `${REF_SESSION_PREFIX}${parsed.itemId}:${parsed.channel}`;
    try {
      if (!window.sessionStorage.getItem(sessionKey)) {
        window.sessionStorage.setItem(sessionKey, '1');
        recordReferral(parsed.itemId, parsed.channel);
      }
    } catch {
      recordReferral(parsed.itemId, parsed.channel);
    }

    // URL에서 추적 파라미터 제거해 깔끔한 주소 유지
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('sh_src');
      cleanUrl.searchParams.delete('sh_item');
      cleanUrl.searchParams.delete('sh_ch');
      window.history.replaceState(
        window.history.state,
        '',
        `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`,
      );
    } catch {
      // 무시
    }
  }, [recordReferral]);

  const toggleLike = useCallback(
    (itemId: string) => {
      let delta: 1 | -1 = 1;
      setLikedSet((prev) => {
        const next = new Set(prev);
        if (next.has(itemId)) {
          next.delete(itemId);
          delta = -1;
        } else {
          next.add(itemId);
          delta = 1;
        }
        writeStoredLikes(next);
        return next;
      });

      commitSummary((prev) => applyLikeDelta(prev, itemId, delta));

      if (!apiBase) return;
      void fetch(`${apiBase}/engagement/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, delta }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as { summary?: EngagementSummary };
          if (json.summary) {
            setSummary(json.summary);
            writeStoredSummary(json.summary);
          }
        })
        .catch(() => {
          // 낙관적 상태 유지
        });
    },
    [apiBase, commitSummary],
  );

  const recordShare = useCallback(
    (itemId: string, channel: ShareChannel) => {
      commitSummary((prev) => applyShareEvent(prev, itemId, channel));

      if (!apiBase) return;
      void fetch(`${apiBase}/engagement/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, channel }),
        keepalive: true,
      })
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as { summary?: EngagementSummary };
          if (json.summary) {
            setSummary(json.summary);
            writeStoredSummary(json.summary);
          }
        })
        .catch(() => {
          // 낙관적 상태 유지
        });
    },
    [apiBase, commitSummary],
  );

  const getStats = useCallback(
    (itemId: string) => getItemEngagement(summary, itemId),
    [summary],
  );

  const isLiked = useCallback(
    (itemId: string) => likedSet.has(itemId),
    [likedSet],
  );

  const openShare = useCallback((payload: SharePayload) => {
    setActiveShare(payload);
  }, []);

  const closeShare = useCallback(() => {
    setActiveShare(null);
  }, []);

  const value = useMemo<EngagementContextValue>(
    () => ({
      summary,
      mode,
      isSynced,
      getStats,
      isLiked,
      toggleLike,
      recordShare,
      openShare,
      refreshSummary,
    }),
    [
      summary,
      mode,
      isSynced,
      getStats,
      isLiked,
      toggleLike,
      recordShare,
      openShare,
      refreshSummary,
    ],
  );

  return (
    <EngagementContext.Provider value={value}>
      {children}
      <ShareModal payload={activeShare} onClose={closeShare} />
    </EngagementContext.Provider>
  );
}

export function useEngagement(): EngagementContextValue {
  const ctx = useContext(EngagementContext);
  if (!ctx) {
    throw new Error('useEngagement must be used within EngagementProvider');
  }
  return ctx;
}
