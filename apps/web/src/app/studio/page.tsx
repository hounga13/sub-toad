import { Header } from '@/components/Header';
import { ContentStudioClient } from '@/components/ContentStudioClient';
import { loadDashboardDataset } from '@/lib/dataLoader';

export default function StudioPage() {
  const { catalog, batches, promoQueue } = loadDashboardDataset();
  const latestBatch = batches[0];
  const draftCount = promoQueue.filter((i) => i.status === 'DRAFT').length;

  return (
    <div className="min-h-screen">
      <Header
        lastUpdatedAt={latestBatch?.finishedAt ?? catalog.updatedAt}
        batchStatus={latestBatch?.status ?? 'SUCCESS'}
        draftCount={draftCount}
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <ContentStudioClient initialQueue={promoQueue} />
      </main>
    </div>
  );
}
