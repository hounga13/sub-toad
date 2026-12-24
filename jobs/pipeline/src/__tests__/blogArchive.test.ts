import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Catalog, FxRates } from '@sub-toad/shared';
import {
  buildEvergreenBlogPosts,
  shouldAutoArchiveDailyBlog,
  upsertBlogPosts,
} from '../content/blogArchive.ts';
import {
  buildRobotsTxt,
  buildRssXml,
  buildSitemapXml,
} from '../content/seoFiles.ts';
import { buildCuratedServices } from '../ingestion/curatedCatalogConnector.ts';

function createFixture() {
  const now = new Date('2026-12-20T07:00:00+09:00');
  const fx: FxRates = {
    base: 'USD',
    rates: { KRW: 1400 },
    source: 'test',
    fetchedAt: '2026-12-20T07:00:00+09:00',
    isFallback: false,
  };
  const catalog: Catalog = {
    version: 1,
    updatedAt: '2026-12-20T07:00:00+09:00',
    services: buildCuratedServices('2026-12-20T07:00:00+09:00'),
  };
  return { now, fx, catalog };
}

describe('blogArchive & seoFiles', () => {
  it('buildEvergreenBlogPosts는 8편의 유효한 SEO 가이드를 생성하고 gudoktip.com 링크를 포함한다', () => {
    const { catalog, fx, now } = createFixture();
    const posts = buildEvergreenBlogPosts(catalog, fx, now, 'https://gudoktip.com/');

    assert.equal(posts.length, 8);
    assert.deepEqual(
      posts.map((p) => p.slug),
      [
        'ott-bundle-discount-guide',
        'ai-subscription-price-savings',
        'student-subscription-discounts',
        'youtube-premium-cheapest-guide',
        'udok-vs-tuniverse-vs-kt',
        'netflix-naver-membership-guide',
        'ott-annual-discount-comparison',
        'music-streaming-price-comparison',
      ],
    );
    for (const post of posts) {
      assert.ok(post.bodyMarkdown.includes('https://gudoktip.com/'));
      assert.ok(post.bodyHtml.includes('<table>'));
      assert.ok(!post.bodyHtml.includes('<h1>'));
    }
  });

  it('upsertBlogPosts는 동일 slug 중복을 방지하고 기존 publishedAt을 유지한다', () => {
    const { catalog, fx, now } = createFixture();
    const initial = buildEvergreenBlogPosts(catalog, fx, now, 'https://gudoktip.com/');
    const first = initial[0]!;

    const updatedFirst = {
      ...first,
      title: '수정된 제목',
      publishedAt: '2026-12-21T07:00:00+09:00',
      updatedAt: '2026-12-21T07:00:00+09:00',
    };

    const merged = upsertBlogPosts(initial, [updatedFirst]);
    assert.equal(merged.length, 8);
    const saved = merged.find((p) => p.slug === first.slug)!;
    assert.equal(saved.title, '수정된 제목');
    assert.equal(saved.publishedAt, first.publishedAt);
    assert.equal(saved.updatedAt, '2026-12-21T07:00:00+09:00');

    assert.equal(shouldAutoArchiveDailyBlog(merged, 0, now), true);
  });

  it('sitemap.xml, rss.xml, robots.txt는 /admin/을 제외하고 /blog/ 및 /services/를 출력한다', () => {
    const { catalog, fx, now } = createFixture();
    const posts = buildEvergreenBlogPosts(catalog, fx, now, 'https://gudoktip.com/');

    const robots = buildRobotsTxt('https://gudoktip.com/');
    assert.ok(robots.includes('Disallow: /admin/'));
    assert.ok(robots.includes('Sitemap: https://gudoktip.com/sitemap.xml'));

    const sitemap = buildSitemapXml(catalog, posts, 'https://gudoktip.com/');
    assert.ok(sitemap.includes('<loc>https://gudoktip.com/</loc>'));
    assert.ok(sitemap.includes('<loc>https://gudoktip.com/blog/</loc>'));
    assert.ok(sitemap.includes('<loc>https://gudoktip.com/services/netflix/</loc>'));
    assert.ok(
      sitemap.includes('<loc>https://gudoktip.com/blog/ott-bundle-discount-guide/</loc>'),
    );
    assert.ok(!sitemap.includes('/admin/'));

    const rss = buildRssXml(posts, 'https://gudoktip.com/', now);
    assert.ok(rss.includes('<rss version="2.0"'));
    assert.ok(rss.includes('https://gudoktip.com/rss.xml'));
    assert.ok(
      rss.includes('https://gudoktip.com/blog/ai-subscription-price-savings/'),
    );
    assert.ok(!rss.includes('/admin/'));
  });
});
