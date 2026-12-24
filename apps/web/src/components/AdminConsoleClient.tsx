'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  GitCommitHorizontal,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  LINK_STATUS_LABELS,
  PROMO_CHANNEL_LABELS,
  validatePromoContent,
  type BlogPost,
  type Catalog,
  type ChangeEvent,
  type DailyUpdateBatch,
  type PromoChannel,
  type PromoContent,
  type PromoStatus,
} from '@sub-toad/shared';
import { AdminEngagementTab } from './AdminEngagementTab';
import { ToadMascot } from './ToadMascot';

interface AdminConsoleClientProps {
  catalog: Catalog;
  batches: DailyUpdateBatch[];
  changes: ChangeEvent[];
  initialQueue: PromoContent[];
  blogPosts?: BlogPost[];
}

// 기본 패스코드("toad-admin")의 SHA-256 hex 해시 (NEXT_PUBLIC_ADMIN_PASSCODE_HASH로 재정의 가능)
const DEFAULT_PASSCODE_HASH =
  '2f56f5d5a79573be617b249a3f8f8214bb57b45a7c0b7a4c2aa84dc505c5a75f';

const SESSION_AUTH_KEY = 'sub-toad-admin-auth-v1';
const SESSION_PAT_KEY = 'sub-toad-admin-pat-v1';
const SESSION_REPO_KEY = 'sub-toad-admin-repo-v1';
const LOCAL_QUEUE_KEY = 'sub-toad-admin-queue-v1';

const STATUS_LABELS: Record<PromoStatus, string> = {
  DRAFT: '검수 대기',
  APPROVED: '승인됨',
  PUBLISHED: '게시 완료',
  FAILED: '실패',
};

type AdminMainTab = 'PROMO' | 'OPERATIONS' | 'ENGAGEMENT';

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function AdminConsoleClient({
  catalog,
  batches,
  changes,
  initialQueue,
  blogPosts = [],
}: AdminConsoleClientProps) {
  const expectedHash =
    process.env.NEXT_PUBLIC_ADMIN_PASSCODE_HASH?.trim().toLowerCase() ||
    DEFAULT_PASSCODE_HASH;

  // 인증 & GitHub PAT 상태
  const [unlocked, setUnlocked] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [githubPat, setGithubPat] = useState('');
  const [githubRepo, setGithubRepo] = useState('hounga13/sub-toad');
  const [remoteBusy, setRemoteBusy] = useState(false);
  const [remoteFeedback, setRemoteFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // 관리자 메인 탭
  const [mainTab, setMainTab] = useState<AdminMainTab>('PROMO');
  const mainTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // 홍보글 상태 관리
  const [items, setItems] = useState<PromoContent[]>(initialQueue);
  const [channelFilter, setChannelFilter] = useState<PromoChannel | 'ALL'>(
    'ALL',
  );
  const [statusFilter, setStatusFilter] = useState<PromoStatus | 'ALL'>('ALL');
  const [selectedId, setSelectedId] = useState<string>(
    initialQueue[0]?.id ?? '',
  );
  const [blogPreviewMode, setBlogPreviewMode] = useState<'rendered' | 'markdown'>(
    'rendered',
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 삭제 확인 모달 (네이티브 <dialog>)
  const [deleteTarget, setDeleteTarget] = useState<PromoContent | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);

  // 초기 세션/로컬 편집 복원
  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_AUTH_KEY) === '1') {
        setUnlocked(true);
      }
      const savedPat = sessionStorage.getItem(SESSION_PAT_KEY);
      if (savedPat) setGithubPat(savedPat);
      const savedRepo = sessionStorage.getItem(SESSION_REPO_KEY);
      if (savedRepo) setGithubRepo(savedRepo);

      const savedQueue = localStorage.getItem(LOCAL_QUEUE_KEY);
      if (savedQueue) {
        const parsed = JSON.parse(savedQueue) as PromoContent[];
        if (Array.isArray(parsed)) {
          setItems(parsed);
          if (parsed[0]?.id) setSelectedId(parsed[0].id);
        }
      }
    } catch {
      // 스토리지 접근 제한 환경 무시
    }
  }, []);

  // 삭제 모달 open/close 동기화
  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deleteTarget && !dialog.open) {
      dialog.showModal();
    } else if (!deleteTarget && dialog.open) {
      dialog.close();
    }
  }, [deleteTarget]);

  // Safari closedby 폴백
  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [unlocked]);

  const saveQueueLocally = (next: PromoContent[]) => {
    setItems(next);
    try {
      localStorage.setItem(LOCAL_QUEUE_KEY, JSON.stringify(next));
    } catch {
      // 무시
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const input = passcodeInput.trim();
    if (!input) {
      setAuthError('패스코드를 입력해 주세요.');
      return;
    }

    try {
      const hash = await sha256Hex(input);
      // 빌드 환경에 따라 default 패스코드 'toad-admin' 해시 일치 확인
      const defaultLiteralHash = await sha256Hex('toad-admin');
      const targetHash =
        expectedHash === DEFAULT_PASSCODE_HASH
          ? defaultLiteralHash
          : expectedHash;

      if (hash !== targetHash) {
        setAuthError('패스코드가 일치하지 않습니다.');
        return;
      }

      sessionStorage.setItem(SESSION_AUTH_KEY, '1');
      if (githubPat.trim()) {
        sessionStorage.setItem(SESSION_PAT_KEY, githubPat.trim());
      }
      if (githubRepo.trim()) {
        sessionStorage.setItem(SESSION_REPO_KEY, githubRepo.trim());
      }
      setUnlocked(true);
      setPasscodeInput('');
    } catch {
      setAuthError('브라우저 암호화 검증 중 오류가 발생했습니다.');
    }
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(SESSION_AUTH_KEY);
      sessionStorage.removeItem(SESSION_PAT_KEY);
    } catch {
      // 무시
    }
    setGithubPat('');
    setUnlocked(false);
  };

  const handleSavePatSession = (pat: string, repo: string) => {
    setGithubPat(pat);
    setGithubRepo(repo);
    try {
      if (pat.trim()) sessionStorage.setItem(SESSION_PAT_KEY, pat.trim());
      else sessionStorage.removeItem(SESSION_PAT_KEY);
      if (repo.trim()) sessionStorage.setItem(SESSION_REPO_KEY, repo.trim());
    } catch {
      // 무시
    }
  };

  const updateItem = (
    id: string,
    patch: Partial<
      Pick<
        PromoContent,
        'title' | 'bodyMarkdown' | 'plainText' | 'status' | 'publishedAt'
      >
    >,
  ) => {
    const next = items.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    );
    saveQueueLocally(next);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const next = items.filter((i) => i.id !== deleteTarget.id);
    saveQueueLocally(next);
    if (selectedId === deleteTarget.id) {
      setSelectedId(next[0]?.id ?? '');
    }
    if (deleteDialogRef.current) {
      deleteDialogRef.current.returnValue = '';
    }
    setDeleteTarget(null);
  };

  const handleResetAllToBuildSnapshot = () => {
    saveQueueLocally(initialQueue);
    try {
      localStorage.removeItem(LOCAL_QUEUE_KEY);
    } catch {
      // 무시
    }
    setSelectedId(initialQueue[0]?.id ?? '');
    setRemoteFeedback({
      ok: true,
      message: '빌드 시점의 원본 큐 데이터로 복원했습니다.',
    });
  };

  // GitHub REST API: data/promo-queue.json 원격 커밋 저장
  const handleCommitQueueToGitHub = async () => {
    const token = githubPat.trim();
    const repo = githubRepo.trim();
    if (!token || !repo) {
      setRemoteFeedback({
        ok: false,
        message: '원격 커밋을 하려면 GitHub PAT와 저장소(owner/repo)를 입력해 주세요.',
      });
      return;
    }

    setRemoteBusy(true);
    setRemoteFeedback(null);

    try {
      const apiBase = `https://api.github.com/repos/${repo}/contents/data/promo-queue.json`;
      const getRes = await fetch(apiBase, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      });
      if (!getRes.ok) {
        throw new Error(`기존 파일 조회 실패 (HTTP ${getRes.status})`);
      }
      const meta = (await getRes.json()) as { sha: string };

      const contentStr = `${JSON.stringify(items, null, 2)}\n`;
      const putRes = await fetch(apiBase, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: 'chore(admin): 관리자 콘솔에서 홍보글 큐 상태·편집·삭제 반영',
          content: toBase64Utf8(contentStr),
          sha: meta.sha,
        }),
      });

      if (!putRes.ok) {
        const errBody = await putRes.text().catch(() => '');
        throw new Error(`커밋 실패 (HTTP ${putRes.status}): ${errBody.slice(0, 120)}`);
      }

      setRemoteFeedback({
        ok: true,
        message: 'GitHub 저장소(data/promo-queue.json)에 변경 사항을 커밋했습니다.',
      });
    } catch (err) {
      setRemoteFeedback({
        ok: false,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setRemoteBusy(false);
    }
  };

  // GitHub REST API: 워크플로 수동 실행
  const handleTriggerWorkflow = async (
    workflowFile: 'publish-approved.yml' | 'daily-refresh.yml',
    label: string,
  ) => {
    const token = githubPat.trim();
    const repo = githubRepo.trim();
    if (!token || !repo) {
      setRemoteFeedback({
        ok: false,
        message: '워크플로를 원격 실행하려면 GitHub PAT(Actions: Write)가 필요합니다.',
      });
      return;
    }

    setRemoteBusy(true);
    setRemoteFeedback(null);

    try {
      const url = `https://api.github.com/repos/${repo}/actions/workflows/${workflowFile}/dispatches`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ref: 'main' }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`실행 요청 실패 (HTTP ${res.status}): ${body.slice(0, 120)}`);
      }

      setRemoteFeedback({
        ok: true,
        message: `'${label}' 워크플로 실행을 요청했습니다. GitHub Actions에서 진행 상황을 확인하세요.`,
      });
    } catch (err) {
      setRemoteFeedback({
        ok: false,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setRemoteBusy(false);
    }
  };

  const statusCounts = useMemo(() => {
    return {
      DRAFT: items.filter((i) => i.status === 'DRAFT').length,
      APPROVED: items.filter((i) => i.status === 'APPROVED').length,
      PUBLISHED: items.filter((i) => i.status === 'PUBLISHED').length,
      FAILED: items.filter((i) => i.status === 'FAILED').length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (channelFilter !== 'ALL' && item.channel !== channelFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      return true;
    });
  }, [items, channelFilter, statusFilter]);

  const currentItem = useMemo(() => {
    return (
      filteredItems.find((i) => i.id === selectedId) ??
      filteredItems[0] ??
      null
    );
  }, [filteredItems, selectedId]);

  const liveGuardrail = useMemo(() => {
    if (!currentItem) return null;
    return validatePromoContent(
      {
        title: currentItem.title,
        plainText: currentItem.plainText,
        bodyMarkdown: currentItem.bodyMarkdown,
      },
      currentItem.facts,
    );
  }, [currentItem]);

  const linkInventory = useMemo(() => {
    const all = catalog.services.flatMap((service) =>
      service.discounts.map((offer) => ({
        serviceName: service.name,
        offer,
      })),
    );
    const rank = { BROKEN: 0, EXPIRING: 1, UNVERIFIED: 2, OK: 3 };
    return [...all].sort(
      (a, b) => rank[a.offer.linkStatus] - rank[b.offer.linkStatus],
    );
  }, [catalog.services]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // 무시
    }
  };

  // 네이버 스마트에디터 ONE에 표·굵게·링크 서식을 그대로 붙여넣기 위한 리치 HTML 복사
  const handleCopyRichHtmlForNaver = async (
    key: string,
    html: string,
    plainFallback: string,
  ) => {
    const styledHtml = `<div style="font-family:'Malgun Gothic','Apple SD Gothic Neo',sans-serif;line-height:1.7;color:#1f2937;">${html
      .replaceAll('<h2>', '<h2 style="font-size:18px;font-weight:700;margin:20px 0 8px;color:#0f766e;">')
      .replaceAll('<h3>', '<h3 style="font-size:16px;font-weight:700;margin:16px 0 6px;">')
      .replaceAll('<blockquote>', '<blockquote style="border-left:3px solid #0f766e;background:#f0fdf4;padding:10px 14px;margin:12px 0;border-radius:6px;">')
      .replaceAll('<table>', '<table style="border-collapse:collapse;width:100%;margin:12px 0;font-size:13px;">')
      .replaceAll('<th>', '<th style="border:1px solid #d1d5db;background:#f3f4f6;padding:6px 8px;text-align:left;">')
      .replaceAll('<td>', '<td style="border:1px solid #d1d5db;padding:6px 8px;">')}</div>`;

    try {
      if (
        typeof ClipboardItem !== 'undefined' &&
        navigator.clipboard?.write
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([styledHtml], { type: 'text/html' }),
            'text/plain': new Blob([plainFallback], { type: 'text/plain' }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(plainFallback);
      }
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      await handleCopy(key, plainFallback);
    }
  };

  const handleDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleMainTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const tabs: AdminMainTab[] = ['PROMO', 'OPERATIONS', 'ENGAGEMENT'];
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (idx + step + tabs.length) % tabs.length;
    setMainTab(tabs[nextIdx]!);
    mainTabRefs.current[nextIdx]?.focus();
  };

  // ================= 미인증 잠금 화면 =================
  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md py-12">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-5">
          <div className="flex flex-col items-center text-center">
            <ToadMascot variant="updating" size={92} />
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 py-0.5 text-xs font-semibold text-[var(--brand)]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              관리자 전용 영역
            </span>
            <h1 className="mt-2 text-xl font-bold text-[var(--text-primary)]">
              구독 두꺼비 관리자 콘솔
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              홍보글 게시·삭제 제어 및 일일 갱신 로그를 관리합니다.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3.5">
            <div>
              <label
                htmlFor="admin-passcode"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                관리자 패스코드
              </label>
              <input
                id="admin-passcode"
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="기본값: toad-admin (환경변수로 변경 가능)"
                autoFocus
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-pat-login"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                GitHub PAT (선택 · 원격 커밋 및 Actions 실행용)
              </label>
              <input
                id="admin-pat-login"
                type="password"
                value={githubPat}
                onChange={(e) => setGithubPat(e.target.value)}
                placeholder="ghp_... (세션 메모리만 유지)"
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>

            {authError && (
              <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--danger)]">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[var(--brand)] py-2.5 text-sm font-semibold text-[var(--brand-text)] transition hover:bg-[var(--brand-hover)] cursor-pointer"
            >
              잠금 해제
            </button>
          </form>

          <div className="border-t border-[var(--border)] pt-3 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--brand)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>대시보드로 돌아가기</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ================= 인증된 관리자 콘솔 =================
  return (
    <div className="space-y-6">
      {/* 상단 관리자 바 & GitHub 원격 제어 연동 */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ToadMascot variant="updating" size={56} className="shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                관리자 콘솔
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                홍보글 게시·상태·삭제 제어 및 일일 파이프라인 관측
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>공개 대시보드</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>잠금</span>
            </button>
          </div>
        </div>

        {/* GitHub 원격 연동 바 */}
        <div className="grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 lg:grid-cols-[1fr_auto]">
          <div className="flex flex-wrap items-center gap-2">
            <KeyRound
              className="h-4 w-4 shrink-0 text-[var(--brand)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={githubRepo}
              onChange={(e) => handleSavePatSession(githubPat, e.target.value)}
              aria-label="GitHub 저장소"
              placeholder="owner/repo"
              className="w-40 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
            />
            <input
              type="password"
              value={githubPat}
              onChange={(e) => handleSavePatSession(e.target.value, githubRepo)}
              aria-label="GitHub PAT"
              placeholder="GitHub PAT 입력 시 저장·발행 원격 실행 가능"
              className="min-w-[240px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={remoteBusy}
              onClick={handleCommitQueueToGitHub}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-text)] hover:bg-[var(--brand-hover)] disabled:opacity-50 cursor-pointer"
            >
              <GitCommitHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>변경분 GitHub 커밋</span>
            </button>

            <button
              type="button"
              disabled={remoteBusy}
              onClick={() =>
                handleTriggerWorkflow('publish-approved.yml', '승인글 발행')
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand)] disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-[var(--positive)]" aria-hidden="true" />
              <span>승인글 발행 실행</span>
            </button>

            <button
              type="button"
              disabled={remoteBusy}
              onClick={() =>
                handleTriggerWorkflow('daily-refresh.yml', '일일 데이터 갱신')
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand)] disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
              <span>일일 갱신 실행</span>
            </button>
          </div>
        </div>

        {remoteFeedback && (
          <div
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              remoteFeedback.ok
                ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                : 'bg-[var(--warning-soft)] text-[var(--warning)]'
            }`}
          >
            {remoteFeedback.message}
          </div>
        )}
      </section>

      {/* 관리자 메인 탭 */}
      <div
        role="tablist"
        aria-label="관리자 콘솔 섹션"
        className="flex border-b border-[var(--border)]"
      >
        <button
          ref={(el) => {
            mainTabRefs.current[0] = el;
          }}
          type="button"
          role="tab"
          id="admin-tab-promo"
          aria-selected={mainTab === 'PROMO'}
          tabIndex={mainTab === 'PROMO' ? 0 : -1}
          onClick={() => setMainTab('PROMO')}
          onKeyDown={(e) => handleMainTabKeyDown(e, 0)}
          className="toad-tab text-sm"
        >
          홍보글 게시 · 삭제 관리 ({items.length})
        </button>

        <button
          ref={(el) => {
            mainTabRefs.current[1] = el;
          }}
          type="button"
          role="tab"
          id="admin-tab-ops"
          aria-selected={mainTab === 'OPERATIONS'}
          tabIndex={mainTab === 'OPERATIONS' ? 0 : -1}
          onClick={() => setMainTab('OPERATIONS')}
          onKeyDown={(e) => handleMainTabKeyDown(e, 1)}
          className="toad-tab text-sm"
        >
          일일 갱신 · 링크 점검 · 변동 로그
        </button>

        <button
          ref={(el) => {
            mainTabRefs.current[2] = el;
          }}
          type="button"
          role="tab"
          id="admin-tab-engagement"
          aria-selected={mainTab === 'ENGAGEMENT'}
          tabIndex={mainTab === 'ENGAGEMENT' ? 0 : -1}
          onClick={() => setMainTab('ENGAGEMENT')}
          onKeyDown={(e) => handleMainTabKeyDown(e, 2)}
          className="toad-tab text-sm"
        >
          좋아요 · 공유 · 유입 통계
        </button>
      </div>

      {/* 탭 1: 홍보글 게시 · 삭제 관리 */}
      {mainTab === 'PROMO' ? (
        <div
          role="tabpanel"
          aria-labelledby="admin-tab-promo"
          className="space-y-5"
        >
          {/* 상태 요약 4카드 + 필터 */}
          <div className="grid gap-3 sm:grid-cols-4">
            {(Object.keys(STATUS_LABELS) as PromoStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() =>
                  setStatusFilter((prev) => (prev === st ? 'ALL' : st))
                }
                className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  statusFilter === st
                    ? 'border-[var(--brand)] bg-[var(--bg-surface)] ring-2 ring-[var(--brand)]/20'
                    : 'border-[var(--border)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="text-xs text-[var(--text-muted)]">
                  {STATUS_LABELS[st]} ({st})
                </div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                  {statusCounts[st]}건
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'BLOG', 'X', 'THREADS'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                    channelFilter === ch
                      ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                      : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {ch === 'ALL' ? '전체 채널' : PROMO_CHANNEL_LABELS[ch]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetAllToBuildSnapshot}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>원본 큐 복원</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleDownload(
                    'promo-queue.json',
                    `${JSON.stringify(items, null, 2)}\n`,
                    'application/json',
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>JSON 내보내기</span>
              </button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
            {/* 좌측 목록 */}
            <aside className="space-y-2">
              {filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-surface)] p-5 text-center text-xs text-[var(--text-muted)]">
                  표시할 홍보글이 없습니다.
                </div>
              ) : (
                filteredItems.map((item) => {
                  const active = currentItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                        active
                          ? 'border-[var(--brand)] bg-[var(--bg-surface)] ring-2 ring-[var(--brand)]/20'
                          : 'border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--brand)]">
                          {item.channel}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            item.status === 'PUBLISHED' ||
                            item.status === 'APPROVED'
                              ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                              : item.status === 'FAILED'
                                ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                                : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {STATUS_LABELS[item.status]}
                        </span>
                      </div>
                      <div className="mt-1 line-clamp-2 text-xs font-bold text-[var(--text-primary)]">
                        {item.title}
                      </div>
                      <div className="mt-1 text-[10px] tabular-nums text-[var(--text-muted)]">
                        {item.createdAt.slice(0, 10)}
                      </div>
                    </button>
                  );
                })
              )}
            </aside>

            {/* 우측 상세 제어 패널 */}
            {currentItem && (
              <div className="space-y-4">
                <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
                  {/* 게시 상태 & 삭제 제어 바 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(currentItem.id, { status: 'APPROVED' })
                        }
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          currentItem.status === 'APPROVED'
                            ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                            : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--brand)]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>승인 (APPROVED)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateItem(currentItem.id, {
                            status: 'PUBLISHED',
                            publishedAt: new Date().toISOString(),
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          currentItem.status === 'PUBLISHED'
                            ? 'bg-[var(--positive)] text-white'
                            : 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--positive)]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>게시 완료 처리</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateItem(currentItem.id, { status: 'DRAFT' })
                        }
                        className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
                      >
                        초안 복귀
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(currentItem)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--danger)]/40 px-3 py-1.5 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>삭제</span>
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-promo-title"
                      className="block text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      제목
                    </label>
                    <input
                      id="admin-promo-title"
                      type="text"
                      value={currentItem.title}
                      onChange={(e) =>
                        updateItem(currentItem.id, { title: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)]"
                    />
                  </div>

                  {currentItem.channel === 'BLOG' ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-1">
                          <button
                            type="button"
                            onClick={() => setBlogPreviewMode('rendered')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              blogPreviewMode === 'rendered'
                                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>HTML 미리보기</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setBlogPreviewMode('markdown')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              blogPreviewMode === 'markdown'
                                ? 'bg-[var(--brand)] text-[var(--brand-text)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Markdown 편집</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy('md', currentItem.bodyMarkdown)
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            {copiedKey === 'md' ? (
                              <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>MD 복사</span>
                          </button>
                          {currentItem.bodyHtml && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyRichHtmlForNaver(
                                    'naver-promo',
                                    currentItem.bodyHtml!,
                                    currentItem.plainText,
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-[var(--positive)]/50 bg-[var(--positive-soft)] px-3 py-1.5 text-xs font-bold text-[var(--positive)] cursor-pointer"
                              >
                                {copiedKey === 'naver-promo' ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {copiedKey === 'naver-promo'
                                    ? '복사됨!'
                                    : '네이버 에디터용 복사'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy('html', currentItem.bodyHtml!)
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                              >
                                {copiedKey === 'html' ? (
                                  <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                <span>HTML 복사</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {blogPreviewMode === 'rendered' && currentItem.bodyHtml ? (
                        <div
                          className="toad-prose rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-4 text-sm"
                          dangerouslySetInnerHTML={{
                            __html: currentItem.bodyHtml,
                          }}
                        />
                      ) : (
                        <textarea
                          rows={14}
                          value={currentItem.bodyMarkdown}
                          onChange={(e) =>
                            updateItem(currentItem.id, {
                              bodyMarkdown: e.target.value,
                              plainText: e.target.value,
                            })
                          }
                          aria-label="블로그 마크다운 본문"
                          className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-4 font-mono text-xs leading-relaxed"
                        />
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                        <span className="tabular-nums">
                          {currentItem.plainText.length}자
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy('sns', currentItem.plainText)
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1 text-xs font-semibold cursor-pointer"
                        >
                          {copiedKey === 'sns' ? (
                            <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>복사</span>
                        </button>
                      </div>
                      <textarea
                        rows={7}
                        value={currentItem.plainText}
                        onChange={(e) =>
                          updateItem(currentItem.id, {
                            plainText: e.target.value,
                            bodyMarkdown: e.target.value,
                          })
                        }
                        aria-label="SNS 본문"
                        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5 text-sm leading-relaxed"
                      />
                    </div>
                  )}
                </div>

                {/* 가드레일 & 근거 팩트 */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      {liveGuardrail?.passed ? (
                        <ShieldCheck
                          className="h-4 w-4 text-[var(--positive)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <ShieldAlert
                          className="h-4 w-4 text-[var(--danger)]"
                          aria-hidden="true"
                        />
                      )}
                      <span>가드레일 검증</span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {liveGuardrail?.passed
                        ? `통과 · 근거 ${liveGuardrail.checkedFactsCount}건 확인`
                        : `위반 ${liveGuardrail?.violations.length ?? 0}건`}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
                    <h3 className="text-sm font-bold">근거 팩트</h3>
                    <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto text-xs text-[var(--text-secondary)]">
                      {currentItem.facts.slice(0, 6).map((f, idx) => (
                        <li key={idx} className="flex justify-between gap-2">
                          <span className="truncate">
                            {f.serviceName} · {f.label}
                          </span>
                          <span className="shrink-0 tabular-nums font-semibold">
                            {f.numericValue ?? 'TEXT'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 자체 블로그 에버그린 가이드 → 네이버 블로그 30초 복사 */}
          {blogPosts.length > 0 && (
            <section className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    자체 블로그 글 → 네이버 블로그 빠른 복사 ({blogPosts.length}편)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    제목 · 서식 포함 본문(표·링크 유지) · 태그를 버튼 한 번으로 복사해 네이버 스마트에디터 ONE에 바로 붙여넣으세요.
                  </p>
                </div>
                <a
                  href="https://blog.naver.com/hounga12/postwrite"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--positive)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
                >
                  <span>네이버 글쓰기 열기</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="grid gap-2.5 md:grid-cols-2">
                {blogPosts.map((post) => {
                  const tagsLine = post.tags.join(' ');
                  const titleKey = `naver-title-${post.slug}`;
                  const bodyKey = `naver-body-${post.slug}`;
                  const tagKey = `naver-tags-${post.slug}`;

                  return (
                    <div
                      key={post.slug}
                      className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                          <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 font-semibold text-[var(--brand)]">
                            {post.category}
                          </span>
                          <span className="tabular-nums">
                            {post.updatedAt.slice(0, 10)}
                          </span>
                        </div>
                        <div className="mt-1.5 line-clamp-2 text-xs font-bold text-[var(--text-primary)]">
                          {post.title}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(titleKey, post.title)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          {copiedKey === titleKey ? (
                            <Check className="h-3 w-3 text-[var(--positive)]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedKey === titleKey ? '복사됨' : '제목'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyRichHtmlForNaver(
                              bodyKey,
                              post.bodyHtml,
                              post.bodyMarkdown,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--positive)]/45 bg-[var(--positive-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--positive)] cursor-pointer"
                        >
                          {copiedKey === bodyKey ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>
                            {copiedKey === bodyKey
                              ? '서식 복사됨!'
                              : '본문(서식 유지)'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(tagKey, tagsLine)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          {copiedKey === tagKey ? (
                            <Check className="h-3 w-3 text-[var(--positive)]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedKey === tagKey ? '복사됨' : '태그'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : mainTab === 'ENGAGEMENT' ? (
        <AdminEngagementTab catalog={catalog} blogPosts={blogPosts} />
      ) : (
        /* 탭 2: 일일 갱신 · 링크 점검 · 변동 로그 */
        <div
          role="tabpanel"
          aria-labelledby="admin-tab-ops"
          className="space-y-6"
        >
          {/* 배치 실행 이력 */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity
                  className="h-4 w-4 text-[var(--brand)]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold">일일 갱신 배치 로그</h2>
              </div>
              <a
                href={`https://github.com/${githubRepo}/actions`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline"
              >
                <span>GitHub Actions 보기</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                    <th className="py-2 pr-3">완료 시각 (KST)</th>
                    <th className="py-2 pr-3">상태</th>
                    <th className="py-2 pr-3">서비스/요금제</th>
                    <th className="py-2 pr-3">링크 점검</th>
                    <th className="py-2 pr-3">변동</th>
                    <th className="py-2">생성/발행</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr
                      key={b.id}
                      className="border-b border-[var(--border)] last:border-0"
                    >
                      <td className="py-2.5 pr-3 tabular-nums">
                        {b.finishedAt.slice(0, 16).replace('T', ' ')}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            b.status === 'SUCCESS'
                              ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                              : 'bg-[var(--warning-soft)] text-[var(--warning)]'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        {b.servicesChecked}종 / {b.plansChecked}개
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        정상 {b.linksOk} · 임박 {b.linksExpiring} · 이상{' '}
                        {b.linksBroken}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums font-semibold text-[var(--brand)]">
                        {b.changesDetected}건
                      </td>
                      <td className="py-2.5 tabular-nums">
                        {b.generatedContents}건 / {b.publishedContents}건
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 결합 플랫폼 크롤러 상태 */}
          {batches[0]?.scraperReports && batches[0].scraperReports.length > 0 && (
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h2 className="text-base font-bold">
                결합 플랫폼 크롤러 수집 상태
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                      <th className="py-2 pr-3">플랫폼</th>
                      <th className="py-2 pr-3">상태</th>
                      <th className="py-2 pr-3">가격 토큰</th>
                      <th className="py-2">비고</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches[0].scraperReports.map((sr) => (
                      <tr
                        key={sr.adapterId}
                        className="border-b border-[var(--border)] last:border-0"
                      >
                        <td className="py-2 pr-3 font-semibold">
                          {sr.platformName}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              sr.status === 'OK'
                                ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                                : sr.status === 'BLOCKED_OR_SPA' ||
                                    sr.status === 'SKIPPED'
                                  ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                                  : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                            }`}
                          >
                            {sr.status}
                          </span>
                        </td>
                        <td className="py-2 pr-3 tabular-nums">
                          {sr.detectedPriceCount}건
                        </td>
                        <td className="py-2 text-[var(--text-secondary)]">
                          {sr.note}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 링크 상태 및 변경 이력 */}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Link2
                  className="h-4 w-4 text-[var(--brand)]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold">
                  할인 링크 상태 ({linkInventory.length}건)
                </h2>
              </div>
              <ul className="max-h-72 space-y-2 overflow-y-auto text-xs">
                {linkInventory.map(({ serviceName, offer }) => (
                  <li
                    key={offer.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-elevated)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {serviceName} · {offer.title}
                      </div>
                      <div className="truncate text-[11px] text-[var(--text-muted)]">
                        {offer.url}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        offer.linkStatus === 'OK'
                          ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                          : offer.linkStatus === 'EXPIRING'
                            ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                            : offer.linkStatus === 'UNVERIFIED'
                              ? 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                              : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                      }`}
                    >
                      {LINK_STATUS_LABELS[offer.linkStatus]}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h2 className="text-base font-bold">
                감지된 변경 이벤트 ({changes.length}건)
              </h2>
              <ul className="max-h-72 space-y-2 overflow-y-auto text-xs">
                {changes.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-xl bg-[var(--bg-elevated)] px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{ev.serviceName}</span>
                      <span className="tabular-nums text-[10px] text-[var(--text-muted)]">
                        {ev.detectedAt.slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[var(--text-secondary)]">
                      {ev.summary}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* 홍보글 삭제 확인 네이티브 모달 (<dialog closedby="any">) */}
      <dialog
        ref={deleteDialogRef}
        closedby="any"
        aria-labelledby="delete-promo-dialog-title"
        onClose={() => {
          if (deleteDialogRef.current) deleteDialogRef.current.returnValue = '';
          setDeleteTarget(null);
        }}
        className="toad-dialog"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1
                id="delete-promo-dialog-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                이 홍보글을 삭제할까요?
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                {deleteTarget?.channel} · {deleteTarget?.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            aria-label="닫기"
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          현재 목록에서 즉시 제거됩니다. 원격 저장소까지 반영하려면 삭제 후
          상단의 <strong>변경분 GitHub 커밋</strong> 버튼을 눌러주세요.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <form method="dialog">
            <button
              type="submit"
              autoFocus
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
            >
              취소
            </button>
          </form>
          <button
            type="button"
            onClick={handleConfirmDelete}
            className="rounded-xl bg-[var(--danger)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            삭제 확인
          </button>
        </div>
      </dialog>
    </div>
  );
}
