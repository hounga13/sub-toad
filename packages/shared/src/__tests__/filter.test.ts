import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getOfferIncludedServiceIds,
  getPlanIncludedServiceIds,
  matchIncludedServices,
} from '../filter.ts';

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
});
