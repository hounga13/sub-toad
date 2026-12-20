import { z } from 'zod';
import {
  BlogPostSchema,
  CatalogSchema,
  PromoContentSchema,
  type BlogPost,
  type Catalog,
  type PromoContent,
} from '@sub-toad/shared';
import {
  convertPromoToBlogPost,
  upsertBlogPosts,
} from '../content/blogArchive.ts';
import { writeSeoPublicFiles } from '../content/seoFiles.ts';
import { createPublisherRegistry, publishPromoItem } from '../publishers/registry.ts';
import {
  dataPath,
  formatKstIso,
  readJsonValidated,
  writeJsonAtomic,
} from '../storage/jsonStore.ts';

const PromoQueueSchema = z.array(PromoContentSchema);
const BlogPostListSchema = z.array(BlogPostSchema);

async function main() {
  const now = new Date();
  const siteUrl = (
    process.env.SITE_URL || 'https://gudoktip.com/'
  ).replace(/\/?$/, '/');

  const queueRes = readJsonValidated<PromoContent[]>(
    dataPath('promo-queue.json'),
    PromoQueueSchema,
    [],
  );

  if (!queueRes.loaded || queueRes.data.length === 0) {
    console.log('[구독 두꺼비] 발행 대기 중인 콘텐츠가 없습니다.');
    return;
  }

  const catalogRes = readJsonValidated<Catalog>(
    dataPath('catalog.json'),
    CatalogSchema,
    { version: 1, updatedAt: formatKstIso(now), services: [] },
  );
  const existingPostsRes = readJsonValidated<BlogPost[]>(
    dataPath('blog-posts.json'),
    BlogPostListSchema,
    [],
  );

  const registry = createPublisherRegistry();
  const newBlogPosts: BlogPost[] = [];
  let approvedCount = 0;
  let publishedCount = 0;

  const updated: PromoContent[] = [];
  for (const item of queueRes.data) {
    if (item.status !== 'APPROVED') {
      updated.push(item);
      continue;
    }
    approvedCount += 1;

    // BLOG 채널은 외부 Webhook이 미설정이어도 자체 블로그(/blog/)에 즉시 발행
    if (item.channel === 'BLOG') {
      const archived = convertPromoToBlogPost(item, catalogRes.data, now);
      newBlogPosts.push(archived);
      const selfUrl = `${siteUrl}blog/${archived.slug}/`;
      const blogAdapter = registry.get('BLOG');

      if (blogAdapter?.isConfigured()) {
        const next = await publishPromoItem(item, registry);
        updated.push({
          ...next,
          externalUrl: next.externalUrl ?? selfUrl,
        });
        if (next.status === 'PUBLISHED') publishedCount += 1;
      } else {
        updated.push({
          ...item,
          status: 'PUBLISHED',
          publishedAt: formatKstIso(now),
          externalUrl: selfUrl,
          errorMessage: undefined,
        });
        publishedCount += 1;
      }
      continue;
    }

    const next = await publishPromoItem(item, registry);
    if (next.status === 'PUBLISHED') {
      publishedCount += 1;
    }
    updated.push(next);
  }

  writeJsonAtomic(dataPath('promo-queue.json'), updated, PromoQueueSchema);

  if (newBlogPosts.length > 0) {
    const mergedPosts = upsertBlogPosts(existingPostsRes.data, newBlogPosts);
    writeJsonAtomic(
      dataPath('blog-posts.json'),
      mergedPosts,
      BlogPostListSchema,
    );
    writeSeoPublicFiles(catalogRes.data, mergedPosts, { siteUrl, now });
  }

  console.log(
    `[구독 두꺼비] 승인 콘텐츠 처리 완료: 대상 ${approvedCount}건 중 ${publishedCount}건 발행 완료`,
  );
}

main().catch((err) => {
  console.error('[구독 두꺼비] 승인 콘텐츠 발행 실패:', err);
  process.exit(1);
});
