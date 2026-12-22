import type {
  BlogPost,
  DiscountOffer,
  SubscriptionService,
} from './schema.ts';
import {
  formatKrw,
  formatNativePrice,
  getMonthlyEquivalentKrw,
  pickBestDiscountForService,
} from './pricing.ts';

export const SHARE_CHANNELS = [
  'native',
  'kakao',
  'x',
  'threads',
  'band',
  'copy',
] as const;

export type ShareChannel = (typeof SHARE_CHANNELS)[number];

export const SHARE_CHANNEL_LABELS: Record<ShareChannel, string> = {
  native: '기기 공유',
  kakao: '카톡·메신저 복사',
  x: 'X (트위터)',
  threads: '스레드',
  band: '네이버 밴드',
  copy: '링크 복사',
};

export interface ItemEngagement {
  likes: number;
  shares: number;
  referrals: number;
}

export interface EngagementSummary {
  items: Record<string, ItemEngagement>;
  channels: Record<ShareChannel, number>;
  referralChannels: Record<ShareChannel, number>;
  updatedAt: string;
}

export interface SharePayload {
  itemId: string;
  title: string;
  subtitle?: string;
  url: string;
  message: string;
  hashtags?: string[];
}

export const HOME_ITEM_ID = 'site:home';

export const DEFAULT_SITE_ORIGIN = 'https://gudoktip.com';

const ITEM_ID_REGEX = /^[a-z0-9:_-]{2,80}$/i;

export function serviceItemId(serviceId: string): string {
  return `svc:${serviceId}`;
}

export function discountItemId(offerId: string): string {
  return `disc:${offerId}`;
}

export function blogItemId(slug: string): string {
  return `blog:${slug}`;
}

export function isValidEngagementItemId(id: string): boolean {
  return ITEM_ID_REGEX.test(id);
}

export function isShareChannel(value: string): value is ShareChannel {
  return (SHARE_CHANNELS as readonly string[]).includes(value);
}

function createEmptyChannelMap(): Record<ShareChannel, number> {
  return {
    native: 0,
    kakao: 0,
    x: 0,
    threads: 0,
    band: 0,
    copy: 0,
  };
}

export function createEmptyEngagementSummary(
  nowIso: string = new Date().toISOString(),
): EngagementSummary {
  return {
    items: {},
    channels: createEmptyChannelMap(),
    referralChannels: createEmptyChannelMap(),
    updatedAt: nowIso,
  };
}

export function getItemEngagement(
  summary: EngagementSummary,
  itemId: string,
): ItemEngagement {
  return summary.items[itemId] ?? { likes: 0, shares: 0, referrals: 0 };
}

export function applyLikeDelta(
  summary: EngagementSummary,
  itemId: string,
  delta: 1 | -1,
  nowIso: string = new Date().toISOString(),
): EngagementSummary {
  if (!isValidEngagementItemId(itemId)) return summary;
  const current = getItemEngagement(summary, itemId);
  const nextLikes = Math.max(0, current.likes + delta);
  return {
    ...summary,
    items: {
      ...summary.items,
      [itemId]: {
        ...current,
        likes: nextLikes,
      },
    },
    updatedAt: nowIso,
  };
}

export function applyShareEvent(
  summary: EngagementSummary,
  itemId: string,
  channel: ShareChannel,
  nowIso: string = new Date().toISOString(),
): EngagementSummary {
  if (!isValidEngagementItemId(itemId) || !isShareChannel(channel)) {
    return summary;
  }
  const current = getItemEngagement(summary, itemId);
  return {
    ...summary,
    items: {
      ...summary.items,
      [itemId]: {
        ...current,
        shares: current.shares + 1,
      },
    },
    channels: {
      ...summary.channels,
      [channel]: (summary.channels[channel] ?? 0) + 1,
    },
    updatedAt: nowIso,
  };
}

export function applyReferralEvent(
  summary: EngagementSummary,
  itemId: string,
  channel: ShareChannel,
  nowIso: string = new Date().toISOString(),
): EngagementSummary {
  if (!isValidEngagementItemId(itemId) || !isShareChannel(channel)) {
    return summary;
  }
  const current = getItemEngagement(summary, itemId);
  return {
    ...summary,
    items: {
      ...summary.items,
      [itemId]: {
        ...current,
        referrals: current.referrals + 1,
      },
    },
    referralChannels: {
      ...summary.referralChannels,
      [channel]: (summary.referralChannels[channel] ?? 0) + 1,
    },
    updatedAt: nowIso,
  };
}

export interface EngagementTotals {
  totalLikes: number;
  totalShares: number;
  totalReferrals: number;
  referralRatePerShare: number;
}

export function summarizeEngagementTotals(
  summary: EngagementSummary,
): EngagementTotals {
  let totalLikes = 0;
  let totalShares = 0;
  let totalReferrals = 0;

  for (const item of Object.values(summary.items)) {
    totalLikes += Math.max(0, item.likes || 0);
    totalShares += Math.max(0, item.shares || 0);
    totalReferrals += Math.max(0, item.referrals || 0);
  }

  const referralRatePerShare =
    totalShares > 0
      ? Math.round((totalReferrals / totalShares) * 1000) / 10
      : 0;

  return {
    totalLikes,
    totalShares,
    totalReferrals,
    referralRatePerShare,
  };
}

/**
 * 공유 채널·대상 아이템 추적 쿼리 파라미터가 붙은 URL을 생성합니다.
 */
export function buildTrackedShareUrl(
  baseUrl: string,
  itemId: string,
  channel: ShareChannel,
): string {
  try {
    const parsed = new URL(baseUrl);
    parsed.searchParams.set('sh_src', 'share');
    parsed.searchParams.set('sh_item', itemId);
    parsed.searchParams.set('sh_ch', channel);
    return parsed.toString();
  } catch {
    return baseUrl;
  }
}

/**
 * 현재 URL의 search 문자열에서 공유 링크 유입 파라미터를 파싱합니다.
 */
export function parseShareReferralParams(
  search: string,
): { itemId: string; channel: ShareChannel } | null {
  try {
    const params = new URLSearchParams(search);
    if (params.get('sh_src') !== 'share') return null;
    const itemId = params.get('sh_item') ?? '';
    const channel = params.get('sh_ch') ?? '';
    if (!isValidEngagementItemId(itemId) || !isShareChannel(channel)) {
      return null;
    }
    return { itemId, channel };
  } catch {
    return null;
  }
}

function normalizeOrigin(origin?: string): string {
  const raw = (origin || DEFAULT_SITE_ORIGIN).trim().replace(/\/+$/, '');
  return raw || DEFAULT_SITE_ORIGIN;
}

/**
 * 구독 서비스 맞춤 공유 페이로드 생성
 */
export function buildServiceSharePayload(
  service: SubscriptionService,
  usdToKrw: number,
  siteOrigin?: string,
): SharePayload {
  const origin = normalizeOrigin(siteOrigin);
  const url = `${origin}/services/${service.slug}/`;
  const primaryPlan =
    service.plans.find((p) => p.billingCycle === 'MONTHLY') ?? service.plans[0];
  const best = pickBestDiscountForService(service, usdToKrw);

  const priceLine = primaryPlan
    ? primaryPlan.currency === 'USD'
      ? `기준 요금: ${formatNativePrice(primaryPlan.price, primaryPlan.currency)}/${primaryPlan.billingCycle === 'YEARLY' ? '년' : '월'} (약 ${formatKrw(getMonthlyEquivalentKrw(primaryPlan, usdToKrw))})`
      : `기준 요금: ${formatNativePrice(primaryPlan.price, primaryPlan.currency)}/${primaryPlan.billingCycle === 'YEARLY' ? '년' : '월'}`
    : '';

  const tipLine = best
    ? `최대 할인 꿀팁: ${best.offer.badgeText ?? best.offer.title}`
    : '요금제 비교 및 결합 혜택 확인 가능';

  const lines = [
    `[구독 두꺼비] ${service.name} 요금제 & 할인 꿀팁 정리`,
    priceLine,
    tipLine,
    '결제 전에 통신사·카드·연간 할인부터 챙겨보세요!',
  ].filter(Boolean);

  return {
    itemId: serviceItemId(service.id),
    title: `${service.name} 구독 할인 정리`,
    subtitle: best?.offer.badgeText ?? service.tagline,
    url,
    message: lines.join('\n'),
    hashtags: ['구독두꺼비', '구독할인', service.name.replace(/\s+/g, '')],
  };
}

/**
 * 할인 꿀팁 맞춤 공유 페이로드 생성
 */
export function buildDiscountSharePayload(
  service: Pick<SubscriptionService, 'id' | 'slug' | 'name'>,
  offer: DiscountOffer,
  siteOrigin?: string,
): SharePayload {
  const origin = normalizeOrigin(siteOrigin);
  const url = `${origin}/services/${service.slug}/`;
  const condLine = offer.conditions[0] ? `조건: ${offer.conditions[0]}` : '';

  const lines = [
    `[구독 두꺼비] ${service.name} 할인 꿀팁 공유해요!`,
    `${offer.title}`,
    offer.summary,
    condLine,
  ].filter(Boolean);

  return {
    itemId: discountItemId(offer.id),
    title: `${service.name} · ${offer.title}`,
    subtitle: offer.badgeText ?? offer.summary,
    url,
    message: lines.join('\n'),
    hashtags: ['구독두꺼비', '구독절약', service.name.replace(/\s+/g, '')],
  };
}

/**
 * 블로그 글 맞춤 공유 페이로드 생성
 */
export function buildBlogSharePayload(
  post: Pick<BlogPost, 'slug' | 'title' | 'summary' | 'tags'>,
  siteOrigin?: string,
): SharePayload {
  const origin = normalizeOrigin(siteOrigin);
  const url = `${origin}/blog/${post.slug}/`;
  const hashtags = (post.tags ?? [])
    .map((t) => t.replace(/^#/, '').trim())
    .filter(Boolean)
    .slice(0, 4);

  const message = [
    `[구독 두꺼비 가이드] ${post.title}`,
    post.summary,
    '고정비 아끼는 데 도움 될 것 같아 공유해요!',
  ].join('\n');

  return {
    itemId: blogItemId(post.slug),
    title: post.title,
    subtitle: post.summary,
    url,
    message,
    hashtags: hashtags.length > 0 ? hashtags : ['구독두꺼비', '고정비절약'],
  };
}

/**
 * 구독 두꺼비 메인 사이트 공유 페이로드 생성
 */
export function buildHomeSharePayload(
  serviceCount: number,
  discountCount: number,
  siteOrigin?: string,
): SharePayload {
  const origin = normalizeOrigin(siteOrigin);
  const url = `${origin}/`;

  const message = [
    '매달 나가는 구독료, 결제 전에 여기 한 번 확인해 보세요!',
    `구독 두꺼비에서 주요 서비스 ${serviceCount}종 요금과 할인 꿀팁 ${discountCount}건을 한눈에 비교할 수 있어요.`,
    '유독·T우주·KT 구독·네이버 멤버십·공동구독까지 깔끔하게 정리돼 있습니다.',
  ].join('\n');

  return {
    itemId: HOME_ITEM_ID,
    title: '구독 두꺼비 — 구독료·결합·할인 꿀팁 비교',
    subtitle: `서비스 ${serviceCount}종 · 할인 꿀팁 ${discountCount}건`,
    url,
    message,
    hashtags: ['구독두꺼비', '고정비절약', 'OTT할인', 'AI구독'],
  };
}
