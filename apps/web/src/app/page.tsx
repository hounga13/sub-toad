import { Header } from '@/components/Header';
import { HeroSummary } from '@/components/HeroSummary';
import { QuickPriceGrid } from '@/components/QuickPriceGrid';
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

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
        <HeroSummary
          catalog={catalog}
          changes={changes}
          draftCount={draftCount}
        />

        <QuickPriceGrid
          catalog={catalog}
          usdToKrw={fxRates.rates.KRW}
        />

        <DiscountFeed catalog={catalog} />

        <SubscriptionExplorer
          catalog={catalog}
          usdToKrw={fxRates.rates.KRW}
        />

        <PipelineHealthPanel batches={batches} />
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-5 text-center text-xs text-[var(--text-muted)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          구독 두꺼비 · 공식 요금표 확인 기준
        </div>
      </footer>
    </div>
  );
}
