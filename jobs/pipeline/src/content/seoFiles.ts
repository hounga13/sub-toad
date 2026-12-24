import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BlogPost, Catalog } from '@sub-toad/shared';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function normalizeSiteUrl(raw?: string): string {
  const url = (raw || process.env.SITE_URL || 'https://gudoktip.com/').trim();
  return url.endsWith('/') ? url : `${url}/`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function toIsoDate(iso?: string): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return new Date().toISOString().slice(0, 10);
  return new Date(parsed).toISOString().slice(0, 10);
}

function toRfc822(iso?: string, fallback: Date = new Date()): string {
  const parsed = iso ? Date.parse(iso) : NaN;
  const date = Number.isNaN(parsed) ? fallback : new Date(parsed);
  return date.toUTCString();
}

export function resolveWebPublicDir(): string {
  if (process.env.SUB_TOAD_PUBLIC_DIR) {
    return path.resolve(process.env.SUB_TOAD_PUBLIC_DIR);
  }
  return path.resolve(__dirname, '../../../../apps/web/public');
}

/**
 * 검색엔진 크롤러 안내용 robots.txt를 생성합니다 (/admin/ 크롤링 제외).
 */
export function buildRobotsTxt(rawSiteUrl?: string): string {
  const siteUrl = normalizeSiteUrl(rawSiteUrl);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /*?sh_src=',
    '',
    `Sitemap: ${siteUrl}sitemap.xml`,
    '',
  ].join('\n');
}

/**
 * 메인, 블로그 목록, 전체 서비스 상세, 전체 블로그 글을 포함하는 sitemap.xml을 생성합니다.
 */
export function buildSitemapXml(
  catalog: Catalog,
  posts: BlogPost[],
  rawSiteUrl?: string,
): string {
  const siteUrl = normalizeSiteUrl(rawSiteUrl);
  const updatedDate = toIsoDate(catalog.updatedAt);

  const entries: Array<{
    loc: string;
    lastmod: string;
    changefreq: string;
    priority: string;
  }> = [
    {
      loc: siteUrl,
      lastmod: updatedDate,
      changefreq: 'daily',
      priority: '1.0',
    },
    {
      loc: `${siteUrl}blog/`,
      lastmod: posts[0] ? toIsoDate(posts[0].updatedAt) : updatedDate,
      changefreq: 'daily',
      priority: '0.9',
    },
    ...catalog.services.map((service) => ({
      loc: `${siteUrl}services/${service.slug}/`,
      lastmod: updatedDate,
      changefreq: 'daily',
      priority: '0.8',
    })),
    ...posts.map((post) => ({
      loc: `${siteUrl}blog/${post.slug}/`,
      lastmod: toIsoDate(post.updatedAt),
      changefreq: 'weekly',
      priority: '0.8',
    })),
  ];

  const urlNodes = entries.map(
    (entry) =>
      [
        '  <url>',
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`,
        `    <changefreq>${entry.changefreq}</changefreq>`,
        `    <priority>${entry.priority}</priority>`,
        '  </url>',
      ].join('\n'),
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urlNodes,
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * 네이버 서치어드바이저·RSS 리더용 rss.xml (RSS 2.0, 최신 30편)을 생성합니다.
 */
export function buildRssXml(
  posts: BlogPost[],
  rawSiteUrl?: string,
  now: Date = new Date(),
): string {
  const siteUrl = normalizeSiteUrl(rawSiteUrl);
  const recent = posts.slice(0, 30);
  const lastBuildDate = toRfc822(recent[0]?.updatedAt, now);

  const items = recent.map((post) => {
    const link = `${siteUrl}blog/${post.slug}/`;
    return [
      '    <item>',
      `      <title>${escapeXml(post.title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <description>${escapeXml(post.summary)}</description>`,
      `      <pubDate>${escapeXml(toRfc822(post.publishedAt, now))}</pubDate>`,
      '    </item>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>구독 두꺼비 — 구독 가격·결합·할인 꿀팁</title>',
    `    <link>${escapeXml(siteUrl)}blog/</link>`,
    `    <atom:link href="${escapeXml(siteUrl)}rss.xml" rel="self" type="application/rss+xml" />`,
    '    <description>OTT·AI·음악·클라우드 요금제 비교와 통신사·카드·대학생 할인 꿀팁을 매일 정리합니다.</description>',
    '    <language>ko-KR</language>',
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

/**
 * apps/web/public/에 robots.txt, sitemap.xml, rss.xml 파일을 기록합니다.
 */
export function writeSeoPublicFiles(
  catalog: Catalog,
  posts: BlogPost[],
  options: { siteUrl?: string; publicDir?: string; now?: Date } = {},
): { robotsPath: string; sitemapPath: string; rssPath: string } {
  const publicDir = options.publicDir ?? resolveWebPublicDir();
  fs.mkdirSync(publicDir, { recursive: true });

  const robotsPath = path.join(publicDir, 'robots.txt');
  const sitemapPath = path.join(publicDir, 'sitemap.xml');
  const rssPath = path.join(publicDir, 'rss.xml');

  fs.writeFileSync(robotsPath, buildRobotsTxt(options.siteUrl), 'utf-8');
  fs.writeFileSync(
    sitemapPath,
    buildSitemapXml(catalog, posts, options.siteUrl),
    'utf-8',
  );
  fs.writeFileSync(
    rssPath,
    buildRssXml(posts, options.siteUrl, options.now),
    'utf-8',
  );

  return { robotsPath, sitemapPath, rssPath };
}
