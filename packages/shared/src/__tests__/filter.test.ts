import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  findRelatedBundlesForService,
  getOfferIncludedServiceIds,
  getPlanIncludedServiceIds,
  matchIncludedServices,
} from '../filter.ts';
import type { Catalog } from '../schema.ts';

describe('filter 포함 서비스 매칭 유틸리티', () => {
  it('요금제 및 할인 혜택의 포함 서비스 ID를 중복 없이 반환한다', () => {
    const planIds = getPlanIncludedServiceIds('uplus-udok', {
      includedServiceIds: ['youtube-premium', 'netflix', 'youtube-premium'],
    });
    assert.deepEqual(planIds, ['uplus-udok', 'youtube-premium', 'netflix']);

    const offerIds = getOfferIncludedServiceIds('skt-t-universe', {
      includedServiceIds: ['google-ai', 'google-one'],
    });
    assert.deepEqual(offerIds, ['skt-t-universe', 'google-ai', 'google-one']);
  });

  it('OR/AND 모드로 원하는 서비스 포함 여부를 정확히 판별한다', () => {
    const target = ['uplus-udok', 'youtube-premium', 'netflix'];

    assert.equal(matchIncludedServices(target, [], 'OR'), true);
    assert.equal(matchIncludedServices(target, ['netflix', 'tving'], 'OR'), true);
    assert.equal(matchIncludedServices(target, ['tving', 'wavve'], 'OR'), false);

    assert.equal(
      matchIncludedServices(target, ['youtube-premium', 'netflix'], 'AND'),
      true,
    );
    assert.equal(
      matchIncludedServices(target, ['youtube-premium', 'tving'], 'AND'),
      false,
    );
  });

  it('findRelatedBundlesForService는 타 플랫폼 결합·공동구독 요금제를 역참조해 분류·정렬한다', () => {
    const catalog: Catalog = {
      version: 1,
      updatedAt: '2026-12-10T07:00:00+09:00',
      services: [
        {
          id: 'youtube-premium',
          slug: 'youtube-premium',
          name: '유튜브 프리미엄',
          englishName: 'YouTube Premium',
          category: 'OTT',
          tagline: '무광고',
          officialUrl: 'https://www.youtube.com/premium',
          pricingUrl: 'https://www.youtube.com/premium',
          brandColor: '#FF0000',
          plans: [
            {
              id: 'yt-individual',
              name: '개인',
              billingCycle: 'MONTHLY',
              currency: 'KRW',
              price: 14900,
              maxMembers: 1,
              isFamilyOrShared: false,
              features: [],
              sourceUrl: 'https://www.youtube.com/premium',
              lastVerifiedAt: '2026-12-10T07:00:00+09:00',
            },
          ],
          discounts: [],
        },
        {
          id: 'uplus-udok',
          slug: 'uplus-udok',
          name: 'LG U+ 유독',
          englishName: 'U+ Udok',
          category: 'BUNDLE',
          tagline: '결합',
          officialUrl: 'https://www.lguplus.com/pogg/',
          pricingUrl: 'https://www.lguplus.com/pogg/',
          brandColor: '#E6007E',
          plans: [
            {
              id: 'udok-double',
              name: '더블 스트리밍 (유튜브+넷플릭스)',
              billingCycle: 'MONTHLY',
              currency: 'KRW',
              price: 18900,
              maxMembers: 1,
              isFamilyOrShared: false,
              includedServiceIds: ['youtube-premium', 'netflix'],
              features: [],
              sourceUrl: 'https://www.lguplus.com/pogg/',
              lastVerifiedAt: '2026-12-10T07:00:00+09:00',
            },
          ],
          discounts: [],
        },
        {
          id: 'pickle-plus',
          slug: 'pickle-plus',
          name: '피클플러스',
          englishName: 'PicklePlus',
          category: 'BUNDLE',
          tagline: '공동구독',
          officialUrl: 'https://pickle.plus/',
          pricingUrl: 'https://pickle.plus/',
          brandColor: '#5B4BFF',
          plans: [
            {
              id: 'pickle-youtube',
              name: '유튜브 프리미엄 파티원',
              billingCycle: 'MONTHLY',
              currency: 'KRW',
              price: 10900,
              maxMembers: 1,
              isFamilyOrShared: true,
              includedServiceIds: ['youtube-premium'],
              features: [],
              sourceUrl: 'https://pickle.plus/',
              lastVerifiedAt: '2026-12-10T07:00:00+09:00',
            },
            {
              id: 'pickle-netflix',
              name: '넷플릭스 파티원',
              billingCycle: 'MONTHLY',
              currency: 'KRW',
              price: 9490,
              maxMembers: 4,
              isFamilyOrShared: true,
              includedServiceIds: ['netflix'],
              features: [],
              sourceUrl: 'https://pickle.plus/',
              lastVerifiedAt: '2026-12-10T07:00:00+09:00',
            },
          ],
          discounts: [],
        },
      ],
    };

    const related = findRelatedBundlesForService(
      catalog,
      'youtube-premium',
      1420,
    );
    assert.equal(related.plans.length, 2);
    assert.equal(related.plans[0]!.platformId, 'pickle-plus');
    assert.equal(related.plans[0]!.bundleKind, 'SHARED');
    assert.equal(related.plans[1]!.platformId, 'uplus-udok');
    assert.equal(related.plans[1]!.bundleKind, 'CARRIER');
    assert.deepEqual(related.plans[1]!.coIncludedServiceIds, ['netflix']);
  });
});
