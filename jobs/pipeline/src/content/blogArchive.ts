import {
  formatKrw,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  type BlogPost,
  type Catalog,
  type FxRates,
  type PromoContent,
  type SubscriptionService,
} from '@sub-toad/shared';
import { formatKstDate, formatKstIso } from '../storage/jsonStore.ts';
import { markdownToSafeHtml } from './markdownToHtml.ts';

function normalizeSiteUrl(raw?: string): string {
  const url = (raw || process.env.SITE_URL || 'https://gudoktip.com/').trim();
  return url.endsWith('/') ? url : `${url}/`;
}

function getLowestMonthlyPlan(service: SubscriptionService, usdToKrw: number) {
  return [...service.plans]
    .filter((p) => p.price > 0)
    .sort(
      (a, b) =>
        getMonthlyEquivalentKrw(a, usdToKrw) -
        getMonthlyEquivalentKrw(b, usdToKrw),
    )[0];
}

function formatSummaryFromMarkdown(markdown: string, fallback: string): string {
  const lines = markdown
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('|'));

  const first = lines[0] ?? fallback;
  const plain = first
    .replace(/^>\s*/, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/[*`]/g, '')
    .trim();

  if (plain.length <= 120) return plain;
  return `${plain.slice(0, 117).trim()}...`;
}

function stripLeadingH1(markdown: string): string {
  return markdown.replace(/^#\s+[^\n]*\r?\n+/, '').trim();
}

/**
 * 실제 카탈로그 데이터를 근거로 한국어 검색 수요가 높은 에버그린 SEO 가이드 3편을 생성합니다.
 * 상세 페이지의 <h1>과 중복되지 않도록 본문은 ## 섹션부터 시작합니다.
 */
export function buildEvergreenBlogPosts(
  catalog: Catalog,
  fxRates: FxRates,
  now: Date = new Date(),
  rawSiteUrl?: string,
): BlogPost[] {
  const siteUrl = normalizeSiteUrl(rawSiteUrl);
  const dateStr = formatKstDate(now);
  const isoNow = formatKstIso(now);
  const usdToKrw = fxRates.rates.KRW;

  const byId = new Map(catalog.services.map((s) => [s.id, s]));

  // 1. OTT 통신사 결합 & 공동구독 할인 총정리
  const ottIds = ['netflix', 'youtube-premium', 'tving', 'disney-plus', 'wavve'];
  const bundleIds = [
    'uplus-udok',
    'skt-t-universe',
    'kt-subscribe',
    'naver-plus',
    'pickle-plus',
    'linkid',
  ];

  const ottRows = ottIds
    .map((id) => byId.get(id))
    .filter((s): s is SubscriptionService => Boolean(s))
    .map((s) => {
      const plan = getLowestMonthlyPlan(s, usdToKrw);
      if (!plan) return null;
      const monthlyKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
      const bestOffer = s.discounts[0];
      return `| [${s.name}](${siteUrl}services/${s.slug}/) | ${plan.name} | ${formatKrw(monthlyKrw)} | ${bestOffer?.badgeText ?? bestOffer?.title ?? '-'} | [공식 안내](${s.pricingUrl}) |`;
    })
    .filter((r): r is string => Boolean(r));

  const bundleRows = bundleIds
    .map((id) => byId.get(id))
    .filter((s): s is SubscriptionService => Boolean(s))
    .map((s) => {
      const plan = getLowestMonthlyPlan(s, usdToKrw);
      if (!plan) return null;
      const monthlyKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
      return `| [${s.name}](${siteUrl}services/${s.slug}/) | ${formatKrw(monthlyKrw)}~ | ${s.tagline} | [바로가기](${s.officialUrl}) |`;
    })
    .filter((r): r is string => Boolean(r));

  const ottMarkdown = [
    `> **${dateStr} 공식 요금표 확인 기준**으로 주요 OTT 단독 요금제와 통신사 결합(유독·T 우주·KT 구독), 네이버 멤버십, 공동구독 플랫폼을 한눈에 비교했습니다.`,
    '',
    '## 주요 OTT 단독 최저 월 요금 비교',
    '| 서비스 | 기준 요금제 | 월 요금 | 대표 할인 포인트 | 공식 링크 |',
    '| :--- | :--- | ---: | :--- | :---: |',
    ...ottRows,
    '',
    '## 통신사 결합 · 공동구독 할인 플랫폼 비교',
    'LG U+ 유독과 SKT T 우주는 **타 통신사·알뜰폰 이용자도 가입할 수 있는 상품**이 많아 단독 결제보다 월 1,000원~9,000원 이상 줄일 수 있습니다.',
    '',
    '| 플랫폼 | 최저 시작가 | 핵심 특징 | 링크 |',
    '| :--- | ---: | :--- | :---: |',
    ...bundleRows,
    '',
    '## 실패 없는 결합 할인 선택 체크리스트',
    '- **유튜브 프리미엄 단독 이용자**: iOS 인앱 결제 대신 웹 결제(14,900원)를 기본으로, **T 우주(13,900원)** 또는 **OTT 특화 카드 청구할인(최대 30%)** 조건을 먼저 비교해 보세요.',
    '- **넷플릭스·티빙 광고형 이용자**: **네이버 멤버십(월 4,900원)** 선택 혜택을 활용하면 단독 결제보다 저렴하고 쇼핑 적립까지 함께 챙길 수 있습니다.',
    '- **유튜브 + 넷플릭스 / Google AI 동시 이용자**: **LG U+ 유독** 더블 스트리밍 결합이나 **피클플러스·링키드** 자동 정산 파티를 비교해 보세요.',
    '',
    `## 내 구독 조합 바로 찾기`,
    `원하는 OTT와 AI 서비스를 클릭해 포함된 결합 상품만 모아보려면 **[구독 두꺼비 메인 대시보드](${siteUrl})**의 포함 서비스 필터를 활용해 보세요.`,
  ].join('\n');

  const ottPost: BlogPost = {
    slug: 'ott-bundle-discount-guide',
    title: '넷플릭스·유튜브·티빙·디즈니+ 통신사 결합 & 공동구독 할인 총정리',
    summary:
      '주요 OTT 단독 요금과 LG U+ 유독, SKT T 우주, KT 구독, 네이버 멤버십, 공동구독 플랫폼 할인 조건을 한 표로 비교했습니다.',
    category: 'BUNDLE_TIP',
    tags: ['#OTT할인', '#유독', '#T우주', '#공동구독', '#구독두꺼비'],
    bodyMarkdown: ottMarkdown,
    bodyHtml: markdownToSafeHtml(ottMarkdown),
    publishedAt: isoNow,
    updatedAt: isoNow,
    relatedServiceSlugs: [
      'netflix',
      'youtube-premium',
      'tving',
      'disney-plus',
      'uplus-udok',
      'skt-t-universe',
    ],
  };

  // 2. AI 구독 요금제 비교와 절약 꿀팁
  const aiIds = ['google-ai', 'chatgpt-plus', 'claude-pro', 'perplexity-pro', 'notion-plus'];
  const aiRows = aiIds
    .map((id) => byId.get(id))
    .filter((s): s is SubscriptionService => Boolean(s))
    .map((s) => {
      const monthlyPlan = s.plans.find((p) => p.billingCycle === 'MONTHLY') ?? s.plans[0];
      if (!monthlyPlan) return null;
      const monthlyKrw = getMonthlyEquivalentKrw(monthlyPlan, usdToKrw);
      const yearlyPlan = s.plans.find((p) => p.billingCycle === 'YEARLY');
      const yearlyNote = yearlyPlan
        ? `${formatNativePrice(yearlyPlan.price, yearlyPlan.currency)}/년`
        : '월간 중심';
      return `| [${s.name}](${siteUrl}services/${s.slug}/) | ${formatNativePrice(monthlyPlan.price, monthlyPlan.currency)}/월 (약 ${formatKrw(monthlyKrw)}) | ${yearlyNote} | [공식 요금](${s.pricingUrl}) |`;
    })
    .filter((r): r is string => Boolean(r));

  const aiMarkdown = [
    `> **${dateStr} 기준 (참고 환율 1달러 = ${usdToKrw.toLocaleString('ko-KR')}원)** 주요 AI·생산성 구독 서비스의 월간/연간 가격과 국내 실속 할인 방법을 정리했습니다.`,
    '',
    '## 주요 AI · 생산성 요금제 한눈에 비교',
    '| 서비스 | 월간 기본 요금 | 연간 옵션 | 출처 |',
    '| :--- | ---: | :---: | :---: |',
    ...aiRows,
    '',
    '## AI 구독료 줄이는 4가지 실전 방법',
    '- **통신사 결합 특가 활용 (Google AI)**: LG U+ 유독·SKT T 우주에서는 **Google AI Pro** 및 클라우드 저장공간(2TB/5TB) 포함 요금제를 공식 정가(29,000원)보다 낮춘 결합가로 제공하기도 합니다.',
    '- **달러($) 결제 수수료 절약 (ChatGPT·Claude·Perplexity)**: 해외 정기결제 시 해외결제 수수료 면제 카드나 트래블카드를 연결하면 이중환전·브랜드 수수료 부담을 약 3% 안팎 줄일 수 있습니다.',
    '- **대학생 · 교육 인증 챙기기**: Notion Plus 무료(Education Plus), Perplexity Education 할인, Google AI 학기·시즌 프로모션 여부를 결제 전 먼저 확인하세요.',
    '- **Google One 2TB 중복 결제 점검**: 이미 Google One 2TB(월 11,900원)를 구독 중이라면 Google AI Pro(2TB 포함)로 전환해 스토리지와 AI를 한 번에 관리하는 편이 유리합니다.',
    '',
    `## 서비스별 상세 할인 시뮬레이터`,
    `각 AI 서비스의 연간 절감액과 할인 적용 체감가는 **[구독 두꺼비](${siteUrl})**의 서비스 상세 페이지에서 바로 계산할 수 있습니다.`,
  ].join('\n');

  const aiPost: BlogPost = {
    slug: 'ai-subscription-price-savings',
    title: 'ChatGPT·Claude·Google AI·Perplexity 요금제 비교와 절약 꿀팁',
    summary:
      '주요 AI 구독료의 원화 환산 가격, 연간 할인 옵션, 통신사 결합 및 달러 해외결제 수수료 절감 방법을 한 번에 정리했습니다.',
    category: 'GUIDE',
    tags: ['#AI구독', '#ChatGPT', '#Claude', '#GoogleAI', '#Perplexity'],
    bodyMarkdown: aiMarkdown,
    bodyHtml: markdownToSafeHtml(aiMarkdown),
    publishedAt: isoNow,
    updatedAt: isoNow,
    relatedServiceSlugs: [
      'google-ai',
      'chatgpt-plus',
      'claude-pro',
      'perplexity-pro',
    ],
  };

  // 3. 대학생 구독 할인 총정리 (카탈로그 STUDENT 타입 동적 집계)
  const studentEntries = catalog.services.flatMap((service) =>
    service.discounts
      .filter((offer) => offer.type === 'STUDENT')
      .map((offer) => ({ service, offer })),
  );

  const studentRows = studentEntries.map(
    ({ service, offer }) =>
      `| [${service.name}](${siteUrl}services/${service.slug}/) | ${offer.badgeText ?? offer.title} | ${offer.conditions[0] ?? '재학생 인증'} | [공식 안내](${offer.url}) |`,
  );

  const studentSlugs = [
    ...new Set(studentEntries.map((entry) => entry.service.slug)),
  ].slice(0, 6);

  const studentMarkdown = [
    `> **${dateStr} 확인 기준** 학교 이메일(\`.ac.kr\`/\`.edu\`)이나 SheerID·UNiDAYS 인증으로 받을 수 있는 **대학생·20대 구독 할인 ${studentEntries.length}건**을 모았습니다.`,
    '',
    '## 대학생 · 20대 구독 할인 한눈에 보기',
    '| 서비스 | 혜택 요약 | 주요 인증 조건 | 링크 |',
    '| :--- | :--- | :--- | :---: |',
    ...studentRows,
    '',
    '## 인증 전 꼭 확인할 주의사항',
    '- **재인증 주기 체크**: 스포티파이·애플 뮤직 등 다수 서비스는 **연 1회 재인증**이 필요하며, 기한이 지나면 일반 정가로 자동 전환됩니다.',
    '- **시즌 프로모션 확인**: Google AI 학기·시즌 프로모션처럼 기간 한정 혜택은 마감일과 신규 대상 조건을 공식 페이지에서 반드시 확인해 주세요.',
    '- **중복 계정 주의**: 이미 일반 요금제를 결제 중이라면 기존 구독을 해지하거나 플랜 변경 경로로 전환해야 이중 결제를 피할 수 있습니다.',
    '',
    `더 많은 학생·가족·카드 할인은 **[구독 두꺼비](${siteUrl})** 메인 화면의 할인 필터에서 바로 모아볼 수 있습니다.`,
  ].join('\n');

  const studentPost: BlogPost = {
    slug: 'student-subscription-discounts',
    title: '대학생 구독 할인 총정리 — 무료부터 최대 75%까지 공식 인증 방법',
    summary:
      'Notion·Microsoft 365 무료, 네이버 멤버십 스무살클럽 1년 무료, Perplexity·스포티파이·애플 뮤직·Google AI 학생 할인 조건을 한 표로 정리했습니다.',
    category: 'EVENT',
    tags: ['#대학생할인', '#학생구독', '#Notion무료', '#스무살클럽', '#구독두꺼비'],
    bodyMarkdown: studentMarkdown,
    bodyHtml: markdownToSafeHtml(studentMarkdown),
    publishedAt: isoNow,
    updatedAt: isoNow,
    relatedServiceSlugs: studentSlugs,
  };

  return [ottPost, aiPost, studentPost];
}

/**
 * PromoContent(BLOG 채널) 초안을 자체 블로그(/blog/[slug]/) 포스트 형식으로 변환합니다.
 */
export function convertPromoToBlogPost(
  promo: PromoContent,
  catalog: Catalog,
  now: Date = new Date(),
): BlogPost {
  const datePart = /^\d{4}-\d{2}-\d{2}/.test(promo.createdAt)
    ? promo.createdAt.slice(0, 10)
    : formatKstDate(now);
  const slug = `${datePart}-daily-check`;

  const bodyMarkdown = stripLeadingH1(promo.bodyMarkdown);
  const bodyHtml = markdownToSafeHtml(bodyMarkdown);

  const nameToSlug = new Map(catalog.services.map((s) => [s.name, s.slug]));
  const relatedServiceSlugs = [
    ...new Set(
      promo.facts
        .map((f) => nameToSlug.get(f.serviceName))
        .filter((s): s is string => Boolean(s)),
    ),
  ].slice(0, 6);

  return {
    slug,
    title: promo.title,
    summary: formatSummaryFromMarkdown(
      bodyMarkdown,
      `${datePart} 기준 주요 구독 서비스 요금제 및 할인 변동 요약입니다.`,
    ),
    category: 'DAILY_CHECK',
    tags: promo.hashtags,
    bodyMarkdown,
    bodyHtml,
    publishedAt: promo.createdAt || formatKstIso(now),
    updatedAt: formatKstIso(now),
    sourcePromoId: promo.id,
    relatedServiceSlugs,
  };
}

/**
 * slug 기준으로 블로그 글 목록을 병합(기존 publishedAt 보존, updatedAt 갱신)하고 최신순으로 정렬합니다.
 */
export function upsertBlogPosts(
  existing: BlogPost[],
  incoming: BlogPost[],
  maxPosts = 100,
): BlogPost[] {
  const map = new Map<string, BlogPost>();

  for (const post of existing) {
    map.set(post.slug, post);
  }

  for (const next of incoming) {
    const prev = map.get(next.slug);
    if (prev) {
      map.set(next.slug, {
        ...next,
        publishedAt: prev.publishedAt,
        updatedAt: next.updatedAt,
      });
    } else {
      map.set(next.slug, next);
    }
  }

  return [...map.values()]
    .sort((a, b) => {
      const diff = Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
      if (!Number.isNaN(diff) && diff !== 0) return diff;
      return b.slug.localeCompare(a.slug);
    })
    .slice(0, maxPosts);
}

/**
 * 변동 없는 날 매일 중복 글이 쌓이지 않도록 자동 아카이브 발행 여부를 결정합니다.
 * - 가격/혜택 변경 이벤트가 1건 이상 감지됐거나
 * - 기존 DAILY_CHECK 글이 없거나 최근 글 발행 후 7일 이상 지난 경우 true
 */
export function shouldAutoArchiveDailyBlog(
  existing: BlogPost[],
  changesCount: number,
  now: Date = new Date(),
): boolean {
  if (changesCount > 0) return true;

  const dailyPosts = existing
    .filter((p) => p.category === 'DAILY_CHECK')
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  const latest = dailyPosts[0];
  if (!latest) return true;

  const elapsedMs = now.getTime() - Date.parse(latest.publishedAt);
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return Number.isNaN(elapsedMs) || elapsedMs >= sevenDaysMs;
}
