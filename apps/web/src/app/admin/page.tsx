import type { Metadata } from 'next';
import { AdminConsoleClient } from '@/components/AdminConsoleClient';
import { Header } from '@/components/Header';
import { loadDashboardDataset } from '@/lib/dataLoader';

export const metadata: Metadata = {
  title: '관리자 콘솔 — 구독 두꺼비',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  const { catalog, batches, changes, promoQueue, blogPosts } =
    loadDashboardDataset();
  const latestBatch = batches[0];

  return (
    <div className="min-h-screen">
      <Header
        lastUpdatedAt={latestBatch?.finishedAt ?? catalog.updatedAt}
        batchStatus={latestBatch?.status ?? 'SUCCESS'}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <AdminConsoleClient
          catalog={catalog}
          batches={batches}
          changes={changes}
          initialQueue={promoQueue}
          blogPosts={blogPosts}
        />
      </main>
    </div>
  );
}
