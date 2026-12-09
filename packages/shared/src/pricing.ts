import type {
  DiscountOffer,
  SubscriptionPlan,
  SubscriptionService,
} from './schema.ts';

/**
 * 금액을 원화(KRW)로 환산하고 10원 단위로 반올림합니다.
 */
export function toKrw(
  amount: number,
  currency: 'KRW' | 'USD',
  usdToKrw: number,
): number {
  if (currency === 'KRW') {
    return Math.round(amount / 10) * 10;
  }
  return Math.round((amount * usdToKrw) / 10) * 10;
}

/**
 * 요금제의 월간 환산 가격(KRW)을 계산합니다.
 */
export function getMonthlyEquivalentKrw(
  plan: Pick<SubscriptionPlan, 'price' | 'currency' | 'billingCycle'>,
  usdToKrw: number,
): number {
  const totalKrw = toKrw(plan.price, plan.currency, usdToKrw);
  if (plan.billingCycle === 'YEARLY') {
    return Math.round(totalKrw / 12 / 10) * 10;
  }
  return totalKrw;
}

/**
 * 공유/패밀리 요금제의 1인당 체감 월 요금(KRW)을 계산합니다.
 */
export function getPerPersonMonthlyKrw(
  plan: Pick<
    SubscriptionPlan,
    'price' | 'currency' | 'billingCycle' | 'maxMembers'
  >,
  usdToKrw: number,
): number {
  const monthlyKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
  const members = Math.max(1, plan.maxMembers || 1);
  return Math.round(monthlyKrw / members / 10) * 10;
}

export interface AnnualSavingsResult {
  monthlyPlanId: string;
  yearlyPlanId: string;
  monthlyAnnualizedKrw: number;
  yearlyTotalKrw: number;
  savingsKrw: number;
  savingsPercent: number;
}

/**
 * 동일 서비스 내 월간 요금제와 연간 요금제를 비교해 연간 절감액과 절감률을 계산합니다.
 * 가장 큰 연간 절감액을 제공하는 조합을 반환합니다.
 */
export function getAnnualSavings(
  plans: SubscriptionPlan[],
  usdToKrw: number,
): AnnualSavingsResult | null {
  const monthlyPlans = plans.filter((p) => p.billingCycle === 'MONTHLY');
  const yearlyPlans = plans.filter((p) => p.billingCycle === 'YEARLY');

  if (monthlyPlans.length === 0 || yearlyPlans.length === 0) {
    return null;
  }

  let best: AnnualSavingsResult | null = null;

  for (const yearly of yearlyPlans) {
    const yearlyTotalKrw = toKrw(yearly.price, yearly.currency, usdToKrw);
    // 인원수가 같은 월간 요금제 우선 매칭, 없으면 첫 번째 월간 요금제 사용
    const matchingMonthly =
      monthlyPlans.find((m) => m.maxMembers === yearly.maxMembers) ??
      monthlyPlans[0];
    if (!matchingMonthly) continue;

    const monthlyAnnualizedKrw =
      toKrw(matchingMonthly.price, matchingMonthly.currency, usdToKrw) * 12;
    const savingsKrw = Math.max(0, monthlyAnnualizedKrw - yearlyTotalKrw);
    if (savingsKrw <= 0) continue;

    const savingsPercent = Math.round((savingsKrw / monthlyAnnualizedKrw) * 100);
    if (!best || savingsKrw > best.savingsKrw) {
      best = {
        monthlyPlanId: matchingMonthly.id,
        yearlyPlanId: yearly.id,
        monthlyAnnualizedKrw,
        yearlyTotalKrw,
        savingsKrw,
        savingsPercent,
      };
    }
  }

  return best;
}

export interface DiscountedPriceResult {
  baseMonthlyKrw: number;
  discountedMonthlyKrw: number;
  monthlySavingsKrw: number;
  annualSavingsKrw: number;
  effectiveDiscountPercent: number;
  applied: boolean;
  isBundleBenefit: boolean;
}

/**
 * 특정 요금제에 해당 할인 혜택을 적용할 수 있는지 검증합니다.
 * - applicablePlanIds가 지정된 경우 해당 요금제 ID가 포함될 때만 적용 가능
 * - 이미 연간 결제(YEARLY)인 요금제에는 연간 할인(ANNUAL) 및 무료 개월 수(FREE_MONTHS) 이중 적용 차단
 */
export function isOfferApplicableToPlan(
  plan: Pick<SubscriptionPlan, 'id' | 'billingCycle'>,
  offer: Pick<DiscountOffer, 'applicablePlanIds' | 'type' | 'discountType'>,
): boolean {
  if (offer.applicablePlanIds && offer.applicablePlanIds.length > 0) {
    if (!offer.applicablePlanIds.includes(plan.id)) {
      return false;
    }
  }
  if (
    plan.billingCycle === 'YEARLY' &&
    (offer.type === 'ANNUAL' || offer.discountType === 'FREE_MONTHS')
  ) {
    return false;
  }
  return true;
}

/**
 * 특정 할인 혜택을 월간 요금에 적용했을 때의 체감 월 요금과 절감액을 계산합니다.
 * - plan을 전달하면 해당 요금제 적용 가능 여부를 먼저 검증해 이중 차감을 방지합니다.
 * - BUNDLE 타입은 부가 서비스 포함 가치이므로 실제 결제 요금을 차감하지 않습니다.
 */
export function calculateDiscountedMonthlyKrw(
  baseMonthlyKrw: number,
  offer: Pick<
    DiscountOffer,
    'discountType' | 'discountValue' | 'applicablePlanIds' | 'type'
  >,
  plan?: Pick<SubscriptionPlan, 'id' | 'billingCycle'>,
): DiscountedPriceResult {
  if (baseMonthlyKrw <= 0) {
    return {
      baseMonthlyKrw: 0,
      discountedMonthlyKrw: 0,
      monthlySavingsKrw: 0,
      annualSavingsKrw: 0,
      effectiveDiscountPercent: 0,
      applied: false,
      isBundleBenefit: offer.discountType === 'BUNDLE',
    };
  }

  if (plan && !isOfferApplicableToPlan(plan, offer)) {
    return {
      baseMonthlyKrw,
      discountedMonthlyKrw: baseMonthlyKrw,
      monthlySavingsKrw: 0,
      annualSavingsKrw: 0,
      effectiveDiscountPercent: 0,
      applied: false,
      isBundleBenefit: false,
    };
  }

  if (offer.discountType === 'BUNDLE') {
    return {
      baseMonthlyKrw,
      discountedMonthlyKrw: baseMonthlyKrw,
      monthlySavingsKrw: 0,
      annualSavingsKrw: 0,
      effectiveDiscountPercent: 0,
      applied: true,
      isBundleBenefit: true,
    };
  }

  let discounted = baseMonthlyKrw;

  switch (offer.discountType) {
    case 'PERCENT': {
      const rate = Math.min(100, Math.max(0, offer.discountValue));
      discounted = Math.round((baseMonthlyKrw * (1 - rate / 100)) / 10) * 10;
      break;
    }
    case 'FIXED_KRW': {
      discounted = Math.max(
        0,
        Math.round((baseMonthlyKrw - offer.discountValue) / 10) * 10,
      );
      break;
    }
    case 'FREE_MONTHS': {
      // 연간(12개월) 기준 무료 개월 수 비율만큼 월 체감가 환산
      const freeMonths = Math.min(12, Math.max(0, offer.discountValue));
      const paidRatio = Math.max(0, (12 - freeMonths) / 12);
      discounted = Math.round((baseMonthlyKrw * paidRatio) / 10) * 10;
      break;
    }
  }

  const monthlySavingsKrw = Math.max(0, baseMonthlyKrw - discounted);
  const annualSavingsKrw = monthlySavingsKrw * 12;
  const effectiveDiscountPercent = Math.round(
    (monthlySavingsKrw / baseMonthlyKrw) * 100,
  );

  return {
    baseMonthlyKrw,
    discountedMonthlyKrw: discounted,
    monthlySavingsKrw,
    annualSavingsKrw,
    effectiveDiscountPercent,
    applied: true,
    isBundleBenefit: false,
  };
}

export interface RankedDiscount {
  offer: DiscountOffer;
  targetPlan: SubscriptionPlan;
  effectiveDiscountPercent: number;
  monthlySavingsKrw: number;
  estimatedValueKrw: number;
  isBundleBenefit: boolean;
}

/**
 * 만료 시각(expiresAt)이 현재 시점보다 지났는지 확인합니다.
 */
export function isOfferExpired(
  offer: Pick<DiscountOffer, 'expiresAt'>,
  now: Date = new Date(),
): boolean {
  if (!offer.expiresAt) return false;
  const expiryTime = Date.parse(offer.expiresAt);
  if (Number.isNaN(expiryTime)) return false;
  return expiryTime < now.getTime();
}

/**
 * 서비스 내 모든 유효한 할인을 실제 할인율·절감액 기준 내림차순으로 정렬합니다.
 * - 만료된 할인은 제외합니다.
 * - 직접 청구액 절감 할인(PERCENT / FIXED_KRW / FREE_MONTHS)을 부가 결합 가치(BUNDLE)보다 우선합니다.
 */
export function rankServiceDiscounts(
  service: SubscriptionService,
  usdToKrw: number,
  now: Date = new Date(),
): RankedDiscount[] {
  if (service.plans.length === 0 || service.discounts.length === 0) {
    return [];
  }

  const defaultPlan =
    service.plans.find((p) => p.billingCycle === 'MONTHLY') ??
    service.plans[0]!;

  const ranked: RankedDiscount[] = [];

  for (const offer of service.discounts) {
    if (isOfferExpired(offer, now)) continue;

    const matchedByIds =
      offer.applicablePlanIds && offer.applicablePlanIds.length > 0
        ? service.plans.filter(
            (p) =>
              offer.applicablePlanIds!.includes(p.id) &&
              isOfferApplicableToPlan(p, offer),
          )
        : service.plans.filter((p) => isOfferApplicableToPlan(p, offer));

    const candidates = matchedByIds.length > 0 ? matchedByIds : [defaultPlan];

    let bestForOffer: RankedDiscount | null = null;
    for (const candidate of candidates) {
      const baseMonthlyKrw = getMonthlyEquivalentKrw(candidate, usdToKrw);
      const calc = calculateDiscountedMonthlyKrw(
        baseMonthlyKrw,
        offer,
        candidate,
      );
      const estimatedValueKrw =
        calc.isBundleBenefit || calc.monthlySavingsKrw === 0
          ? offer.discountValue
          : calc.monthlySavingsKrw;

      const entry: RankedDiscount = {
        offer,
        targetPlan: candidate,
        effectiveDiscountPercent: calc.effectiveDiscountPercent,
        monthlySavingsKrw: calc.monthlySavingsKrw,
        estimatedValueKrw,
        isBundleBenefit: calc.isBundleBenefit,
      };

      if (
        !bestForOffer ||
        entry.effectiveDiscountPercent > bestForOffer.effectiveDiscountPercent ||
        (entry.effectiveDiscountPercent ===
          bestForOffer.effectiveDiscountPercent &&
          entry.monthlySavingsKrw > bestForOffer.monthlySavingsKrw)
      ) {
        bestForOffer = entry;
      }
    }

    if (bestForOffer) {
      ranked.push(bestForOffer);
    }
  }

  return ranked.sort((a, b) => {
    const aDirect = !a.isBundleBenefit && a.monthlySavingsKrw > 0 ? 1 : 0;
    const bDirect = !b.isBundleBenefit && b.monthlySavingsKrw > 0 ? 1 : 0;
    if (aDirect !== bDirect) return bDirect - aDirect;

    if (aDirect === 1) {
      if (b.effectiveDiscountPercent !== a.effectiveDiscountPercent) {
        return b.effectiveDiscountPercent - a.effectiveDiscountPercent;
      }
      if (b.monthlySavingsKrw !== a.monthlySavingsKrw) {
        return b.monthlySavingsKrw - a.monthlySavingsKrw;
      }
    }

    return b.estimatedValueKrw - a.estimatedValueKrw;
  });
}

/**
 * 서비스 대표 카드(메인 대시보드 등)에 표시할 최대 할인 혜택 1건을 반환합니다.
 */
export function pickBestDiscountForService(
  service: SubscriptionService,
  usdToKrw: number,
  now: Date = new Date(),
): RankedDiscount | null {
  return rankServiceDiscounts(service, usdToKrw, now)[0] ?? null;
}

/**
 * 특정 요금제에 적용 가능한 유효 할인 중 월 절감액이 가장 큰 혜택을 반환합니다.
 */
export function pickBestDiscountForPlan(
  plan: SubscriptionPlan,
  discounts: DiscountOffer[],
  usdToKrw: number,
  now: Date = new Date(),
): DiscountOffer | null {
  const baseMonthlyKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
  const candidates = discounts
    .filter((d) => !isOfferExpired(d, now) && isOfferApplicableToPlan(plan, d))
    .map((offer) => {
      const calc = calculateDiscountedMonthlyKrw(baseMonthlyKrw, offer, plan);
      return {
        offer,
        isDirect: !calc.isBundleBenefit && calc.monthlySavingsKrw > 0 ? 1 : 0,
        monthlySavingsKrw: calc.monthlySavingsKrw,
        discountValue: offer.discountValue,
      };
    })
    .sort((a, b) => {
      if (b.isDirect !== a.isDirect) return b.isDirect - a.isDirect;
      if (b.monthlySavingsKrw !== a.monthlySavingsKrw) {
        return b.monthlySavingsKrw - a.monthlySavingsKrw;
      }
      return b.discountValue - a.discountValue;
    });

  return candidates[0]?.offer ?? null;
}

/**
 * 원화 금액 포맷터 (예: 13,500원)
 */
export function formatKrw(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

/**
 * 원래 통화 포맷터 (예: $20.00 또는 13,500원)
 */
export function formatNativePrice(
  price: number,
  currency: 'KRW' | 'USD',
): string {
  if (currency === 'USD') {
    return `$${price.toFixed(price % 1 === 0 ? 0 : 2)}`;
  }
  return formatKrw(price);
}
