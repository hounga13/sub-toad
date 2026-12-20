import { z } from 'zod';

/**
 * 구독 서비스 카테고리
 */
export const ServiceCategorySchema = z.enum([
  'OTT',
  'MUSIC',
  'AI',
  'CLOUD',
  'MEMBERSHIP',
  'READING',
  'BUNDLE',
]);
export type ServiceCategory = z.infer<typeof ServiceCategorySchema>;

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  OTT: 'OTT · 영상',
  MUSIC: '음악',
  AI: 'AI · 생산성',
  CLOUD: '클라우드',
  MEMBERSHIP: '멤버십 · 쇼핑',
  READING: '생활 · 도서',
  BUNDLE: '결합 · 할인 플랫폼',
};

/**
 * 할인 유형
 */
export const DiscountCategorySchema = z.enum([
  'CARRIER',
  'CARD',
  'STUDENT',
  'FAMILY',
  'ANNUAL',
  'PROMO',
]);
export type DiscountCategory = z.infer<typeof DiscountCategorySchema>;

export const DISCOUNT_CATEGORY_LABELS: Record<DiscountCategory, string> = {
  CARRIER: '통신사 결합',
  CARD: '카드 할인',
  STUDENT: '학생 할인',
  FAMILY: '가족 · 공유',
  ANNUAL: '연간 결제',
  PROMO: '프로모션',
};

/**
 * 할인 계산 방식
 */
export const DiscountCalculationTypeSchema = z.enum([
  'PERCENT',
  'FIXED_KRW',
  'FREE_MONTHS',
  'BUNDLE',
]);
export type DiscountCalculationType = z.infer<typeof DiscountCalculationTypeSchema>;

/**
 * 외부 링크 유효성 상태
 */
export const LinkStatusSchema = z.enum([
  'OK',
  'EXPIRING',
  'BROKEN',
  'UNVERIFIED',
]);
export type LinkStatus = z.infer<typeof LinkStatusSchema>;

export const LINK_STATUS_LABELS: Record<LinkStatus, string> = {
  OK: '정상 확인',
  EXPIRING: '만료 임박',
  BROKEN: '점검 필요',
  UNVERIFIED: '확인 대기',
};

/**
 * 환율 정보 스키마 (USD -> KRW 기준)
 */
export const FxRatesSchema = z.object({
  base: z.literal('USD'),
  rates: z.object({
    KRW: z.number().positive(),
  }),
  source: z.string(),
  fetchedAt: z.string(),
  isFallback: z.boolean().default(false),
});
export type FxRates = z.infer<typeof FxRatesSchema>;

/**
 * 요금제 스키마
 */
export const SubscriptionPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  billingCycle: z.enum(['MONTHLY', 'YEARLY']),
  currency: z.enum(['KRW', 'USD']),
  price: z.number().nonnegative(),
  maxMembers: z.number().int().positive().default(1),
  isFamilyOrShared: z.boolean().default(false),
  includedServiceIds: z.array(z.string()).optional(),
  features: z.array(z.string()),
  sourceUrl: z.string().url(),
  lastVerifiedAt: z.string(),
  notes: z.string().optional(),
});
export type SubscriptionPlan = z.infer<typeof SubscriptionPlanSchema>;

/**
 * 할인 혜택 스키마
 */
export const DiscountOfferSchema = z.object({
  id: z.string(),
  serviceId: z.string(),
  title: z.string(),
  type: DiscountCategorySchema,
  discountType: DiscountCalculationTypeSchema,
  /**
   * PERCENT: 0~100 비율, FIXED_KRW: 월 정액 할인(KRW), FREE_MONTHS: 무료 개월 수, BUNDLE: 참고용 체감 절감액(KRW)
   */
  discountValue: z.number().nonnegative(),
  summary: z.string(),
  badgeText: z.string().optional(),
  applicablePlanIds: z.array(z.string()).optional(),
  includedServiceIds: z.array(z.string()).optional(),
  conditions: z.array(z.string()),
  caveats: z.array(z.string()),
  startsAt: z.string().optional(),
  expiresAt: z.string().optional(),
  url: z.string().url(),
  isAffiliate: z.boolean().default(false),
  linkStatus: LinkStatusSchema.default('OK'),
  httpStatus: z.number().int().optional(),
  lastVerifiedAt: z.string(),
});
export type DiscountOffer = z.infer<typeof DiscountOfferSchema>;

/**
 * 구독 서비스 스키마
 */
export const SubscriptionServiceSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  englishName: z.string(),
  category: ServiceCategorySchema,
  tagline: z.string(),
  officialUrl: z.string().url(),
  pricingUrl: z.string().url(),
  brandColor: z.string(),
  plans: z.array(SubscriptionPlanSchema).min(1),
  discounts: z.array(DiscountOfferSchema),
});
export type SubscriptionService = z.infer<typeof SubscriptionServiceSchema>;

/**
 * 전체 카탈로그 저장소 스키마
 */
export const CatalogSchema = z.object({
  version: z.number().int().positive(),
  updatedAt: z.string(),
  services: z.array(SubscriptionServiceSchema),
});
export type Catalog = z.infer<typeof CatalogSchema>;

/**
 * 일일 비교용 가격 스냅샷 스키마
 */
export const PlanSnapshotEntrySchema = z.object({
  serviceId: z.string(),
  serviceName: z.string(),
  planId: z.string(),
  planName: z.string(),
  billingCycle: z.enum(['MONTHLY', 'YEARLY']),
  currency: z.enum(['KRW', 'USD']),
  price: z.number().nonnegative(),
  monthlyEquivalentKrw: z.number().nonnegative(),
  sourceUrl: z.string(),
});
export type PlanSnapshotEntry = z.infer<typeof PlanSnapshotEntrySchema>;

export const DiscountSnapshotEntrySchema = z.object({
  discountId: z.string(),
  serviceId: z.string(),
  title: z.string(),
  url: z.string(),
  expiresAt: z.string().optional(),
  linkStatus: LinkStatusSchema,
});
export type DiscountSnapshotEntry = z.infer<typeof DiscountSnapshotEntrySchema>;

export const PriceSnapshotSchema = z.object({
  date: z.string(),
  capturedAt: z.string(),
  usdToKrw: z.number().positive(),
  plans: z.array(PlanSnapshotEntrySchema),
  discounts: z.array(DiscountSnapshotEntrySchema),
});
export type PriceSnapshot = z.infer<typeof PriceSnapshotSchema>;

/**
 * 일일 변경 감지 이벤트 스키마
 */
export const ChangeEventTypeSchema = z.enum([
  'PRICE_INCREASE',
  'PRICE_DECREASE',
  'NEW_DISCOUNT',
  'DISCOUNT_EXPIRING',
  'LINK_CHANGED',
  'LINK_BROKEN',
]);
export type ChangeEventType = z.infer<typeof ChangeEventTypeSchema>;

export const ChangeEventSchema = z.object({
  id: z.string(),
  batchId: z.string(),
  detectedAt: z.string(),
  type: ChangeEventTypeSchema,
  serviceId: z.string(),
  serviceName: z.string(),
  targetId: z.string(),
  targetName: z.string(),
  summary: z.string(),
  previousValue: z.string().optional(),
  currentValue: z.string().optional(),
  sourceUrl: z.string(),
  severity: z.enum(['INFO', 'POSITIVE', 'WARNING', 'CRITICAL']),
});
export type ChangeEvent = z.infer<typeof ChangeEventSchema>;

/**
 * 결합 플랫폼 크롤러 상태 리포트 스키마
 */
export const ScraperStatusEntrySchema = z.object({
  adapterId: z.string(),
  platformName: z.string(),
  targetUrl: z.string(),
  status: z.enum(['OK', 'BLOCKED_OR_SPA', 'SKIPPED', 'ERROR']),
  httpStatus: z.number().int().optional(),
  detectedPriceCount: z.number().int().nonnegative(),
  detectedKeywords: z.array(z.string()),
  checkedAt: z.string(),
  note: z.string(),
});
export type ScraperStatusEntry = z.infer<typeof ScraperStatusEntrySchema>;

/**
 * 일일 갱신 배치 관측 로그 스키마
 */
export const DailyUpdateBatchSchema = z.object({
  id: z.string(),
  startedAt: z.string(),
  finishedAt: z.string(),
  status: z.enum(['SUCCESS', 'PARTIAL_FALLBACK', 'FAILED']),
  usdToKrw: z.number().positive(),
  fxFallbackUsed: z.boolean(),
  catalogFallbackUsed: z.boolean(),
  servicesChecked: z.number().int().nonnegative(),
  plansChecked: z.number().int().nonnegative(),
  discountsChecked: z.number().int().nonnegative(),
  linksOk: z.number().int().nonnegative(),
  linksExpiring: z.number().int().nonnegative(),
  linksBroken: z.number().int().nonnegative(),
  changesDetected: z.number().int().nonnegative(),
  generatedContents: z.number().int().nonnegative(),
  publishedContents: z.number().int().nonnegative(),
  notes: z.array(z.string()),
  scraperReports: z.array(ScraperStatusEntrySchema).optional(),
});
export type DailyUpdateBatch = z.infer<typeof DailyUpdateBatchSchema>;

/**
 * 홍보 콘텐츠 근거 팩트 & 가드레일 리포트 스키마
 */
export const PromoFactSchema = z.object({
  serviceName: z.string(),
  label: z.string(),
  numericValue: z.number().optional(),
  unit: z.enum(['KRW', 'PERCENT', 'MONTHS', 'TEXT']),
  sourceUrl: z.string(),
  lastVerifiedAt: z.string(),
});
export type PromoFact = z.infer<typeof PromoFactSchema>;

export const GuardrailReportSchema = z.object({
  passed: z.boolean(),
  violations: z.array(z.string()),
  warnings: z.array(z.string()),
  checkedFactsCount: z.number().int().nonnegative(),
});
export type GuardrailReport = z.infer<typeof GuardrailReportSchema>;

export const PromoChannelSchema = z.enum(['BLOG', 'X', 'THREADS']);
export type PromoChannel = z.infer<typeof PromoChannelSchema>;

export const PROMO_CHANNEL_LABELS: Record<PromoChannel, string> = {
  BLOG: '블로그 (Markdown · HTML)',
  X: 'X (트위터)',
  THREADS: '스레드 (Threads)',
};

export const PromoStatusSchema = z.enum([
  'DRAFT',
  'APPROVED',
  'PUBLISHED',
  'FAILED',
]);
export type PromoStatus = z.infer<typeof PromoStatusSchema>;

export const PublishModeSchema = z.enum(['DRAFT', 'AUTO_PUBLISH']);
export type PublishMode = z.infer<typeof PublishModeSchema>;

export const PromoContentSchema = z.object({
  id: z.string(),
  batchId: z.string(),
  createdAt: z.string(),
  channel: PromoChannelSchema,
  title: z.string(),
  bodyMarkdown: z.string(),
  bodyHtml: z.string().optional(),
  plainText: z.string(),
  hashtags: z.array(z.string()),
  facts: z.array(PromoFactSchema),
  guardrailReport: GuardrailReportSchema,
  publishMode: PublishModeSchema,
  status: PromoStatusSchema,
  publishedAt: z.string().optional(),
  externalUrl: z.string().optional(),
  errorMessage: z.string().optional(),
});
export type PromoContent = z.infer<typeof PromoContentSchema>;

/**
 * 자체 SEO 블로그(/blog/) 카테고리 및 포스트 스키마
 */
export const BlogCategorySchema = z.enum([
  'DAILY_CHECK',
  'GUIDE',
  'BUNDLE_TIP',
  'EVENT',
]);
export type BlogCategory = z.infer<typeof BlogCategorySchema>;

export const BLOG_CATEGORY_LABELS: Record<BlogCategory, string> = {
  DAILY_CHECK: '오늘의 구독 체크',
  GUIDE: '절약 가이드',
  BUNDLE_TIP: '결합·공유 꿀팁',
  EVENT: '시즌·학생 혜택',
};

export const BlogPostSchema = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  category: BlogCategorySchema,
  tags: z.array(z.string()),
  bodyMarkdown: z.string(),
  bodyHtml: z.string(),
  publishedAt: z.string(),
  updatedAt: z.string(),
  sourcePromoId: z.string().optional(),
  relatedServiceSlugs: z.array(z.string()).default([]),
});
export type BlogPost = z.infer<typeof BlogPostSchema>;
