import { Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { DailyUpdateBatch } from '@sub-toad/shared';

interface PipelineHealthPanelProps {
  batches: DailyUpdateBatch[];
}

export function PipelineHealthPanel({ batches }: PipelineHealthPanelProps) {
  const latest = batches[0];
  if (!latest) return null;

  return (
    <section
      aria-labelledby="pipeline-health-heading"
      className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          <h2
            id="pipeline-health-heading"
            className="text-base font-bold text-[var(--text-primary)]"
          >
            일일 자동 갱신 관측 로그 (GitHub Actions)
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold ${
            latest.status === 'SUCCESS'
              ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
              : 'bg-[var(--warning-soft)] text-[var(--warning)]'
          }`}
        >
          {latest.status === 'SUCCESS' ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {latest.status === 'SUCCESS'
            ? '정상 갱신 완료'
            : '부분 폴백(기존 정상 데이터 보존)'}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
          <div className="text-xs text-[var(--text-muted)]">점검 서비스/요금제</div>
          <div className="mt-1 text-base font-bold tabular-nums">
            {latest.servicesChecked}종 / {latest.plansChecked}개
          </div>
        </div>
        <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
          <div className="text-xs text-[var(--text-muted)]">링크 상태</div>
          <div className="mt-1 text-base font-bold tabular-nums">
            정상 {latest.linksOk} · 임박 {latest.linksExpiring} · 이상{' '}
            {latest.linksBroken}
          </div>
        </div>
        <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
          <div className="text-xs text-[var(--text-muted)]">변경 감지</div>
          <div className="mt-1 text-base font-bold tabular-nums text-[var(--brand)]">
            {latest.changesDetected}건
          </div>
        </div>
        <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
          <div className="text-xs text-[var(--text-muted)]">콘텐츠 생성/발행</div>
          <div className="mt-1 text-base font-bold tabular-nums">
            초안 {latest.generatedContents}건 · 발행 {latest.publishedContents}건
          </div>
        </div>
      </div>

      {latest.notes.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
          {latest.notes.map((note, idx) => (
            <li key={idx}>• {note}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
