import type { ScraperStatusEntry, SubscriptionPlan } from '@sub-toad/shared';

export interface ScraperContext {
  offline: boolean;
  now: Date;
}

export interface BundleScraperResult {
  report: ScraperStatusEntry;
  /**
   * 크롤러 또는 crawled-overrides.json에서 검증된 최신 요금제 패치가 있을 때만 반환
   */
  planPricePatches?: Array<{
    planId: string;
    price: number;
    notes?: string;
    lastVerifiedAt: string;
  }>;
  discoveredPlans?: SubscriptionPlan[];
}

/**
 * 결합·할인 플랫폼별 자동 크롤링/프로브 어댑터 인터페이스
 * - 신규 플랫폼 추가 시 이 인터페이스를 구현해 adapters.ts 레지스트리에 등록합니다.
 */
export interface BundleScraperAdapter {
  readonly adapterId: string;
  readonly serviceId: string;
  readonly platformName: string;
  readonly targetUrl: string;
  readonly watchKeywords: string[];
  scrape(ctx: ScraperContext): Promise<BundleScraperResult>;
}
