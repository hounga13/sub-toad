import { z } from 'zod';
import {
  BlogPostSchema,
  CatalogSchema,
  ChangeEventSchema,
  DailyUpdateBatchSchema,
  FxRatesSchema,
  PriceSnapshotSchema,
  PromoContentSchema,
  type BlogPost,
  type Catalog,
  type ChangeEvent,
  type DailyUpdateBatch,
  type FxRates,
  type PriceSnapshot,
  type PromoContent,
  type PublishMode,
} from '@sub-toad/shared';
import {
  buildEvergreenBlogPosts,
  convertPromoToBlogPost,
  shouldAutoArchiveDailyBlog,
  upsertBlogPosts,
} from './content/blogArchive.ts';
import { writeSeoPublicFiles } from './content/seoFiles.ts';
import { RuleBasedTemplateGenerator } from './content/templateGenerator.ts';
import type { ContentGenerator } from './content/types.ts';
import { buildPriceSnapshot, computeCatalogDiff } from './diff/diffEngine.ts';
import { CuratedCatalogConnector } from './ingestion/curatedCatalogConnector.ts';
import { DEFAULT_FALLBACK_FX, LiveFxConnector } from './ingestion/fxConnector.ts';
import { checkCatalogLinks } from './ingestion/linkChecker.ts';
import {
  applyCrawledOverrides,
  runAllBundleScrapers,
} from './ingestion/scrapers/adapters.ts';
import { createPublisherRegistry, publishPromoItem } from './publishers/registry.ts';
import { shouldAutoPublish } from './publishers/types.ts';
import {
  dataPath,
  formatKstDate,
  formatKstIso,
  readJsonValidated,
  writeJsonAtomic,
} from './storage/jsonStore.ts';

const ChangeListSchema = z.array(ChangeEventSchema);
const BatchListSchema = z.array(DailyUpdateBatchSchema);
const PromoQueueSchema = z.array(PromoContentSchema);
const BlogPostListSchema = z.array(BlogPostSchema);

export interface RunDailyOptions {
  skipLinkCheck?: boolean;
  skipScrape?: boolean;
  offline?: boolean;
  publishMode?: PublishMode;
  generator?: ContentGenerator;
  now?: Date;
}

export async function runDailyRefresh(
  options: RunDailyOptions = {},
): Promise<{
  batch: DailyUpdateBatch;
  changes: ChangeEvent[];
  generated: PromoContent[];
}> {
  const now = options.now ?? new Date();
  const startedAt = formatKstIso(now);
  const dateStr = formatKstDate(now);
  const batchId = `batch-${dateStr}-${now.getTime().toString().slice(-4)}`;

  const publishMode: PublishMode =
    options.publishMode ??
    (process.env.PUBLISH_MODE === 'AUTO_PUBLISH' ? 'AUTO_PUBLISH' : 'DRAFT');
  const minEventsForAutoPublish = Number(
    process.env.AUTO_PUBLISH_MIN_EVENTS ?? '1',
  );

  // 1. 기존 정상 데이터 로드 (수집 실패 시 Fallback 보존용)
  const prevFx = readJsonValidated<FxRates>(
    dataPath('fx-rates.json'),
    FxRatesSchema,
    DEFAULT_FALLBACK_FX,
  );
  const prevCatalog = readJsonValidated<Catalog | null>(
    dataPath('catalog.json'),
    CatalogSchema,
    null,
  );
  const prevSnapshot = readJsonValidated<PriceSnapshot | null>(
    dataPath('snapshots', 'latest.json'),
    PriceSnapshotSchema,
    null,
  );
  const prevChanges = readJsonValidated<ChangeEvent[]>(
    dataPath('changes.json'),
    ChangeListSchema,
    [],
  );
  const prevBatches = readJsonValidated<DailyUpdateBatch[]>(
    dataPath('batches.json'),
    BatchListSchema,
    [],
  );
  const prevPromoQueue = readJsonValidated<PromoContent[]>(
    dataPath('promo-queue.json'),
    PromoQueueSchema,
    [],
  );
  const prevBlogPosts = readJsonValidated<BlogPost[]>(
    dataPath('blog-posts.json'),
    BlogPostListSchema,
    [],
  );

  const notes: string[] = [];

  // 2. 환율 및 구독 카탈로그 수집
  const fxConnector = new LiveFxConnector({ offline: options.offline });
  const fxRes = await fxConnector.fetch(prevFx.loaded ? prevFx.data : null);
  notes.push(fxRes.note);

  const catalogConnector = new CuratedCatalogConnector({
    offline: options.offline,
  });
  const catalogRes = await catalogConnector.fetch(prevCatalog.data);
  notes.push(catalogRes.note);

  const overridden = applyCrawledOverrides(catalogRes.data);
  if (overridden.appliedCount > 0) {
    notes.push(
      `crawled-overrides.json에서 ${overridden.appliedCount}개 요금제 가격을 병합했습니다.`,
    );
  }

  const scraperReports = await runAllBundleScrapers({
    offline: Boolean(options.offline || options.skipScrape),
    now,
  });
  const okScrapes = scraperReports.filter((r) => r.status === 'OK').length;
  notes.push(
    `결합 플랫폼 크롤러 ${scraperReports.length}개 실행 (정적 추출 성공 ${okScrapes}건, 나머지 기존 정상 데이터 보존).`,
  );

  // 3. 외부 링크 유효성 & 만료 임박 점검
  const skipLinks =
    options.skipLinkCheck ??
    (process.env.SKIP_LINK_CHECK === 'true' || Boolean(options.offline));

  const linkChecked = await checkCatalogLinks(overridden.catalog, {
    skipNetwork: skipLinks,
    now,
    prevCatalog: prevCatalog.data,
  });
  notes.push(
    skipLinks
      ? `링크 네트워크 검사를 생략하고 만료일 기준 ${linkChecked.summary.totalChecked}개 링크 상태를 점검했습니다.`
      : `링크 ${linkChecked.summary.totalChecked}건 점검 완료 (정상 ${linkChecked.summary.okCount}, 만료임박 ${linkChecked.summary.expiringCount}, 점검필요 ${linkChecked.summary.brokenCount}${linkChecked.summary.unverifiedCount > 0 ? `, 확인대기 ${linkChecked.summary.unverifiedCount}` : ''}).`,
  );

  // 4. 이전 스냅샷 대비 Diff 추출
  const changes = computeCatalogDiff(
    prevSnapshot.data,
    linkChecked.catalog,
    fxRes.data,
    batchId,
    now,
  );
  const nextSnapshot = buildPriceSnapshot(
    linkChecked.catalog,
    fxRes.data,
    now,
  );

  // 5. 홍보 콘텐츠 생성 (블로그 · X · 스레드) + 조건부 자동 발행
  const generator = options.generator ?? new RuleBasedTemplateGenerator();
  const generated = await generator.generate({
    batchId,
    catalog: linkChecked.catalog,
    fxRates: fxRes.data,
    changes,
    publishMode,
    now,
  });

  // 운영성 링크 장애/URL 변경만으로 홍보글이나 블로그가 중복 자동 발행되지 않도록 의미 있는 변동만 집계
  const meaningfulChanges = changes.filter(
    (c) => c.type !== 'LINK_BROKEN' && c.type !== 'LINK_CHANGED',
  );

  const registry = createPublisherRegistry();
  let publishedCount = 0;
  const processedGenerated: PromoContent[] = [];

  for (const item of generated) {
    const decision = shouldAutoPublish(item, meaningfulChanges.length, {
      publishMode,
      minEventsForAutoPublish,
    });
    if (decision.allow) {
      const resultItem = await publishPromoItem(item, registry);
      if (resultItem.status === 'PUBLISHED') publishedCount += 1;
      processedGenerated.push(resultItem);
    } else {
      processedGenerated.push(item);
    }
  }

  // 5-1. 자체 SEO 블로그(/blog/) 에버그린 동기화 및 조건부 일일 자동 발행
  const siteUrl = (
    process.env.SITE_URL || 'https://gudoktip.com/'
  ).replace(/\/?$/, '/');
  const incomingBlogPosts: BlogPost[] = buildEvergreenBlogPosts(
    linkChecked.catalog,
    fxRes.data,
    now,
    siteUrl,
  );

  const allowSelfBlogAuto = process.env.SELF_BLOG_AUTO_PUBLISH !== 'false';
  if (
    allowSelfBlogAuto &&
    shouldAutoArchiveDailyBlog(prevBlogPosts.data, meaningfulChanges.length, now)
  ) {
    const blogIdx = processedGenerated.findIndex(
      (item) => item.channel === 'BLOG' && item.guardrailReport.passed,
    );
    if (blogIdx >= 0) {
      const blogItem = processedGenerated[blogIdx]!;
      const archivedPost = convertPromoToBlogPost(
        blogItem,
        linkChecked.catalog,
        now,
      );
      incomingBlogPosts.push(archivedPost);
      const selfUrl = `${siteUrl}blog/${archivedPost.slug}/`;
      const wasAlreadyPublished = blogItem.status === 'PUBLISHED';
      processedGenerated[blogIdx] = {
        ...blogItem,
        externalUrl: blogItem.externalUrl ?? selfUrl,
        ...(wasAlreadyPublished
          ? {}
          : {
              status: 'PUBLISHED' as const,
              publishedAt: formatKstIso(now),
              errorMessage: undefined,
            }),
      };
      if (!wasAlreadyPublished) publishedCount += 1;
      notes.push(`자체 블로그(/blog/${archivedPost.slug}/) 자동 발행 완료.`);
    }
  }

  const mergedBlogPosts = upsertBlogPosts(prevBlogPosts.data, incomingBlogPosts);

  // 6. 배치 관측 로그 생성 및 JSON 저장소 원자적 반영
  const finishedAt = formatKstIso(new Date());
  const plansChecked = linkChecked.catalog.services.reduce(
    (sum, s) => sum + s.plans.length,
    0,
  );

  const batch: DailyUpdateBatch = {
    id: batchId,
    startedAt,
    finishedAt,
    status:
      fxRes.usedFallback || catalogRes.usedFallback
        ? 'PARTIAL_FALLBACK'
        : 'SUCCESS',
    usdToKrw: fxRes.data.rates.KRW,
    fxFallbackUsed: fxRes.usedFallback,
    catalogFallbackUsed: catalogRes.usedFallback,
    servicesChecked: linkChecked.catalog.services.length,
    plansChecked,
    discountsChecked: linkChecked.summary.totalChecked,
    linksOk: linkChecked.summary.okCount,
    linksExpiring: linkChecked.summary.expiringCount,
    linksBroken: linkChecked.summary.brokenCount,
    changesDetected: changes.length,
    generatedContents: processedGenerated.length,
    publishedContents: publishedCount,
    notes,
    scraperReports,
  };

  writeJsonAtomic(dataPath('fx-rates.json'), fxRes.data, FxRatesSchema);
  writeJsonAtomic(dataPath('catalog.json'), linkChecked.catalog, CatalogSchema);
  writeJsonAtomic(
    dataPath('snapshots', 'latest.json'),
    nextSnapshot,
    PriceSnapshotSchema,
  );
  writeJsonAtomic(
    dataPath('snapshots', 'history', `${dateStr}.json`),
    nextSnapshot,
    PriceSnapshotSchema,
  );

  const mergedChanges = [...changes, ...prevChanges.data].slice(0, 100);
  writeJsonAtomic(dataPath('changes.json'), mergedChanges, ChangeListSchema);

  const mergedBatches = [batch, ...prevBatches.data].slice(0, 30);
  writeJsonAtomic(dataPath('batches.json'), mergedBatches, BatchListSchema);

  const mergedQueue = [...processedGenerated, ...prevPromoQueue.data].slice(
    0,
    60,
  );
  writeJsonAtomic(
    dataPath('promo-queue.json'),
    mergedQueue,
    PromoQueueSchema,
  );
  writeJsonAtomic(
    dataPath('blog-posts.json'),
    mergedBlogPosts,
    BlogPostListSchema,
  );
  writeSeoPublicFiles(linkChecked.catalog, mergedBlogPosts, {
    siteUrl,
    now,
  });

  return { batch, changes, generated: processedGenerated };
}
