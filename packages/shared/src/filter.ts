import type { Catalog, DiscountOffer, SubscriptionPlan } from './schema.ts';
import { getMonthlyEquivalentKrw } from './pricing.ts';

/**
 * 요금제에 포함된 전체 서비스 ID 목록(자기 자신 + 결합 포함 서비스)을 중복 없이 반환합니다.
 */
export function getPlanIncludedServiceIds(
  serviceId: string,
  plan: Pick<SubscriptionPlan, 'includedServiceIds'>,
): string[] {
  return [...new Set([serviceId, ...(plan.includedServiceIds ?? [])])];
}

/**
 * 할인 혜택에 포함된 전체 서비스 ID 목록(자기 자신 + 결합 포함 서비스)을 중복 없이 반환합니다.
 */
export function getOfferIncludedServiceIds(
  serviceId: string,
  offer: Pick<DiscountOffer, 'includedServiceIds'>,
): string[] {
  return [...new Set([serviceId, ...(offer.includedServiceIds ?? [])])];
}

/**
 * 대상 서비스 목록이 사용자가 선택한 서비스 목록과 일치하는지 판별합니다.
 * - OR: 선택한 서비스 중 1개 이상 포함되면 true
 * - AND: 선택한 서비스가 모두 포함되어야 true
 */
export function matchIncludedServices(
  targetIds: readonly string[],
  selectedIds: readonly string[],
  mode: 'OR' | 'AND' = 'OR',
): boolean {
  if (selectedIds.length === 0) return true;
  const targetSet = new Set(targetIds);

  if (mode === 'AND') {
    return selectedIds.every((id) => targetSet.has(id));
  }
  return selectedIds.some((id) => targetSet.has(id));
}

export type RelatedBundleKind = 'CARRIER' | 'OFFICIAL' | 'SHARED';

export interface RelatedBundlePlan {
  platformId: string;
  platformSlug: string;
  platformName: string;
  platformBrandColor: string;
  bundleKind: RelatedBundleKind;
  plan: SubscriptionPlan;
  monthlyKrw: number;
  coIncludedServiceIds: string[];
}

export interface RelatedBundleOffer {
  platformId: string;
  platformSlug: string;
  platformName: string;
  platformBrandColor: string;
  bundleKind: RelatedBundleKind;
  offer: DiscountOffer;
}

export interface RelatedBundlesResult {
  plans: RelatedBundlePlan[];
  offers: RelatedBundleOffer[];
}

function classifyBundleKind(platformId: string): RelatedBundleKind {
  if (platformId === 'pickle-plus' || platformId === 'linkid') {
    return 'SHARED';
  }
  if (
    platformId === 'uplus-udok' ||
    platformId === 'skt-t-universe' ||
    platformId === 'kt-subscribe'
  ) {
    return 'CARRIER';
  }
  return 'OFFICIAL';
}

/**
 * 특정 서비스(targetServiceId)를 포함해 제공하는 타 상품 결합 및 타 계정 공동구독 목록을 역참조로 찾습니다.
 */
export function findRelatedBundlesForService(
  catalog: Catalog,
  targetServiceId: string,
  usdToKrw: number,
): RelatedBundlesResult {
  const plans: RelatedBundlePlan[] = [];
  const offers: RelatedBundleOffer[] = [];

  for (const service of catalog.services) {
    if (service.id === targetServiceId) continue;
    const bundleKind = classifyBundleKind(service.id);

    for (const plan of service.plans) {
      if (plan.includedServiceIds?.includes(targetServiceId)) {
        plans.push({
          platformId: service.id,
          platformSlug: service.slug,
          platformName: service.name,
          platformBrandColor: service.brandColor,
          bundleKind,
          plan,
          monthlyKrw: getMonthlyEquivalentKrw(plan, usdToKrw),
          coIncludedServiceIds: plan.includedServiceIds.filter(
            (id) => id !== targetServiceId,
          ),
        });
      }
    }

    for (const offer of service.discounts) {
      if (offer.includedServiceIds?.includes(targetServiceId)) {
        offers.push({
          platformId: service.id,
          platformSlug: service.slug,
          platformName: service.name,
          platformBrandColor: service.brandColor,
          bundleKind,
          offer,
        });
      }
    }
  }

  plans.sort((a, b) => {
    const aFree = a.plan.price === 0 ? 1 : 0;
    const bFree = b.plan.price === 0 ? 1 : 0;
    if (aFree !== bFree) return aFree - bFree;
    return a.monthlyKrw - b.monthlyKrw;
  });

  return { plans, offers };
}
