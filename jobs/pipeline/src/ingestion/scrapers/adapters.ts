import { z } from 'zod';
import type { Catalog, ScraperStatusEntry } from '@sub-toad/shared';
import { dataPath, readJsonValidated } from '../../storage/jsonStore.ts';
import { probePlatformHtml } from './htmlPriceProbe.ts';
import type { BundleScraperAdapter, ScraperContext } from './types.ts';

const CrawledOverridesSchema = z.object({
  updatedAt: z.string(),
  planPrices: z
    .array(
      z.object({
        planId: z.string(),
        price: z.number().nonnegative(),
        lastVerifiedAt: z.string(),
      }),
    )
    .default([]),
});

function createHtmlProbeAdapter(config: {
  adapterId: string;
  serviceId: string;
  platformName: string;
  targetUrl: string;
  watchKeywords: string[];
}): BundleScraperAdapter {
  return {
    ...config,
    async scrape(ctx: ScraperContext) {
      const report = await probePlatformHtml({
        adapterId: config.adapterId,
        platformName: config.platformName,
        targetUrl: config.targetUrl,
        watchKeywords: config.watchKeywords,
        offline: ctx.offline,
        now: ctx.now,
      });
      return { report };
    },
  };
}

/**
 * 6대 구독 결합·공유 할인 플랫폼 크롤러 어댑터 레지스트리
 */
export const BUNDLE_SCRAPER_ADAPTERS: BundleScraperAdapter[] = [
  createHtmlProbeAdapter({
    adapterId: 'uplus-udok-scraper',
    serviceId: 'uplus-udok',
    platformName: 'LG U+ 유독',
    targetUrl: 'https://www.lguplus.com/pogg/main',
    watchKeywords: ['유독', '유튜브', '넷플릭스', '디즈니', '티빙', '구글 AI', '우수AI', '프로모션', '특가'],
  }),
  createHtmlProbeAdapter({
    adapterId: 'skt-t-universe-scraper',
    serviceId: 'skt-t-universe',
    platformName: 'SKT T 우주',
    targetUrl: 'https://m.sktuniverse.co.kr/',
    watchKeywords: ['T 우주', '우주패스', 'SKT', '유튜브', '구글 AI', '웨이브', '넷플릭스', '프로모션', '특가'],
  }),
  createHtmlProbeAdapter({
    adapterId: 'kt-subscribe-scraper',
    serviceId: 'kt-subscribe',
    platformName: 'KT 구독',
    targetUrl: 'https://product.kt.com/wDic/simple/ottMain.do',
    watchKeywords: ['KT 구독', '티빙', '디즈니', '밀리', '유튜브', '넷플릭스', '초이스', 'AI', '프로모션', '특가'],
  }),
  createHtmlProbeAdapter({
    adapterId: 'apple-one-scraper',
    serviceId: 'apple-one',
    platformName: 'Apple One',
    targetUrl: 'https://www.apple.com/kr/apple-one/',
    watchKeywords: ['Apple One', 'Apple Music', 'iCloud', '14,900', '20,900'],
  }),
  createHtmlProbeAdapter({
    adapterId: 'pickle-plus-scraper',
    serviceId: 'pickle-plus',
    platformName: '피클플러스',
    targetUrl: 'https://pickle.plus/',
    watchKeywords: ['피클플러스', '넷플릭스', '티빙', '디즈니', '웨이브'],
  }),
  createHtmlProbeAdapter({
    adapterId: 'linkid-scraper',
    serviceId: 'linkid',
    platformName: '링키드',
    targetUrl: 'https://linkid.pw/',
    watchKeywords: ['링키드', '넷플릭스', '티빙', '디즈니', '웨이브'],
  }),
];

/**
 * data/crawled-overrides.json(선택적 헤드리스 Playwright/외부 크롤링 결과)이 있으면
 * 카탈로그 요금제 가격에 안전하게 병합합니다.
 */
export function applyCrawledOverrides(catalog: Catalog): {
  catalog: Catalog;
  appliedCount: number;
} {
  const overrideRes = readJsonValidated(
    dataPath('crawled-overrides.json'),
    CrawledOverridesSchema,
    { updatedAt: '', planPrices: [] },
  );

  if (!overrideRes.loaded || overrideRes.data.planPrices.length === 0) {
    return { catalog, appliedCount: 0 };
  }

  const patchMap = new Map(
    overrideRes.data.planPrices.map((p) => [p.planId, p]),
  );
  let appliedCount = 0;

  const nextServices = catalog.services.map((service) => ({
    ...service,
    plans: service.plans.map((plan) => {
      const patch = patchMap.get(plan.id);
      if (!patch) return plan;
      appliedCount += 1;
      return {
        ...plan,
        price: patch.price,
        lastVerifiedAt: patch.lastVerifiedAt,
      };
    }),
  }));

  return {
    catalog: { ...catalog, services: nextServices },
    appliedCount,
  };
}

export async function runAllBundleScrapers(options: {
  offline?: boolean;
  now?: Date;
} = {}): Promise<ScraperStatusEntry[]> {
  const ctx: ScraperContext = {
    offline: Boolean(options.offline),
    now: options.now ?? new Date(),
  };

  const results = await Promise.all(
    BUNDLE_SCRAPER_ADAPTERS.map((adapter) => adapter.scrape(ctx)),
  );
  return results.map((r) => r.report);
}
