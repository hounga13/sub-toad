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

  // 4. 유튜브 프리미엄 · 라이트 싸게 보는 법 총정리
  const ytPremium = byId.get('youtube-premium');
  const ytLite = byId.get('youtube-lite');
  const ytRows: string[] = [];
  if (ytPremium) {
    for (const p of ytPremium.plans) {
      ytRows.push(
        `| [유튜브 프리미엄](${siteUrl}services/${ytPremium.slug}/) | ${p.name} | ${formatKrw(getMonthlyEquivalentKrw(p, usdToKrw))} | YouTube Music 포함 · 무광고 | [공식](${p.sourceUrl}) |`,
      );
    }
    for (const d of ytPremium.discounts) {
      ytRows.push(
        `| [유튜브 프리미엄 할인](${siteUrl}services/${ytPremium.slug}/) | ${d.title} | ${d.badgeText ?? '-'} | ${d.conditions[0] ?? '공식 조건 확인'} | [안내](${d.url}) |`,
      );
    }
  }
  if (ytLite) {
    for (const p of ytLite.plans) {
      ytRows.push(
        `| [유튜브 라이트](${siteUrl}services/${ytLite.slug}/) | ${p.name} | ${formatKrw(getMonthlyEquivalentKrw(p, usdToKrw))} | 일반 영상 무광고 · 음악 미포함 | [공식](${p.sourceUrl}) |`,
      );
    }
    for (const d of ytLite.discounts) {
      ytRows.push(
        `| [유튜브 라이트 할인](${siteUrl}services/${ytLite.slug}/) | ${d.title} | ${d.badgeText ?? '-'} | ${d.conditions[0] ?? '공식 조건 확인'} | [안내](${d.url}) |`,
      );
    }
  }

  const ytMarkdown = [
    `> **${dateStr} 공식 요금표 확인 기준** 유튜브 프리미엄과 유튜브 라이트의 결제 경로별 가격 차이와 통신사·카드 할인 조합을 한눈에 정리했습니다.`,
    '',
    '## 유튜브 프리미엄 · 라이트 가격 및 공식 할인 비교',
    '| 구분 | 상품 · 할인명 | 요금 / 혜택 | 핵심 특징 · 조건 | 링크 |',
    '| :--- | :--- | ---: | :--- | :---: |',
    ...ytRows,
    '',
    '## 결제 전 꼭 챙겨야 할 3가지 절약 공식',
    '- **아이폰(iOS) 인앱 결제 피하기**: 유튜브 라이트는 Safari·크롬 **웹 브라우저에서 결제**하면 앱스토어 수수료가 빠져 월 2,400원을 바로 아낄 수 있습니다.',
    '- **유튜브 뮤직이 필요하다면 프리미엄 + 할인**: 별도 음악 앱을 쓰지 않는다면 유튜브 프리미엄에 **OTT 특화 카드(최대 30% 청구할인)** 또는 **SKT T 우주 · LG U+ 유독 결합**을 먼저 비교해 보세요.',
    '- **음악 앱이 따로 있다면 라이트**: 쇼츠·음악 영상 일부 광고만 감수하면 일반 영상 무광고와 백그라운드 재생을 더 가벼운 가격에 이용할 수 있습니다.',
    '',
    `## 내 조건별 최저가 계산`,
    `유튜브 프리미엄·라이트 상세 요금과 결합 상품 역참조는 **[구독 두꺼비](${siteUrl}services/youtube-premium/)**에서 바로 확인해 보세요.`,
  ].join('\n');

  const ytPost: BlogPost = {
    slug: 'youtube-premium-cheapest-guide',
    title: '유튜브 프리미엄 · 라이트 싸게 보는 법 총정리 (웹 결제 · T우주 · 카드 30%)',
    summary:
      '유튜브 프리미엄과 유튜브 라이트의 iOS 인앱 vs 웹 결제 차이, SKT T 우주 결합, OTT 특화 카드 30% 청구할인 조건을 한 표로 비교했습니다.',
    category: 'GUIDE',
    tags: ['#유튜브프리미엄', '#유튜브라이트', '#유튜브할인', '#T우주', '#구독두꺼비'],
    bodyMarkdown: ytMarkdown,
    bodyHtml: markdownToSafeHtml(ytMarkdown),
    publishedAt: isoNow,
    updatedAt: isoNow,
    relatedServiceSlugs: [
      'youtube-premium',
      'youtube-lite',
      'skt-t-universe',
      'uplus-udok',
    ],
  };

  // 5. LG U+ 유독 vs SKT T 우주 vs KT 구독 비교
  const carrierIds = ['uplus-udok', 'skt-t-universe', 'kt-subscribe'];
  const carrierRows: string[] = [];
  for (const id of carrierIds) {
    const svc = byId.get(id);
    if (!svc) continue;
    for (const plan of svc.plans) {
      carrierRows.push(
        `| [${svc.name}](${siteUrl}services/${svc.slug}/) | ${plan.name} | ${formatKrw(getMonthlyEquivalentKrw(plan, usdToKrw))} | ${plan.features.slice(0, 2).join(' · ')} | [공식](${plan.sourceUrl}) |`,
      );
    }
  }

  const carrierMarkdown = [
    `> **${dateStr} 확인 기준** 국내 3대 통신사 구독 플랫폼 **LG U+ 유독 · SKT T 우주 · KT 구독**의 주요 결합 상품과 타 통신사·알뜰폰 가입 가능 여부를 비교했습니다.`,
    '',
    '## 유독 vs T 우주 vs KT 구독 핵심 상품 비교',
    '| 플랫폼 | 대표 결합 상품 | 월 요금 | 주요 포함 혜택 | 출처 |',
    '| :--- | :--- | ---: | :--- | :---: |',
    ...carrierRows,
    '',
    '## 통신사별 선택 가이드',
    '- **타 통신사·알뜰폰 이용자**: **LG U+ 유독**과 **SKT T 우주**는 자사 고객이 아니어도 가입할 수 있는 OTT·AI 결합 상품이 많아 선택지가 넓습니다.',
    '- **유튜브 + 넷플릭스 / Google AI 조합**: 여러 서비스를 동시에 구독 중이라면 단독 결제 대신 유독·T 우주의 더블 스트리밍 및 AI 결합 상품 가격을 먼저 비교하세요.',
    '- **KT 5G 요금제 · 장기고객**: KT 구독은 대상 초이스 요금제 혜택과 장기고객 쿠폰을 함께 적용할 때 체감가가 크게 내려갑니다.',
    '',
    `## 내가 쓰는 서비스가 포함된 결합 상품 찾기`,
    `**[구독 두꺼비 포함 서비스 검색기](${siteUrl})**에서 OTT·AI 서비스를 클릭하면 해당 서비스가 묶인 결합 상품만 한 번에 필터링할 수 있습니다.`,
  ].join('\n');

  const carrierPost: BlogPost = {
    slug: 'udok-vs-tuniverse-vs-kt',
    title: 'LG U+ 유독 vs SKT T 우주 vs KT 구독 완벽 비교 — 타 통신사 가입 정리',
    summary:
      '통신 3사 구독 플랫폼 유독, T 우주, KT 구독의 대표 OTT·Google AI 결합 상품 가격과 타 통신사·알뜰폰 가입 가능 여부를 비교했습니다.',
    category: 'BUNDLE_TIP',
    tags: ['#LG유독', '#T우주', '#KT구독', '#통신사결합', '#구독두꺼비'],
    bodyMarkdown: carrierMarkdown,
    bodyHtml: markdownToSafeHtml(carrierMarkdown),
    publishedAt: isoNow,
    updatedAt: isoNow,
    relatedServiceSlugs: [
      'uplus-udok',
      'skt-t-universe',
      'kt-subscribe',
      'netflix',
      'youtube-premium',
      'google-ai',
    ],
  };

  // 6. 넷플릭스 싸게 보는 법 — 네이버 멤버십 연동 & 카드·공동구독 비교
  const netflix = byId.get('netflix');
  const naverMembership = byId.get('naver-plus');
  const netflixRows: string[] = [];
  if (netflix) {
    for (const plan of netflix.plans) {
      netflixRows.push(
        `| 요금제 | ${plan.name} | ${formatKrw(getMonthlyEquivalentKrw(plan, usdToKrw))} | ${plan.features.slice(0, 2).join(' · ')} | [공식](${plan.sourceUrl}) |`,
      );
    }
    for (const offer of netflix.discounts) {
      netflixRows.push(
        `| 할인 | ${offer.title} | ${offer.badgeText ?? '-'} | ${offer.conditions[0] ?? offer.summary} | [안내](${offer.url}) |`,
      );
    }
  }
  if (naverMembership) {
    const nmPlan = getLowestMonthlyPlan(naverMembership, usdToKrw);
    if (nmPlan) {
      netflixRows.push(
        `| 멤버십 | [네이버 멤버십](${siteUrl}services/${naverMembership.slug}/) (${nmPlan.name}) | ${formatKrw(getMonthlyEquivalentKrw(nmPlan, usdToKrw))} | 넷플릭스 광고형 연동 + 쇼핑 적립 | [공식](${nmPlan.sourceUrl}) |`,
      );
    }
  }

  const netflixMarkdown = [
    `> **${dateStr} 공식 요금표 확인 기준** 넷플릭스 단독 요금제(광고형·스탠다드·프리미엄)와 네이버 멤버십 연동, 통신사 초이스, OTT 특화 카드, 공동구독까지 한 번에 정리했습니다.`,
    '',
    '## 넷플릭스 요금제 · 할인 혜택 전체 비교',
    '| 구분 | 항목 | 월 요금 / 혜택 | 주요 조건 · 특징 | 링크 |',
    '| :--- | :--- | ---: | :--- | :---: |',
    ...netflixRows,
    '',
    '## 상황별 넷플릭스 가장 싸게 보는 법',
    '- **1인·광고 OK 이용자**: 단독 광고형(7,000원) 대신 **네이버 멤버십(월 4,900원)** 디지털 콘텐츠로 연동하면 월 2,100원을 아끼면서 네이버 쇼핑 적립까지 챙길 수 있습니다.',
    '- **스탠다드·프리미엄 단독 결제**: 공식 웹 정기결제에 **OTT 특화 카드(최대 30% 청구할인)**를 연결하거나, KT·LG U+ 5G OTT 초이스 결합 혜택을 확인하세요.',
    '- **가구 외 공유 주의**: 넷플릭스는 가구 외 공유 시 추가 요금이 발생하므로, 여러 명과 나눌 때는 **피클플러스·링키드** 등 정산 구조와 약관 변경 사항을 먼저 확인하는 것이 안전합니다.',
    '',
    `## 넷플릭스 포함 결합 상품 모아보기`,
    `상세 체감가 계산과 연동 가능한 모든 결합 플랫폼은 **[구독 두꺼비 넷플릭스 페이지](${siteUrl}services/netflix/)**에서 바로 비교하세요.`,
  ].join('\n');

  const netflixPost: BlogPost = {
    slug: 'netflix-naver-membership-guide',
    title: '넷플릭스 싸게 보는 법 — 네이버 멤버십 월 4,900원 연동부터 카드·공동구독 비교',
    summary:
      '넷플릭스 광고형·스탠다드·프리미엄 정가와 네이버 멤버십 4,900원 연동 혜택, 통신사 초이스, OTT 카드 최대 30% 할인을 비교했습니다.',
    category: 'BUNDLE_TIP',
    tags: ['#넷플릭스할인', '#네이버멤버십', '#넷플릭스요금제', '#공동구독', '#구독두꺼비'],
    bodyMarkdown: netflixMarkdown,
    bodyHtml: markdownToSafeHtml(netflixMarkdown),
    publishedAt: isoNow,
    updatedAt: isoNow,
    relatedServiceSlugs: [
      'netflix',
      'naver-plus',
      'uplus-udok',
      'pickle-plus',
      'linkid',
    ],
  };

  // 7. 디즈니+ · 티빙 · 웨이브 연간 이용권 & 시즌 특가 비교
  const annualOttIds = ['disney-plus', 'tving', 'wavve'];
  const annualRows: string[] = [];
  for (const id of annualOttIds) {
    const svc = byId.get(id);
    if (!svc) continue;
    for (const plan of svc.plans) {
      const monthlyEq = getMonthlyEquivalentKrw(plan, usdToKrw);
      annualRows.push(
        `| [${svc.name}](${siteUrl}services/${svc.slug}/) | ${plan.name} | ${formatNativePrice(plan.price, plan.currency)} | 월 약 ${formatKrw(monthlyEq)} | [공식](${plan.sourceUrl}) |`,
      );
    }
    for (const offer of svc.discounts) {
      if (offer.type === 'ANNUAL' || offer.expiresAt) {
        annualRows.push(
          `| [${svc.name} 혜택](${siteUrl}services/${svc.slug}/) | ${offer.title} | ${offer.badgeText ?? '-'} | ${offer.expiresAt ? `~${offer.expiresAt.slice(0, 10)}` : '상시'} | [안내](${offer.url}) |`,
        );
      }
    }
  }

  const annualMarkdown = [
    `> **${dateStr} 공식 요금표 확인 기준** 꾸준히 시청하는 OTT라면 월간 결제보다 연간 이용권이 평균 **17%~27%** 저렴하며, 연말·블프 시즌 특가에는 최대 **40%~45%** 할인 기회가 열립니다.`,
    '',
    '## 디즈니+ · 티빙 · 웨이브 월간 vs 연간 가격 & 특가 비교',
    '| 서비스 | 요금제 · 이벤트 | 결제 금액 / 혜택 | 월 환산 / 기한 | 링크 |',
    '| :--- | :--- | ---: | ---: | :---: |',
    ...annualRows,
    '',
    '## 연간권 결제 전 반드시 확인할 체크리스트',
    '- **웹 브라우저 결제 기준 확인**: 애플 앱스토어 등 인앱 연간 결제는 수수료로 인해 웹 공식 가격과 다를 수 있습니다.',
    '- **중도 해지 환불 규정 점검**: 시즌 한정 특가나 연간 이용권은 중도 해지 시 정가 기준 차감 또는 환불 제한 조건이 있을 수 있으니 결제 화면 안내를 먼저 확인하세요.',
    '- **시즌 이벤트 마감일 확인**: 기간 한정 프로모션은 종료 후 상시 연간권 가격으로 전환되므로 마감 전 공식 이벤트 페이지를 재확인하세요.',
    '',
    `## 실시간 마감 임박 이벤트 모아보기`,
    `전체 기간 한정·연간 할인 필터는 **[구독 두꺼비 메인 대시보드](${siteUrl})**의 \`기간한정·시즌\` 탭에서 한눈에 볼 수 있습니다.`,
  ].join('\n');

  const annualPost: BlogPost = {
    slug: 'ott-annual-discount-comparison',
    title: '디즈니+ · 티빙 · 웨이브 연간 이용권 가격 비교 & 연말 시즌 특가 절약 팁',
    summary:
      '디즈니+, 티빙, 웨이브의 월간 대비 연간 결제 절감액과 연말·블프 시즌 한정 특가 조건, 결제 전 환불 주의사항을 정리했습니다.',
    category: 'EVENT',
    tags: ['#디즈니플러스', '#티빙할인', '#웨이브할인', '#연간이용권', '#구독두꺼비'],
    bodyMarkdown: annualMarkdown,
    bodyHtml: markdownToSafeHtml(annualMarkdown),
    publishedAt: isoNow,
    updatedAt: isoNow,
    relatedServiceSlugs: ['disney-plus', 'tving', 'wavve'],
  };

  // 8. 스포티파이 · 애플 뮤직 · 멜론 · 유튜브 뮤직 요금제 비교
  const musicIds = ['spotify', 'apple-music', 'melon'];
  const musicRows: string[] = [];
  for (const id of musicIds) {
    const svc = byId.get(id);
    if (!svc) continue;
    for (const plan of svc.plans) {
      musicRows.push(
        `| [${svc.name}](${siteUrl}services/${svc.slug}/) | ${plan.name} | ${formatKrw(getMonthlyEquivalentKrw(plan, usdToKrw))} | ${plan.features.slice(0, 2).join(' · ')} | [공식](${plan.sourceUrl}) |`,
      );
    }
    for (const offer of svc.discounts) {
      musicRows.push(
        `| [${svc.name} 할인](${siteUrl}services/${svc.slug}/) | ${offer.title} | ${offer.badgeText ?? '-'} | ${offer.conditions[0] ?? '공식 조건'} | [안내](${offer.url}) |`,
      );
    }
  }
  if (ytPremium) {
    const ytPlan = getLowestMonthlyPlan(ytPremium, usdToKrw);
    if (ytPlan) {
      musicRows.push(
        `| [유튜브 프리미엄](${siteUrl}services/${ytPremium.slug}/) | YouTube Music 포함 (${ytPlan.name}) | ${formatKrw(getMonthlyEquivalentKrw(ytPlan, usdToKrw))} | 영상 무광고 + 음악 동시 이용 | [공식](${ytPlan.sourceUrl}) |`,
      );
    }
  }

  const musicMarkdown = [
    `> **${dateStr} 공식 요금표 확인 기준** 국내에서 많이 쓰는 음악 스트리밍 **스포티파이 · 애플 뮤직 · 멜론 · 유튜브 뮤직(프리미엄 포함)**의 요금제와 학생·가족·통신사 할인을 비교했습니다.`,
    '',
    '## 주요 음악 스트리밍 요금제 & 할인 비교',
    '| 서비스 | 요금제 · 할인 | 월 요금 / 혜택 | 주요 특징 · 조건 | 출처 |',
    '| :--- | :--- | ---: | :--- | :---: |',
    ...musicRows,
    '',
    '## 나에게 맞는 음악 구독 선택 팁',
    '- **대학생이라면**: **애플 뮤직 학생(5,500원)**과 **스포티파이 학생(6,600원)**이 정가 대비 할인 폭이 가장 큽니다(연 1회 재인증 필요).',
    '- **가족·동거인 공유**: 2인 이상 함께 듣는다면 **스포티파이 듀오**나 **애플 뮤직 가족(최대 6인)**이 1인당 체감가를 크게 낮춰줍니다.',
    '- **유튜브 영상까지 자주 본다면**: 음악 앱과 유튜브를 따로 결제하기보다 **유튜브 프리미엄 + T 우주/카드 할인**으로 묶는 편이 중복 지출을 막는 가장 확실한 방법입니다.',
    '',
    `## 카테고리별 최저가 한눈에 비교`,
    `음악 카테고리 필터와 실시간 인기 랭킹은 **[구독 두꺼비](${siteUrl})**에서 바로 확인할 수 있습니다.`,
  ].join('\n');

  const musicPost: BlogPost = {
    slug: 'music-streaming-price-comparison',
    title: '스포티파이 · 애플 뮤직 · 멜론 · 유튜브 뮤직 요금제 비교와 학생·가족 할인',
    summary:
      '스포티파이, 애플 뮤직, 멜론, 유튜브 뮤직(프리미엄 포함)의 월 요금제와 대학생·듀오·가족·통신사 할인 조건을 한 표로 정리했습니다.',
    category: 'GUIDE',
    tags: ['#스포티파이', '#애플뮤직', '#멜론할인', '#유튜브뮤직', '#구독두꺼비'],
    bodyMarkdown: musicMarkdown,
    bodyHtml: markdownToSafeHtml(musicMarkdown),
    publishedAt: isoNow,
    updatedAt: isoNow,
    relatedServiceSlugs: [
      'spotify',
      'apple-music',
      'melon',
      'youtube-premium',
    ],
  };

  return [
    ottPost,
    aiPost,
    studentPost,
    ytPost,
    carrierPost,
    netflixPost,
    annualPost,
    musicPost,
  ];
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
