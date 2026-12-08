import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { ServiceDetailClient } from '@/components/ServiceDetailClient';
import { loadDashboardDataset } from '@/lib/dataLoader';

export function generateStaticParams() {
  const { catalog } = loadDashboardDataset();
  return catalog.services.map((service) => ({
    slug: service.slug,
  }));
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { catalog, fxRates, changes, batches } = loadDashboardDataset();

  const service = catalog.services.find((s) => s.slug === slug);
  if (!service) {
    notFound();
  }

  const serviceChanges = changes.filter((c) => c.serviceId === service.id);
  const latestBatch = batches[0];
  const serviceNames = Object.fromEntries(
    catalog.services.map((s) => [s.id, s.name]),
  );

  return (
    <div className="min-h-screen">
      <Header
        lastUpdatedAt={latestBatch?.finishedAt ?? catalog.updatedAt}
        batchStatus={latestBatch?.status ?? 'SUCCESS'}
      />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <ServiceDetailClient
          service={service}
          usdToKrw={fxRates.rates.KRW}
          serviceChanges={serviceChanges}
          serviceNames={serviceNames}
        />
      </main>
    </div>
  );
}
