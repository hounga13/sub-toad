'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileCode2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  PROMO_CHANNEL_LABELS,
  validatePromoContent,
  type PromoChannel,
  type PromoContent,
  type PromoStatus,
} from '@sub-toad/shared';
import { ToadMascot } from './ToadMascot';

interface ContentStudioClientProps {
  initialQueue: PromoContent[];
}

const CHANNELS: PromoChannel[] = ['BLOG', 'X', 'THREADS'];

const STATUS_LABELS: Record<PromoStatus, string> = {
  DRAFT: '검수 대기 (DRAFT)',
  APPROVED: '승인 완료 (발행 대기)',
  PUBLISHED: '발행 완료',
  FAILED: '발행 실패',
};

const STORAGE_KEY = 'sub-toad-studio-edits-v1';

export function ContentStudioClient({
  initialQueue,
}: ContentStudioClientProps) {
  const [activeChannel, setActiveChannel] = useState<PromoChannel>('BLOG');
  const [statusFilter, setStatusFilter] = useState<PromoStatus | 'ALL'>('ALL');
  const [items, setItems] = useState<PromoContent[]>(initialQueue);
  const [selectedId, setSelectedId] = useState<string>(
    initialQueue.find((i) => i.channel === 'BLOG')?.id ??
      initialQueue[0]?.id ??
      '',
  );
  const [blogPreviewMode, setBlogPreviewMode] = useState<'rendered' | 'markdown'>(
    'rendered',
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // 브라우저 로컬 편집 내용 복원
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const patchMap = JSON.parse(saved) as Record<
        string,
        Partial<Pick<PromoContent, 'title' | 'bodyMarkdown' | 'plainText' | 'status'>>
      >;
      setItems((prev) =>
        prev.map((item) => {
          const patch = patchMap[item.id];
          return patch ? { ...item, ...patch } : item;
        }),
      );
    } catch {
      // localStorage 접근 불가 환경 무시
    }
  }, []);

  const persistEdit = (
    id: string,
    patch: Partial<Pick<PromoContent, 'title' | 'bodyMarkdown' | 'plainText' | 'status'>>,
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const map = saved ? (JSON.parse(saved) as Record<string, unknown>) : {};
      map[id] = { ...(map[id] as object | undefined), ...patch };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch {
      // 무시
    }
  };

  const resetEdits = (id: string) => {
    const original = initialQueue.find((i) => i.id === id);
    if (!original) return;
    setItems((prev) => prev.map((i) => (i.id === id ? original : i)));
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const map = JSON.parse(saved) as Record<string, unknown>;
        delete map[id];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
      }
    } catch {
      // 무시
    }
  };

  const channelItems = useMemo(() => {
    return items.filter((item) => {
      if (item.channel !== activeChannel) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      return true;
    });
  }, [items, activeChannel, statusFilter]);

  const currentItem = useMemo(() => {
    return (
      channelItems.find((i) => i.id === selectedId) ?? channelItems[0] ?? null
    );
  }, [channelItems, selectedId]);

  // 실시간 편집 기준 가드레일 재평가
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

  const handleSelectChannel = (ch: PromoChannel) => {
    setActiveChannel(ch);
    const first = items.find(
      (i) => i.channel === ch && (statusFilter === 'ALL' || i.status === statusFilter),
    );
    if (first) setSelectedId(first.id);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % CHANNELS.length
        : (idx - 1 + CHANNELS.length) % CHANNELS.length;
    const nextChannel = CHANNELS[nextIdx]!;
    handleSelectChannel(nextChannel);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // clipboard API 제한 시 무시
    }
  };

  const handleDownloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* 스튜디오 헤더 */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center gap-4">
          <ToadMascot variant="updating" size={88} className="shrink-0" />
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>팩트 기반 · 과장 광고 방지 가드레일 적용</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
              콘텐츠 스튜디오 (블로그 · X · 스레드)
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              일일 갱신 사실 데이터(facts)만 근거로 생성된 초안을 검수·수정하고
              복사하거나 발행 대기(APPROVED)로 전환하세요.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            handleDownloadFile(
              'promo-queue.json',
              `${JSON.stringify(items, null, 2)}\n`,
              'application/json',
            )
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand)] cursor-pointer"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>promo-queue.json 내보내기</span>
        </button>
      </section>

      {/* 채널 탭 (Modern Web Guidance: role="tablist" + border-block-end 밑줄 + 화살표 내비게이션) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)]">
        <div
          role="tablist"
          aria-label="홍보 콘텐츠 채널 선택"
          className="flex overflow-x-auto"
        >
          {CHANNELS.map((ch, idx) => {
            const selected = activeChannel === ch;
            const count = items.filter((i) => i.channel === ch).length;
            return (
              <button
                key={ch}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${ch}`}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => handleSelectChannel(ch)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className="toad-tab inline-flex items-center gap-2 text-sm"
              >
                <span>{PROMO_CHANNEL_LABELS[ch]}</span>
                <span className="rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--text-secondary)]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pb-2">
          <label
            htmlFor="studio-status-filter"
            className="text-xs font-semibold text-[var(--text-muted)]"
          >
            상태:
          </label>
          <select
            id="studio-status-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as PromoStatus | 'ALL')
            }
            className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
          >
            <option value="ALL">전체 상태</option>
            <option value="DRAFT">검수 대기 (DRAFT)</option>
            <option value="APPROVED">승인됨 (APPROVED)</option>
            <option value="PUBLISHED">발행 완료</option>
            <option value="FAILED">실패</option>
          </select>
        </div>
      </div>

      {/* 본문 영역 */}
      <div
        role="tabpanel"
        aria-labelledby={`tab-${activeChannel}`}
        className="grid gap-6 lg:grid-cols-[260px_1fr]"
      >
        {/* 좌측 초안 목록 */}
        <aside className="space-y-2">
          <h2 className="text-xs font-bold text-[var(--text-muted)] uppercase">
            생성된 초안 목록 ({channelItems.length})
          </h2>
          {channelItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-surface)] p-4 text-xs text-[var(--text-muted)]">
              선택한 조건의 초안이 없습니다.
            </div>
          ) : (
            channelItems.map((item) => {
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
                    <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                      {item.createdAt.slice(0, 10)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        item.status === 'PUBLISHED' || item.status === 'APPROVED'
                          ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                          : item.status === 'FAILED'
                            ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                            : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <div className="mt-1.5 line-clamp-2 text-sm font-bold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* 우측 에디터 & 미리보기 & 팩트 검증 패널 */}
        {currentItem && (
          <div className="space-y-5">
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
              {/* 상단 액션 바 */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div>
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    상태: {STATUS_LABELS[currentItem.status]} · 발행 모드:{' '}
                    {currentItem.publishMode}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => resetEdits(currentItem.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>원본 복원</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      persistEdit(currentItem.id, {
                        status:
                          currentItem.status === 'APPROVED'
                            ? 'DRAFT'
                            : 'APPROVED',
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      currentItem.status === 'APPROVED'
                        ? 'bg-[var(--positive)] text-white'
                        : 'bg-[var(--brand)] text-[var(--brand-text)] hover:bg-[var(--brand-hover)]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {currentItem.status === 'APPROVED'
                        ? '승인됨 (클릭 시 DRAFT 복귀)'
                        : '승인 (APPROVED) 처리'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 제목 편집 */}
              <div>
                <label
                  htmlFor="promo-title-input"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  제목
                </label>
                <input
                  id="promo-title-input"
                  type="text"
                  value={currentItem.title}
                  onChange={(e) =>
                    persistEdit(currentItem.id, { title: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)]"
                />
              </div>

              {/* 블로그 미리보기 토글 및 본문 */}
              {currentItem.channel === 'BLOG' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-1">
                      <button
                        type="button"
                        onClick={() => setBlogPreviewMode('rendered')}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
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
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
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
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--brand)] cursor-pointer"
                      >
                        {copiedKey === 'md' ? (
                          <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>Markdown 복사</span>
                      </button>
                      {currentItem.bodyHtml && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy('html', currentItem.bodyHtml!)
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--brand)] cursor-pointer"
                        >
                          {copiedKey === 'html' ? (
                            <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>HTML 복사</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadFile(
                            `${currentItem.id}.md`,
                            currentItem.bodyMarkdown,
                            'text/markdown',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--brand)] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>.md 저장</span>
                      </button>
                    </div>
                  </div>

                  {blogPreviewMode === 'rendered' && currentItem.bodyHtml ? (
                    <div
                      className="toad-prose rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-5 text-sm"
                      dangerouslySetInnerHTML={{ __html: currentItem.bodyHtml }}
                    />
                  ) : (
                    <textarea
                      rows={16}
                      value={currentItem.bodyMarkdown}
                      onChange={(e) =>
                        persistEdit(currentItem.id, {
                          bodyMarkdown: e.target.value,
                          plainText: e.target.value,
                        })
                      }
                      aria-label="블로그 마크다운 본문"
                      className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      게시글 본문 (
                      <span className="tabular-nums">
                        {currentItem.plainText.length}
                      </span>
                      자 ·{' '}
                      {currentItem.channel === 'X'
                        ? '권장 280자'
                        : '권장 500자'}
                      )
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('sns', currentItem.plainText)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--brand)] cursor-pointer"
                    >
                      {copiedKey === 'sns' ? (
                        <Check className="h-3.5 w-3.5 text-[var(--positive)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>SNS 문구 복사</span>
                    </button>
                  </div>

                  <textarea
                    rows={8}
                    value={currentItem.plainText}
                    onChange={(e) =>
                      persistEdit(currentItem.id, {
                        plainText: e.target.value,
                        bodyMarkdown: e.target.value,
                      })
                    }
                    aria-label="SNS 게시물 본문"
                    className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-canvas)] p-4 text-sm leading-relaxed text-[var(--text-primary)]"
                  />
                </div>
              )}

              {/* 해시태그 */}
              <div className="flex flex-wrap gap-1.5">
                {currentItem.hashtags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* 가드레일 검증 결과 & 근거 팩트 패널 */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-center gap-2">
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
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    과장 방지 · 팩트 가드레일 검증
                  </h3>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {liveGuardrail?.passed
                    ? `금칙어 위반 0건 · 근거 팩트 ${liveGuardrail.checkedFactsCount}건 검증 통과`
                    : `위반 ${liveGuardrail?.violations.length ?? 0}건이 감지되었습니다.`}
                </p>
                {liveGuardrail && liveGuardrail.violations.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-[var(--danger)]">
                    {liveGuardrail.violations.map((v, i) => (
                      <li key={i}>• {v}</li>
                    ))}
                  </ul>
                )}
                {liveGuardrail && liveGuardrail.warnings.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-[var(--warning)]">
                    {liveGuardrail.warnings.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  초안 생성에 사용된 공식 근거 데이터 (Facts)
                </h3>
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs text-[var(--text-secondary)]">
                  {currentItem.facts.slice(0, 8).map((fact, idx) => (
                    <li key={idx} className="flex justify-between gap-2">
                      <span>
                        <strong>{fact.serviceName}</strong> · {fact.label}
                      </span>
                      <span className="shrink-0 tabular-nums font-semibold text-[var(--text-primary)]">
                        {fact.numericValue !== undefined
                          ? fact.unit === 'KRW'
                            ? `${fact.numericValue.toLocaleString('ko-KR')}원`
                            : fact.unit === 'PERCENT'
                              ? `${fact.numericValue}%`
                              : fact.numericValue
                          : '텍스트'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
