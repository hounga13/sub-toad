import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Catalog, FxRates, PriceSnapshot } from '@sub-toad/shared';
import { buildPriceSnapshot, computeCatalogDiff } from '../diff/diffEngine.ts';
import { buildCuratedServices } from '../ingestion/curatedCatalogConnector.ts';

describe('diffEngine', () => {
  const now = new Date('2026-12-08T07:00:00+09:00');
  const fx: FxRates = {
    base: 'USD',
    rates: { KRW: 1420 },
    source: 'test',
    fetchedAt: '2026-12-08T07:00:00+09:00',
    isFallback: false,
  };
  const catalog: Catalog = {
    version: 1,
    updatedAt: '2026-12-08T07:00:00+09:00',
    services: buildCuratedServices('2026-12-08T07:00:00+09:00'),
  };

  it('가격 인상과 신규 할인, 만료 임박 이벤트를 정확히 감지한다', () => {
    const snap = buildPriceSnapshot(catalog, fx, now);
    const prev: PriceSnapshot = {
      ...snap,
      date: '2026-12-07',
      plans: snap.plans.map((p) =>
        p.planId === 'tving-standard-monthly'
          ? { ...p, price: 12900, monthlyEquivalentKrw: 12900 }
          : p,
      ),
      discounts: snap.discounts.filter(
        (d) => d.discountId !== 'netflix-naver-plus',
      ),
    };

    const events = computeCatalogDiff(prev, catalog, fx, 'batch-test', now);
    const types = new Set(events.map((e) => e.type));

    assert.ok(types.has('PRICE_INCREASE'));
    assert.ok(types.has('NEW_DISCOUNT'));
    assert.ok(types.has('DISCOUNT_EXPIRING'));
  });

  it('USD/KRW 환율만 바뀌고 USD 공식 정가가 동일할 때는 가격 변동 이벤트를 생성하지 않는다', () => {
    const prevFx: FxRates = { ...fx, rates: { KRW: 1300 } };
    const nextFx: FxRates = { ...fx, rates: { KRW: 1450 } };
    const prevSnap = buildPriceSnapshot(catalog, prevFx, now);

    const events = computeCatalogDiff(prevSnap, catalog, nextFx, 'batch-fx', now);
    const priceEvents = events.filter(
      (e) => e.type === 'PRICE_INCREASE' || e.type === 'PRICE_DECREASE',
    );

    assert.equal(priceEvents.length, 0);
  });
});
