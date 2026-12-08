import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscountedMonthlyKrw,
  getAnnualSavings,
  getMonthlyEquivalentKrw,
  getPerPersonMonthlyKrw,
  isOfferApplicableToPlan,
  toKrw,
} from '../pricing.ts';
import type { SubscriptionPlan } from '../schema.ts';

describe('pricing 유틸리티', () => {
  it('USD 금액을 KRW 10원 단위로 환산한다', () => {
    assert.equal(toKrw(20, 'USD', 1420), 28400);
    assert.equal(toKrw(13500, 'KRW', 1420), 13500);
  });

  it('연간 요금제의 월간 환산가를 계산한다', () => {
    const plan: SubscriptionPlan = {
      id: 'p1',
      name: '연간 플랜',
      billingCycle: 'YEARLY',
      currency: 'KRW',
      price: 118800,
      maxMembers: 1,
      isFamilyOrShared: false,
      features: [],
      sourceUrl: 'https://example.com',
      lastVerifiedAt: '2026-12-08T07:00:00+09:00',
    };
    assert.equal(getMonthlyEquivalentKrw(plan, 1420), 9900);
  });

  it('공유/패밀리 요금제의 1인당 월 체감가를 계산한다', () => {
    const plan: SubscriptionPlan = {
      id: 'p2',
      name: '프리미엄 4인',
      billingCycle: 'MONTHLY',
      currency: 'KRW',
      price: 17000,
      maxMembers: 4,
      isFamilyOrShared: true,
      features: [],
      sourceUrl: 'https://example.com',
      lastVerifiedAt: '2026-12-08T07:00:00+09:00',
    };
    assert.equal(getPerPersonMonthlyKrw(plan, 1420), 4250);
  });

  it('월간 대비 연간 결제 절감액과 절감률을 계산한다', () => {
    const plans: SubscriptionPlan[] = [
      {
        id: 'm1',
        name: '월간',
        billingCycle: 'MONTHLY',
        currency: 'KRW',
        price: 12000,
        maxMembers: 1,
        isFamilyOrShared: false,
        features: [],
        sourceUrl: 'https://example.com',
        lastVerifiedAt: '2026-12-08T07:00:00+09:00',
      },
      {
        id: 'y1',
        name: '연간',
        billingCycle: 'YEARLY',
        currency: 'KRW',
        price: 115200,
        maxMembers: 1,
        isFamilyOrShared: false,
        features: [],
        sourceUrl: 'https://example.com',
        lastVerifiedAt: '2026-12-08T07:00:00+09:00',
      },
    ];
    const result = getAnnualSavings(plans, 1420);
    assert.ok(result);
    assert.equal(result.savingsKrw, 28800);
    assert.equal(result.savingsPercent, 20);
  });

  it('할인 유형별 체감 월 요금을 계산한다', () => {
    const pct = calculateDiscountedMonthlyKrw(14900, {
      discountType: 'PERCENT',
      discountValue: 20,
      type: 'CARD',
    });
    assert.equal(pct.discountedMonthlyKrw, 11920);
    assert.equal(pct.monthlySavingsKrw, 2980);

    const fixed = calculateDiscountedMonthlyKrw(17000, {
      discountType: 'FIXED_KRW',
      discountValue: 3000,
      type: 'CARRIER',
    });
    assert.equal(fixed.discountedMonthlyKrw, 14000);

    const freeMonths = calculateDiscountedMonthlyKrw(12000, {
      discountType: 'FREE_MONTHS',
      discountValue: 2,
      type: 'PROMO',
    });
    assert.equal(freeMonths.discountedMonthlyKrw, 10000);
  });

  it('유튜브 라이트 웹(8,500원)에 iOS 대비 절감 팁이 이중 차감되지 않는다', () => {
    const webPlan = { id: 'yt-lite-web', billingCycle: 'MONTHLY' as const };
    const iosPlan = { id: 'yt-lite-ios', billingCycle: 'MONTHLY' as const };
    const offer = {
      type: 'PROMO' as const,
      discountType: 'FIXED_KRW' as const,
      discountValue: 2400,
      applicablePlanIds: ['yt-lite-ios'],
    };

    const webRes = calculateDiscountedMonthlyKrw(8500, offer, webPlan);
    assert.equal(webRes.applied, false);
    assert.equal(webRes.discountedMonthlyKrw, 8500);

    const iosRes = calculateDiscountedMonthlyKrw(10900, offer, iosPlan);
    assert.equal(iosRes.applied, true);
    assert.equal(iosRes.discountedMonthlyKrw, 8500);
  });

  it('연간 요금제에 연간 할인이 이중 적용되지 않고, BUNDLE 혜택은 요금을 임의 차감하지 않는다', () => {
    const yearlyPlan = { id: 'tving-yearly', billingCycle: 'YEARLY' as const };
    const annualOffer = {
      type: 'ANNUAL' as const,
      discountType: 'PERCENT' as const,
      discountValue: 27,
    };
    assert.equal(isOfferApplicableToPlan(yearlyPlan, annualOffer), false);

    const bundleRes = calculateDiscountedMonthlyKrw(7890, {
      type: 'PROMO',
      discountType: 'BUNDLE',
      discountValue: 5000,
    });
    assert.equal(bundleRes.isBundleBenefit, true);
    assert.equal(bundleRes.discountedMonthlyKrw, 7890);
    assert.equal(bundleRes.monthlySavingsKrw, 0);
  });
});
