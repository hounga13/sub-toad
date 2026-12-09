import { z } from 'zod';
import {
  CatalogSchema,
  ChangeEventSchema,
  DailyUpdateBatchSchema,
  FxRatesSchema,
  PriceSnapshotSchema,
  PromoContentSchema,
  type PriceSnapshot,
} from '@sub-toad/shared';
import { RuleBasedTemplateGenerator } from '../content/templateGenerator.ts';
import { buildPriceSnapshot, computeCatalogDiff } from '../diff/diffEngine.ts';
import { buildCuratedServices } from '../ingestion/curatedCatalogConnector.ts';
import { checkCatalogLinks } from '../ingestion/linkChecker.ts';
import { dataPath, writeJsonAtomic } from '../storage/jsonStore.ts';

async function seed() {
  const now = new Date('2026-12-08T07:00:00+09:00');
  const verifiedAt = '2026-12-08T07:00:00+09:00';
  const batchId = 'batch-2026-12-08-seed';

  const fxRates = FxRatesSchema.parse({
    base: 'USD',
    rates: { KRW: 1420 },
    source: 'https://open.er-api.com/v6/latest/USD',
    fetchedAt: verifiedAt,
    isFallback: false,
  });

  const rawCatalog = CatalogSchema.parse({
    version: 1,
    updatedAt: verifiedAt,
    services: buildCuratedServices(verifiedAt),
  });

  const { catalog, summary } = await checkCatalogLinks(rawCatalog, {
    skipNetwork: true,
    now,
  });

  // 전일(2026-12-07) 기준 스냅샷 생성: 오늘의 변동 이력이 자연스럽게 보이도록 일부 전일 가격/할인 차이 구성
  const todaySnapshot = buildPriceSnapshot(catalog, fxRates, now);
  const yesterdaySnapshot: PriceSnapshot = PriceSnapshotSchema.parse({
    date: '2026-12-07',
    capturedAt: '2026-12-07T07:00:00+09:00',
    usdToKrw: 1405,
    plans: todaySnapshot.plans.map((p) => {
      // 예시: 티빙 스탠다드 월간 전일 대비 소폭 변동, ChatGPT Plus 환율 차이
      if (p.planId === 'tving-standard-monthly') {
        return {
          ...p,
          price: 12900,
          monthlyEquivalentKrw: 12900,
        };
      }
      return p;
    }),
    discounts: todaySnapshot.discounts.filter(
      // 넷플릭스 네이버 멤버십 결합 혜택이 오늘 신규로 포착된 시나리오
      (d) => d.discountId !== 'netflix-naver-plus',
    ),
  });

  const changes = computeCatalogDiff(
    yesterdaySnapshot,
    catalog,
    fxRates,
    batchId,
    now,
  );

  const generator = new RuleBasedTemplateGenerator();
  const promos = await generator.generate({
    batchId,
    catalog,
    fxRates,
    changes,
    publishMode: 'DRAFT',
    now,
  });

  const batch = DailyUpdateBatchSchema.parse({
    id: batchId,
    startedAt: '2026-12-08T07:00:00+09:00',
    finishedAt: '2026-12-08T07:00:12+09:00',
    status: 'SUCCESS',
    usdToKrw: fxRates.rates.KRW,
    fxFallbackUsed: false,
    catalogFallbackUsed: false,
    servicesChecked: catalog.services.length,
    plansChecked: todaySnapshot.plans.length,
    discountsChecked: summary.totalChecked,
    linksOk: summary.okCount,
    linksExpiring: summary.expiringCount,
    linksBroken: summary.brokenCount,
    changesDetected: changes.length,
    generatedContents: promos.length,
    publishedContents: 0,
    notes: [
      '초기 시드 데이터 생성 완료 (구독 서비스 12종, 전일 스냅샷 대비 변경 감지 반영)',
      `만료 임박 혜택 ${summary.expiringCount}건 자동 감지`,
    ],
  });

  writeJsonAtomic(dataPath('fx-rates.json'), fxRates, FxRatesSchema);
  writeJsonAtomic(dataPath('catalog.json'), catalog, CatalogSchema);
  writeJsonAtomic(
    dataPath('snapshots', 'history', '2026-12-07.json'),
    yesterdaySnapshot,
    PriceSnapshotSchema,
  );
  writeJsonAtomic(
    dataPath('snapshots', 'history', '2026-12-08.json'),
    todaySnapshot,
    PriceSnapshotSchema,
  );
  writeJsonAtomic(
    dataPath('snapshots', 'latest.json'),
    todaySnapshot,
    PriceSnapshotSchema,
  );
  writeJsonAtomic(
    dataPath('changes.json'),
    changes,
    z.array(ChangeEventSchema),
  );
  writeJsonAtomic(
    dataPath('batches.json'),
    [batch],
    z.array(DailyUpdateBatchSchema),
  );
  writeJsonAtomic(
    dataPath('promo-queue.json'),
    promos,
    z.array(PromoContentSchema),
  );

  console.log(
    `[구독 두꺼비] 시드 생성 완료: 서비스 ${catalog.services.length}개, 요금제 ${todaySnapshot.plans.length}개, 변경감지 ${changes.length}건, 홍보 초안 ${promos.length}건`,
  );
}

seed().catch((err) => {
  console.error('[구독 두꺼비] 시드 생성 실패:', err);
  process.exit(1);
});
