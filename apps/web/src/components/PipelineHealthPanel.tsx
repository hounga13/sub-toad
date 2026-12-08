import { Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { DailyUpdateBatch } from '@sub-toad/shared';

interface PipelineHealthPanelProps {
  batches: DailyUpdateBatch[];
}

export function PipelineHealthPanel({ batches }: PipelineHealthPanelProps) {
  const latest = batches[0];
  if (!latest) return null;

  return (
    <details className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] px-5 py-3.5 text-xs">
      <summary className="flex flex-wrap items-center justify-between gap-2 cursor-pointer list-none">
        <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
          <Activity className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          <span>일일 자동 점검</span>
          <span className="text-[var(--text-muted)] font-normal tabular-nums">
            · 구독 {latest.servicesChecked}종 · 요금제 {latest.plansChecked}개 · 변동{' '}
            {latest.changesDetected}건
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            latest.status === 'SUCCESS'
              ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
              : 'bg-[var(--warning-soft)] text-[var(--warning)]'
          }`}
        >
          {latest.status === 'SUCCESS' ? (
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-3 w-3" aria-hidden="true" />
          )}
          {latest.status === 'SUCCESS' ? '정상' : '폴백 보존'}
        </span>
      </summary>

      <div className="mt-3 grid gap-2 border-t border-[var(--border)] pt-3 sm:grid-cols-3">
        <div className="rounded-xl bg-[var(--bg-elevated)] p-2.5 tabular-nums">
          링크 상태: 정상 {latest.linksOk} · 임박 {latest.linksExpiring} · 이상{' '}
          {latest.linksBroken}
        </div>
        <div className="rounded-xl bg-[var(--bg-elevated)] p-2.5 tabular-nums">
          홍보 초안: 생성 {latest.generatedContents}건 · 발행{' '}
          {latest.publishedContents}건
        </div>
        <div className="rounded-xl bg-[var(--bg-elevated)] p-2.5 tabular-nums">
          완료 시각: {latest.finishedAt.slice(0, 16).replace('T', ' ')} KST
        </div>
      </div>
    </details>
  );
}
