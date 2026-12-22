'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import {
  buildTrackedShareUrl,
  SHARE_CHANNEL_LABELS,
  type ShareChannel,
  type SharePayload,
} from '@sub-toad/shared';
import { useEngagement } from './EngagementProvider';

interface ShareModalProps {
  payload: SharePayload | null;
  onClose: () => void;
}

// VoiceOver 반복 알림 방지용 마지막 상태 메시지 기억
let lastLiveMessage = '';

function legacyCopyText(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 폴백으로 진행
  }
  return legacyCopyText(text);
}

export function ShareModal({ payload, onClose }: ShareModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const messageId = useId();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { getStats, recordShare } = useEngagement();
  const [draftMessage, setDraftMessage] = useState('');
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [copiedChannel, setCopiedChannel] = useState<ShareChannel | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    setCanNativeShare(
      typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    );
  }, []);

  useEffect(() => {
    if (payload) {
      setDraftMessage(payload.message);
      setCopiedChannel(null);
      setStatusMessage('');
    }
  }, [payload]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (payload && !dialog.open) {
      dialog.showModal();
    } else if (!payload && dialog.open) {
      dialog.close();
    }
  }, [payload]);

  // Safari closedby 미지원 폴백 (pointerdown + pointerup 영역 체크)
  useEffect(() => {
    const dialog = dialogRef.current;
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
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const announce = (raw: string, channel: ShareChannel | null = null) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const msg = raw === lastLiveMessage ? `${raw}\u00A0` : raw;
    lastLiveMessage = msg;
    setCopiedChannel(channel);
    setStatusMessage(msg);
    timerRef.current = setTimeout(() => {
      setCopiedChannel(null);
      setStatusMessage('');
    }, 2400);
  };

  const stats = useMemo(
    () => (payload ? getStats(payload.itemId) : null),
    [payload, getStats],
  );

  const hashtagSuffix = useMemo(() => {
    if (!payload?.hashtags || payload.hashtags.length === 0) return '';
    return payload.hashtags.map((h) => `#${h.replace(/^#/, '')}`).join(' ');
  }, [payload]);

  const handleNativeShare = async () => {
    if (!payload || !canNativeShare) return;
    const trackedUrl = buildTrackedShareUrl(
      payload.url,
      payload.itemId,
      'native',
    );
    const shareText = hashtagSuffix
      ? `${draftMessage.trim()}\n\n${hashtagSuffix}`
      : draftMessage.trim();

    try {
      await navigator.share({
        title: payload.title,
        text: shareText,
        url: trackedUrl,
      });
      recordShare(payload.itemId, 'native');
      announce('기기 공유 시트를 열었습니다.', 'native');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      announce('기기 공유에 실패했습니다. 아래 복사 버튼을 이용해 주세요.');
    }
  };

  const handleCopyMessageAndLink = async () => {
    if (!payload) return;
    const trackedUrl = buildTrackedShareUrl(
      payload.url,
      payload.itemId,
      'kakao',
    );
    const fullText = [
      draftMessage.trim(),
      trackedUrl,
      hashtagSuffix,
    ]
      .filter(Boolean)
      .join('\n\n');

    const ok = await copyToClipboard(fullText);
    if (ok) {
      recordShare(payload.itemId, 'kakao');
      announce('메시지와 링크를 복사했어요. 카톡·메신저에 붙여넣어 보세요!', 'kakao');
    } else {
      announce('복사에 실패했습니다. 직접 선택해 복사해 주세요.');
    }
  };

  const handleCopyLinkOnly = async () => {
    if (!payload) return;
    const trackedUrl = buildTrackedShareUrl(payload.url, payload.itemId, 'copy');
    const ok = await copyToClipboard(trackedUrl);
    if (ok) {
      recordShare(payload.itemId, 'copy');
      announce('공유 링크를 복사했습니다.', 'copy');
    } else {
      announce('링크 복사에 실패했습니다.');
    }
  };

  const handleSocialPopup = (channel: 'x' | 'threads' | 'band') => {
    if (!payload) return;
    const trackedUrl = buildTrackedShareUrl(
      payload.url,
      payload.itemId,
      channel,
    );
    const messageBody = draftMessage.trim();
    const withTags = hashtagSuffix
      ? `${messageBody}\n\n${hashtagSuffix}`
      : messageBody;

    let intentUrl = '';
    if (channel === 'x') {
      intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        withTags,
      )}&url=${encodeURIComponent(trackedUrl)}`;
    } else if (channel === 'threads') {
      intentUrl = `https://www.threads.net/intent/post?text=${encodeURIComponent(
        `${withTags}\n${trackedUrl}`,
      )}`;
    } else {
      intentUrl = `https://band.us/plugin/share?body=${encodeURIComponent(
        `${withTags}\n${trackedUrl}`,
      )}&route=gudoktip.com`;
    }

    recordShare(payload.itemId, channel);
    window.open(intentUrl, '_blank', 'noopener,noreferrer');
    announce(`${SHARE_CHANNEL_LABELS[channel]} 공유 창을 열었습니다.`, channel);
  };

  const previewUrl = payload
    ? buildTrackedShareUrl(payload.url, payload.itemId, 'kakao')
    : '';

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="toad-dialog"
    >
      {payload && (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>구독 꿀팁 공유하기</span>
              </div>
              <h1
                id={titleId}
                className="mt-1 text-base font-bold leading-snug text-[var(--text-primary)]"
              >
                {payload.title}
              </h1>
              {stats && (
                <p className="mt-1 text-[11px] tabular-nums text-[var(--text-muted)]">
                  공유 {stats.shares.toLocaleString('ko-KR')}회 · 링크 유입{' '}
                  {stats.referrals.toLocaleString('ko-KR')}회 · 좋아요{' '}
                  {stats.likes.toLocaleString('ko-KR')}개
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="공유 창 닫기"
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={messageId}
                className="text-xs font-semibold text-[var(--text-secondary)]"
              >
                함께 보낼 메시지 (직접 수정 가능)
              </label>
              <button
                type="button"
                onClick={() => setDraftMessage(payload.message)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--brand)] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>기본 문구</span>
              </button>
            </div>
            <textarea
              id={messageId}
              rows={5}
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none"
            />
            <p className="truncate text-[11px] text-[var(--text-muted)]">
              첨부 링크: {previewUrl}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-xs font-bold text-[var(--brand-text)] transition hover:bg-[var(--brand-hover)] cursor-pointer"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>기기 공유 (카톡 · 문자 · 인스타 DM 등)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyMessageAndLink}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--brand)]/40 bg-[var(--brand-soft)] px-4 py-2.5 text-xs font-bold text-[var(--brand)] transition hover:opacity-90 cursor-pointer"
            >
              {copiedChannel === 'kakao' ? (
                <Check className="h-4 w-4 text-[var(--positive)]" aria-hidden="true" />
              ) : (
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {copiedChannel === 'kakao'
                  ? '메시지+링크 복사 완료!'
                  : '카톡·메신저용 메시지+링크 복사'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSocialPopup('x')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--brand)] cursor-pointer"
            >
              <span className="font-bold" aria-hidden="true">𝕏</span>
              <span>X 공유</span>
            </button>

            <button
              type="button"
              onClick={() => handleSocialPopup('threads')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--brand)] cursor-pointer"
            >
              <span className="font-bold" aria-hidden="true">@</span>
              <span>스레드 공유</span>
            </button>

            <button
              type="button"
              onClick={() => handleSocialPopup('band')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--brand)] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 text-[var(--positive)]" aria-hidden="true" />
              <span>네이버 밴드</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLinkOnly}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--brand)] cursor-pointer"
            >
              {copiedChannel === 'copy' ? (
                <Check className="h-3.5 w-3.5 text-[var(--positive)]" aria-hidden="true" />
              ) : (
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedChannel === 'copy' ? '링크 복사됨' : '링크만 복사'}</span>
            </button>
          </div>

          <div
            role="status"
            aria-live="polite"
            className={`min-h-[1.25rem] text-center text-xs font-semibold transition-opacity ${
              statusMessage
                ? 'text-[var(--positive)] opacity-100'
                : 'opacity-0'
            }`}
          >
            {statusMessage}
          </div>
        </div>
      )}
    </dialog>
  );
}
