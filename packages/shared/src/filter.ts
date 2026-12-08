import type { DiscountOffer, SubscriptionPlan } from './schema.ts';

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
