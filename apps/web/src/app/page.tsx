import { Header } from '@/components/Header';
import { HeroSummary } from '@/components/HeroSummary';
import { SubscriptionExplorer } from '@/components/SubscriptionExplorer';
import { DiscountFeed } from '@/components/DiscountFeed';
import { PipelineHealthPanel } from '@/components/PipelineHealthPanel';
import { loadDashboardDataset } from '@/lib/dataLoader';

export default function HomePage() {
  const { catalog, fxRates, changes, batches, promoQueue } =
    loadDashboardDataset();
  const latestBatch = batches[0];
  const draftCount = promoQueue.filter((item) => item.status === 'DRAFT').length;

  return (
    <div className="min-h-screen">
      <Header
        lastUpdatedAt={latestBatch?.finishedAt ?? catalog.updatedAt}
        batchStatus={latestBatch?.status ?? 'SUCCESS'}
        draftCount={draftCount}
      />

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
        {/* 1. 첫 화면: 구독료 한눈에 보기 + 오늘의 핵심 변동 */}
        <HeroSummary
          catalog={catalog}
          fxRates={fxRates}
          changes={changes}
          draftCount={draftCount}
        />

        {/* 2. 이벤트 · 묶음 할인 · 실전 꿀팁 피드 (상단 우선 배치) */}
        <DiscountFeed catalog={catalog} />

        {/* 3. 전체 요금제 상세 비교 & 검색·정렬 */}
        <SubscriptionExplorer
          catalog={catalog}
          usdToKrw={fxRates.rates.KRW}
        />

        {/* 4. 일일 갱신 관측 로그 */}
        <PipelineHealthPanel batches={batches} />
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-6 text-center text-xs text-[var(--text-muted)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          구독 두꺼비 (Gudok Dukkeobi) · 모든 가격과 할인 정보는 공식 출처 및
          최종 확인 시각(last_verified_at)을 기준으로 제공됩니다.
        </div>
      </footer>
    </div>
  );
}
