import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Catalog } from '@sub-toad/shared';
import { checkCatalogLinks } from '../ingestion/linkChecker.ts';

function makeCatalog(
  discounts: Array<{
    id: string;
    url: string;
    expiresAt?: string;
    linkStatus?: 'OK' | 'EXPIRING' | 'BROKEN' | 'UNVERIFIED';
    lastVerifiedAt?: string;
  }>,
): Catalog {
  const verifiedAt = '2026-12-21T09:00:00+09:00';
  return {
    version: 1,
    updatedAt: verifiedAt,
    services: [
      {
        id: 'svc-test',
        slug: 'svc-test',
        name: '테스트 서비스',
        englishName: 'Test Service',
        category: 'OTT',
        tagline: '테스트',
        officialUrl: 'https://example.com/',
        pricingUrl: 'https://example.com/pricing',
        brandColor: '#000000',
        plans: [
          {
            id: 'plan-test',
            name: '기본',
            billingCycle: 'MONTHLY',
            currency: 'KRW',
            price: 10000,
            maxMembers: 1,
            isFamilyOrShared: false,
            features: ['테스트'],
            sourceUrl: 'https://example.com/pricing',
            lastVerifiedAt: verifiedAt,
          },
        ],
        discounts: discounts.map((d) => ({
          id: d.id,
          serviceId: 'svc-test',
          title: `할인 ${d.id}`,
          type: 'PROMO',
          discountType: 'FIXED_KRW',
          discountValue: 1000,
          summary: '테스트 할인',
          conditions: [],
          caveats: [],
          expiresAt: d.expiresAt,
          url: d.url,
          isAffiliate: false,
          linkStatus: d.linkStatus ?? 'OK',
          lastVerifiedAt: d.lastVerifiedAt ?? verifiedAt,
        })),
      },
    ],
  };
}

describe('linkChecker', () => {
  const now = new Date('2026-12-22T12:00:00+09:00');

  it('HEAD 404 후 GET 200으로 폴백해 정상(OK)으로 판정한다', async () => {
    const calls: string[] = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${String(input)}`);
      if (method === 'HEAD') {
        return new Response(null, { status: 404 });
      }
      return new Response('ok', { status: 200 });
    };

    const catalog = makeCatalog([
      { id: 'google-help', url: 'https://support.google.com/youtube/answer/6305537?hl=ko' },
    ]);

    const res = await checkCatalogLinks(catalog, {
      now,
      fetchImpl: fakeFetch,
      retryDelayMs: 0,
    });

    assert.equal(res.summary.okCount, 1);
    assert.equal(res.summary.brokenCount, 0);
    assert.equal(res.catalog.services[0]?.discounts[0]?.linkStatus, 'OK');
    assert.equal(res.catalog.services[0]?.discounts[0]?.httpStatus, 200);
    assert.deepEqual(calls, [
      'HEAD https://support.google.com/youtube/answer/6305537?hl=ko',
      'GET https://support.google.com/youtube/answer/6305537?hl=ko',
    ]);
  });

  it('동일 URL을 공유하는 여러 할인 항목은 URL당 1회만 네트워크 요청한다', async () => {
    let fetchCount = 0;
    const fakeFetch: typeof fetch = async () => {
      fetchCount += 1;
      return new Response(null, { status: 200 });
    };

    const catalog = makeCatalog([
      { id: 'd1', url: 'https://shared.example.com/promo' },
      { id: 'd2', url: 'https://shared.example.com/promo' },
      { id: 'd3', url: 'https://shared.example.com/promo' },
    ]);

    const res = await checkCatalogLinks(catalog, {
      now,
      fetchImpl: fakeFetch,
      retryDelayMs: 0,
    });

    assert.equal(fetchCount, 1);
    assert.equal(res.summary.okCount, 3);
    assert.equal(res.summary.totalChecked, 3);
  });

  it('이미 만료된(daysLeft < 0) 혜택은 EXPIRING으로 오분류하지 않는다', async () => {
    const fakeFetch: typeof fetch = async () => new Response(null, { status: 200 });

    const catalog = makeCatalog([
      { id: 'expired', url: 'https://example.com/expired', expiresAt: '2026-12-20T23:59:59+09:00' },
      { id: 'soon', url: 'https://example.com/soon', expiresAt: '2026-12-25T23:59:59+09:00' },
    ]);

    const res = await checkCatalogLinks(catalog, {
      now,
      fetchImpl: fakeFetch,
      retryDelayMs: 0,
    });

    const [expiredOffer, soonOffer] = res.catalog.services[0]!.discounts;
    assert.equal(expiredOffer?.linkStatus, 'OK');
    assert.equal(soonOffer?.linkStatus, 'EXPIRING');
    assert.equal(res.summary.expiringCount, 1);
    assert.equal(res.summary.okCount, 1);
  });

  it('직전 OK였던 링크의 일시 타임아웃은 1회 UNVERIFIED로 완화하고, 직전 UNVERIFIED 재실패 시 BROKEN으로 승격한다', async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error('This operation was aborted');
    };

    const prevOk = makeCatalog([
      {
        id: 'kt-link',
        url: 'https://product.kt.com/wDic/simple/ottMain.do',
        linkStatus: 'OK',
        lastVerifiedAt: '2026-12-21T09:00:00+09:00',
      },
    ]);

    const firstFail = await checkCatalogLinks(prevOk, {
      now,
      prevCatalog: prevOk,
      fetchImpl: failingFetch,
      retryDelayMs: 0,
    });

    assert.equal(firstFail.summary.unverifiedCount, 1);
    assert.equal(firstFail.summary.brokenCount, 0);
    assert.equal(
      firstFail.catalog.services[0]?.discounts[0]?.linkStatus,
      'UNVERIFIED',
    );
    assert.equal(
      firstFail.catalog.services[0]?.discounts[0]?.lastVerifiedAt,
      '2026-12-21T09:00:00+09:00',
    );

    const secondFail = await checkCatalogLinks(firstFail.catalog, {
      now: new Date('2026-12-23T12:00:00+09:00'),
      prevCatalog: firstFail.catalog,
      fetchImpl: failingFetch,
      retryDelayMs: 0,
    });

    assert.equal(secondFail.summary.brokenCount, 1);
    assert.equal(secondFail.summary.unverifiedCount, 0);
    assert.equal(
      secondFail.catalog.services[0]?.discounts[0]?.linkStatus,
      'BROKEN',
    );
  });
});
