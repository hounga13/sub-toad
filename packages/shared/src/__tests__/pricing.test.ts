import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscountedMonthlyKrw,
  getAnnualSavings,
  getMonthlyEquivalentKrw,
  getPerPersonMonthlyKrw,
  isOfferApplicableToPlan,
  pickBestDiscountForPlan,
  pickBestDiscountForService,
  toKrw,
} from '../pricing.ts';
import type { SubscriptionPlan, SubscriptionService } from '../schema.ts';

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

  it('pickBestDiscountForService는 만료 할인을 제외하고 최대 할인율 혜택을 1위로 선정한다', () => {
    const now = new Date('2026-12-10T09:00:00+09:00');
    const ytService: SubscriptionService = {
      id: 'youtube-premium',
      slug: 'youtube-premium',
      name: '유튜브 프리미엄',
      englishName: 'YouTube Premium',
      category: 'OTT',
      tagline: '무광고 시청',
      officialUrl: 'https://www.youtube.com/premium',
      pricingUrl: 'https://www.youtube.com/premium',
      brandColor: '#FF0000',
      plans: [
        {
          id: 'yt-individual',
          name: '개인 (웹 결제)',
          billingCycle: 'MONTHLY',
          currency: 'KRW',
          price: 14900,
          maxMembers: 1,
          isFamilyOrShared: false,
          features: ['무광고'],
          sourceUrl: 'https://www.youtube.com/premium',
          lastVerifiedAt: '2026-12-10T07:00:00+09:00',
        },
      ],
      discounts: [
        {
          id: 'yt-skt-udok',
          serviceId: 'youtube-premium',
          title: 'T 우주 -1,000원',
          type: 'CARRIER',
          discountType: 'FIXED_KRW',
          discountValue: 1000,
          summary: '월 1,000원 절감',
          badgeText: 'T우주 -1,000원',
          applicablePlanIds: ['yt-individual'],
          conditions: ['T우주'],
          caveats: [],
          url: 'https://www.sktuniverse.co.kr/',
          isAffiliate: false,
          linkStatus: 'OK',
          lastVerifiedAt: '2026-12-10T07:00:00+09:00',
        },
        {
          id: 'yt-expired-promo',
          serviceId: 'youtube-premium',
          title: '종료된 반값 프로모션',
          type: 'PROMO',
          discountType: 'PERCENT',
          discountValue: 50,
          summary: '만료됨',
          badgeText: '50%↓',
          applicablePlanIds: ['yt-individual'],
          conditions: ['기간한정'],
          caveats: [],
          expiresAt: '2026-12-01T23:59:59+09:00',
          url: 'https://www.youtube.com/premium',
          isAffiliate: false,
          linkStatus: 'EXPIRING',
          lastVerifiedAt: '2026-12-10T07:00:00+09:00',
        },
        {
          id: 'yt-card-kb',
          serviceId: 'youtube-premium',
          title: 'OTT 특화 카드 30% 청구할인',
          type: 'CARD',
          discountType: 'PERCENT',
          discountValue: 30,
          summary: '월 최대 30% 청구할인',
          badgeText: '카드 최대 30%↓',
          applicablePlanIds: ['yt-individual'],
          conditions: ['전월 실적'],
          caveats: [],
          url: 'https://www.youtube.com/premium',
          isAffiliate: false,
          linkStatus: 'OK',
          lastVerifiedAt: '2026-12-10T07:00:00+09:00',
        },
      ],
    };

    const best = pickBestDiscountForService(ytService, 1420, now);
    assert.ok(best);
    assert.equal(best.offer.id, 'yt-card-kb');
    assert.equal(best.effectiveDiscountPercent, 30);
  });

  it('pickBestDiscountForPlan은 해당 요금제에 적용 가능한 최대 절감 할인을 반환한다', () => {
    const now = new Date('2026-12-10T09:00:00+09:00');
    const plan: SubscriptionPlan = {
      id: 'tving-standard-monthly',
      name: '스탠다드 (월간)',
      billingCycle: 'MONTHLY',
      currency: 'KRW',
      price: 13500,
      maxMembers: 2,
      isFamilyOrShared: true,
      features: [],
      sourceUrl: 'https://www.tving.com/pass',
      lastVerifiedAt: '2026-12-10T07:00:00+09:00',
    };
    const discounts = [
      {
        id: 'tving-annual-26',
        serviceId: 'tving',
        title: '연간 27%↓',
        type: 'ANNUAL' as const,
        discountType: 'PERCENT' as const,
        discountValue: 27,
        summary: '연간 절감',
        applicablePlanIds: ['tving-standard-monthly'],
        conditions: [],
        caveats: [],
        url: 'https://www.tving.com/pass',
        isAffiliate: false,
        linkStatus: 'OK' as const,
        lastVerifiedAt: '2026-12-10T07:00:00+09:00',
      },
      {
        id: 'tving-season-promo',
        serviceId: 'tving',
        title: '연말 특가 45%↓',
        type: 'PROMO' as const,
        discountType: 'PERCENT' as const,
        discountValue: 45,
        summary: '연말 특가',
        applicablePlanIds: ['tving-standard-monthly'],
        conditions: [],
        caveats: [],
        expiresAt: '2026-12-31T23:59:59+09:00',
        url: 'https://www.tving.com/pass',
        isAffiliate: false,
        linkStatus: 'OK' as const,
        lastVerifiedAt: '2026-12-10T07:00:00+09:00',
      },
    ];

    const best = pickBestDiscountForPlan(plan, discounts, 1420, now);
    assert.ok(best);
    assert.equal(best.id, 'tving-season-promo');
  });
});
