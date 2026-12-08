import {
  formatKrw,
  formatNativePrice,
  getDaysUntilExpiry,
  getMonthlyEquivalentKrw,
  type Catalog,
  type ChangeEvent,
  type FxRates,
  type PriceSnapshot,
} from '@sub-toad/shared';
import { formatKstDate, formatKstIso } from '../storage/jsonStore.ts';

/**
 * 현재 카탈로그와 환율을 기반으로 비교용 스냅샷을 생성합니다.
 */
export function buildPriceSnapshot(
  catalog: Catalog,
  fxRates: FxRates,
  now: Date = new Date(),
): PriceSnapshot {
  const usdToKrw = fxRates.rates.KRW;
  const plans = catalog.services.flatMap((service) =>
    service.plans.map((plan) => ({
      serviceId: service.id,
      serviceName: service.name,
      planId: plan.id,
      planName: plan.name,
      billingCycle: plan.billingCycle,
      currency: plan.currency,
      price: plan.price,
      monthlyEquivalentKrw: getMonthlyEquivalentKrw(plan, usdToKrw),
      sourceUrl: plan.sourceUrl,
    })),
  );

  const discounts = catalog.services.flatMap((service) =>
    service.discounts.map((offer) => ({
      discountId: offer.id,
      serviceId: service.id,
      title: offer.title,
      url: offer.url,
      expiresAt: offer.expiresAt,
      linkStatus: offer.linkStatus,
    })),
  );

  return {
    date: formatKstDate(now),
    capturedAt: formatKstIso(now),
    usdToKrw,
    plans,
    discounts,
  };
}

/**
 * 이전 스냅샷과 최신 카탈로그를 비교해 가격 변동·신규 할인·만료 임박·링크 이상 이벤트를 추출합니다.
 */
export function computeCatalogDiff(
  prevSnapshot: PriceSnapshot | null,
  nextCatalog: Catalog,
  fxRates: FxRates,
  batchId: string,
  now: Date = new Date(),
): ChangeEvent[] {
  const detectedAt = formatKstIso(now);
  const usdToKrw = fxRates.rates.KRW;
  const events: ChangeEvent[] = [];

  const prevPlanMap = new Map(
    (prevSnapshot?.plans ?? []).map((p) => [p.planId, p]),
  );
  const prevDiscountMap = new Map(
    (prevSnapshot?.discounts ?? []).map((d) => [d.discountId, d]),
  );

  for (const service of nextCatalog.services) {
    // 1. 요금제 가격 변동 비교
    for (const plan of service.plans) {
      const prevPlan = prevPlanMap.get(plan.id);
      if (!prevPlan) continue;

      const currentMonthlyKrw = getMonthlyEquivalentKrw(plan, usdToKrw);
      const nativeChanged = prevPlan.price !== plan.price;
      const krwDelta = currentMonthlyKrw - prevPlan.monthlyEquivalentKrw;
      // 달러 환산의 미세한 환율 변동(±100원 이하)은 노이즈 방지를 위해 원가 변동 시에만 기록
      const significantKrwChange = Math.abs(krwDelta) >= 150;

      if (nativeChanged || significantKrwChange) {
        const isIncrease = krwDelta > 0 || plan.price > prevPlan.price;
        events.push({
          id: `${batchId}-price-${plan.id}`,
          batchId,
          detectedAt,
          type: isIncrease ? 'PRICE_INCREASE' : 'PRICE_DECREASE',
          serviceId: service.id,
          serviceName: service.name,
          targetId: plan.id,
          targetName: plan.name,
          summary: nativeChanged
            ? `${service.name} '${plan.name}' 정가가 ${formatNativePrice(prevPlan.price, prevPlan.currency)}에서 ${formatNativePrice(plan.price, plan.currency)}로 ${isIncrease ? '인상' : '인하'}되었습니다.`
            : `${service.name} '${plan.name}' 원화 환산 월 요금이 환율 반영으로 ${formatKrw(prevPlan.monthlyEquivalentKrw)} → ${formatKrw(currentMonthlyKrw)}로 변동되었습니다.`,
          previousValue: formatNativePrice(prevPlan.price, prevPlan.currency),
          currentValue: formatNativePrice(plan.price, plan.currency),
          sourceUrl: plan.sourceUrl,
          severity: isIncrease ? 'WARNING' : 'POSITIVE',
        });
      }
    }

    // 2. 할인 혜택 신규 / 만료 임박 / 링크 변경 / 링크 깨짐 비교
    for (const offer of service.discounts) {
      const prevOffer = prevDiscountMap.get(offer.id);

      if (prevSnapshot && !prevOffer) {
        events.push({
          id: `${batchId}-new-discount-${offer.id}`,
          batchId,
          detectedAt,
          type: 'NEW_DISCOUNT',
          serviceId: service.id,
          serviceName: service.name,
          targetId: offer.id,
          targetName: offer.title,
          summary: `${service.name} 신규 할인 '${offer.title}'이 등록되었습니다.`,
          currentValue: offer.summary,
          sourceUrl: offer.url,
          severity: 'POSITIVE',
        });
      }

      if (prevOffer && prevOffer.url !== offer.url) {
        events.push({
          id: `${batchId}-link-changed-${offer.id}`,
          batchId,
          detectedAt,
          type: 'LINK_CHANGED',
          serviceId: service.id,
          serviceName: service.name,
          targetId: offer.id,
          targetName: offer.title,
          summary: `${service.name} '${offer.title}' 안내 링크가 변경되었습니다.`,
          previousValue: prevOffer.url,
          currentValue: offer.url,
          sourceUrl: offer.url,
          severity: 'INFO',
        });
      }

      if (offer.linkStatus === 'BROKEN') {
        events.push({
          id: `${batchId}-link-broken-${offer.id}`,
          batchId,
          detectedAt,
          type: 'LINK_BROKEN',
          serviceId: service.id,
          serviceName: service.name,
          targetId: offer.id,
          targetName: offer.title,
          summary: `${service.name} '${offer.title}' 링크 접속 이상(HTTP ${offer.httpStatus ?? '연결 실패'})이 감지되었습니다.`,
          sourceUrl: offer.url,
          severity: 'CRITICAL',
        });
      }

      const daysLeft = getDaysUntilExpiry(offer.expiresAt, now);
      if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
        events.push({
          id: `${batchId}-expiring-${offer.id}`,
          batchId,
          detectedAt,
          type: 'DISCOUNT_EXPIRING',
          serviceId: service.id,
          serviceName: service.name,
          targetId: offer.id,
          targetName: offer.title,
          summary: `${service.name} '${offer.title}' 혜택 종료가 D-${daysLeft}일 남았습니다.`,
          currentValue: `D-${daysLeft}`,
          sourceUrl: offer.url,
          severity: 'WARNING',
        });
      }
    }
  }

  return events;
}
