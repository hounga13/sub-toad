import { z } from 'zod';
import {
  BlogPostSchema,
  CatalogSchema,
  FxRatesSchema,
  PromoContentSchema,
  type BlogPost,
  type Catalog,
  type FxRates,
  type PromoContent,
} from '@sub-toad/shared';
import {
  buildEvergreenBlogPosts,
  convertPromoToBlogPost,
  upsertBlogPosts,
} from '../content/blogArchive.ts';
import { writeSeoPublicFiles } from '../content/seoFiles.ts';
import { DEFAULT_FALLBACK_FX } from '../ingestion/fxConnector.ts';
import {
  dataPath,
  readJsonValidated,
  writeJsonAtomic,
} from '../storage/jsonStore.ts';

const BlogPostListSchema = z.array(BlogPostSchema);
const PromoQueueSchema = z.array(PromoContentSchema);

async function main() {
  const now = new Date();
  const catalogRes = readJsonValidated<Catalog>(
    dataPath('catalog.json'),
    CatalogSchema,
    { version: 1, updatedAt: now.toISOString(), services: [] },
  );
  const fxRes = readJsonValidated<FxRates>(
    dataPath('fx-rates.json'),
    FxRatesSchema,
    DEFAULT_FALLBACK_FX,
  );
  const existingPostsRes = readJsonValidated<BlogPost[]>(
    dataPath('blog-posts.json'),
    BlogPostListSchema,
    [],
  );
  const promoQueueRes = readJsonValidated<PromoContent[]>(
    dataPath('promo-queue.json'),
    PromoQueueSchema,
    [],
  );

  const evergreen = buildEvergreenBlogPosts(catalogRes.data, fxRes.data, now);
  const incoming: BlogPost[] = [...evergreen];

  // 초기 아카이브에 오늘의 구독 체크가 아직 없다면 가장 최신 BLOG 초안 1건을 함께 아카이브
  const hasDailyPost = existingPostsRes.data.some(
    (p) => p.category === 'DAILY_CHECK',
  );
  if (!hasDailyPost) {
    const latestBlogPromo = promoQueueRes.data.find(
      (p) => p.channel === 'BLOG' && p.guardrailReport.passed,
    );
    if (latestBlogPromo) {
      incoming.push(
        convertPromoToBlogPost(latestBlogPromo, catalogRes.data, now),
      );
    }
  }

  const merged = upsertBlogPosts(existingPostsRes.data, incoming);
  writeJsonAtomic(dataPath('blog-posts.json'), merged, BlogPostListSchema);
  writeSeoPublicFiles(catalogRes.data, merged, { now });

  console.log(
    `[구독 두꺼비] SEO & 블로그 생성 완료: 포스트 ${merged.length}편, sitemap.xml · rss.xml · robots.txt 갱신`,
  );
}

main().catch((err) => {
  console.error('[구독 두꺼비] SEO 생성 실패:', err);
  process.exit(1);
});
