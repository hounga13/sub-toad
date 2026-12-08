'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { isSafeExternalUrl, type LinkStatus } from '@sub-toad/shared';

interface PendingLink {
  title: string;
  url: string;
  status: LinkStatus;
  serviceName: string;
}

interface SafeExternalLinkButtonProps {
  url: string;
  title: string;
  serviceName: string;
  status: LinkStatus;
  isAffiliate?: boolean;
  label?: string;
  className?: string;
}

export function SafeExternalLinkButton({
  url,
  title,
  serviceName,
  status,
  isAffiliate = false,
  label = '공식/할인 안내',
  className = '',
}: SafeExternalLinkButtonProps) {
  const [pending, setPending] = useState<PendingLink | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pending && !dialog.open) {
      dialog.showModal();
    } else if (!pending && dialog.open) {
      dialog.close();
    }
  }, [pending]);

  // Safari 등 closedby="any" 미지원 브라우저용 light-dismiss 폴백 (Modern Web Guidance 준수)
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
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!isSafeExternalUrl(url)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--danger-soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--danger)]">
        안전하지 않은 링크 차단됨
      </span>
    );
  }

  const needsConfirm = status === 'EXPIRING' || status === 'BROKEN';

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (needsConfirm) {
      e.preventDefault();
      setPending({ title, url, status, serviceName });
    }
  };

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    setPending(null);
  };

  return (
    <>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--brand)] hover:text-[var(--brand)] ${className}`}
      >
        <span>{isAffiliate ? '제휴 링크' : label}</span>
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>

      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="safe-link-dialog-title"
        onClose={handleClose}
        className="toad-dialog"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--warning-soft)] text-[var(--warning)]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1
                id="safe-link-dialog-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                {pending?.status === 'BROKEN'
                  ? '링크 접속 이상이 감지된 페이지입니다'
                  : '만료가 임박한 혜택 안내 페이지입니다'}
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                {pending?.serviceName} · {pending?.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="닫기"
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          {pending?.status === 'BROKEN' ? (
            <p>
              일일 점검에서 해당 URL의 응답 오류가 확인되었습니다. 외부 사이트
              개편 또는 프로모션 종료로 페이지가 이동되었을 수 있습니다.
            </p>
          ) : (
            <p>
              이 할인 혜택은 7일 이내 종료 예정입니다. 이동 후 프로모션 기간과
              결제 조건을 한 번 더 확인해 주세요.
            </p>
          )}
          <p className="mt-2 break-all font-mono text-[11px] text-[var(--text-muted)]">
            {pending?.url}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <form method="dialog">
            <button
              type="submit"
              autoFocus
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] cursor-pointer"
            >
              돌아가기
            </button>
          </form>
          {pending && (
            <a
              href={pending.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:bg-[var(--brand-hover)]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>확인하고 이동</span>
            </a>
          )}
        </div>
      </dialog>
    </>
  );
}
