import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { DiscountOffer, SubscriptionService } from '../schema.ts';
import {
  applyLikeDelta,
  applyReferralEvent,
  applyShareEvent,
  blogItemId,
  buildBlogSharePayload,
  buildDiscountSharePayload,
  buildHomeSharePayload,
  buildServiceSharePayload,
  buildTrackedShareUrl,
  createEmptyEngagementSummary,
  discountItemId,
  getItemEngagement,
  parseShareReferralParams,
  serviceItemId,
  summarizeEngagementTotals,
} from '../engagement.ts';

describe('engagement 유틸리티', () => {
  it('좋아요 증감 시 0 미만으로 내려가지 않고 항목별 집계를 유지한다', () => {
    let summary = createEmptyEngagementSummary('2026-12-23T08:00:00+09:00');
    const id = serviceItemId('netflix');

    summary = applyLikeDelta(summary, id, -1);
    assert.equal(getItemEngagement(summary, id).likes, 0);

    summary = applyLikeDelta(summary, id, 1);
    summary = applyLikeDelta(summary, id, 1);
    assert.equal(getItemEngagement(summary, id).likes, 2);

    summary = applyLikeDelta(summary, id, -1);
    assert.equal(getItemEngagement(summary, id).likes, 1);
  });

  it('공유 및 공유 링크 유입 채널별 집계를 누적하고 유입 전환율을 계산한다', () => {
    let summary = createEmptyEngagementSummary('2026-12-23T08:00:00+09:00');
    const discId = discountItemId('yt-card-kb');
    const bId = blogItemId('ott-bundle-discount-guide');

    summary = applyLikeDelta(summary, discId, 1);
    summary = applyShareEvent(summary, discId, 'kakao');
    summary = applyShareEvent(summary, discId, 'x');
    summary = applyShareEvent(summary, bId, 'threads');
    summary = applyShareEvent(summary, bId, 'kakao');

    summary = applyReferralEvent(summary, discId, 'kakao');
    summary = applyReferralEvent(summary, bId, 'kakao');
    summary = applyReferralEvent(summary, bId, 'threads');

    assert.equal(summary.channels.kakao, 2);
    assert.equal(summary.channels.x, 1);
    assert.equal(summary.channels.threads, 1);
    assert.equal(summary.referralChannels.kakao, 2);
    assert.equal(summary.referralChannels.threads, 1);

    const totals = summarizeEngagementTotals(summary);
    assert.equal(totals.totalLikes, 1);
    assert.equal(totals.totalShares, 4);
    assert.equal(totals.totalReferrals, 3);
    assert.equal(totals.referralRatePerShare, 75);
  });

  it('추적 URL 생성 및 유입 쿼리 파라미터 파싱이 정확히 왕복된다', () => {
    const tracked = buildTrackedShareUrl(
      'https://gudoktip.com/services/netflix/',
      'svc:netflix',
      'kakao',
    );
    const parsedUrl = new URL(tracked);
    assert.equal(parsedUrl.searchParams.get('sh_src'), 'share');
    assert.equal(parsedUrl.searchParams.get('sh_item'), 'svc:netflix');
    assert.equal(parsedUrl.searchParams.get('sh_ch'), 'kakao');

    assert.deepEqual(parseShareReferralParams(parsedUrl.search), {
      itemId: 'svc:netflix',
      channel: 'kakao',
    });

    assert.equal(parseShareReferralParams('?sh_src=other&sh_item=svc:netflix&sh_ch=kakao'), null);
    assert.equal(parseShareReferralParams('?sh_src=share&sh_item=bad/id&sh_ch=kakao'), null);
    assert.equal(parseShareReferralParams('?sh_src=share&sh_item=svc:netflix&sh_ch=unknown'), null);
  });

  it('서비스·할인·블로그·홈 맞춤 공유 메시지가 핵심 정보를 포함한다', () => {
    const offer: DiscountOffer = {
      id: 'yt-card-kb',
      serviceId: 'youtube-premium',
      title: 'OTT 특화 카드 30% 청구할인',
      type: 'CARD',
      discountType: 'PERCENT',
      discountValue: 30,
      summary: '월 최대 30% 청구할인',
      badgeText: '카드 최대 30%↓',
      conditions: ['전월 실적 충족'],
      caveats: [],
      url: 'https://support.google.com/youtube/answer/6305537?hl=ko',
      isAffiliate: false,
      linkStatus: 'OK',
      lastVerifiedAt: '2026-12-23T07:00:00+09:00',
    };
    const svc: SubscriptionService = {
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
          name: '개인',
          billingCycle: 'MONTHLY',
          currency: 'KRW',
          price: 14900,
          maxMembers: 1,
          isFamilyOrShared: false,
          features: ['무광고'],
          sourceUrl: 'https://www.youtube.com/premium',
          lastVerifiedAt: '2026-12-23T07:00:00+09:00',
        },
      ],
      discounts: [offer],
    };

    const svcPayload = buildServiceSharePayload(svc, 1330, 'https://gudoktip.com');
    assert.equal(svcPayload.itemId, 'svc:youtube-premium');
    assert.equal(svcPayload.url, 'https://gudoktip.com/services/youtube-premium/');
    assert.ok(svcPayload.message.includes('유튜브 프리미엄'));
    assert.ok(svcPayload.message.includes('14,900원'));
    assert.ok(svcPayload.message.includes('카드 최대 30%↓'));

    const discPayload = buildDiscountSharePayload(svc, offer, 'https://gudoktip.com');
    assert.equal(discPayload.itemId, 'disc:yt-card-kb');
    assert.ok(discPayload.message.includes('OTT 특화 카드 30% 청구할인'));
    assert.ok(discPayload.message.includes('전월 실적 충족'));

    const blogPayload = buildBlogSharePayload(
      {
        slug: 'ott-bundle-discount-guide',
        title: 'OTT 통신사 결합 총정리',
        summary: '한 표로 비교했습니다.',
        tags: ['#OTT할인', '#유독'],
      },
      'https://gudoktip.com',
    );
    assert.equal(blogPayload.itemId, 'blog:ott-bundle-discount-guide');
    assert.ok(blogPayload.message.includes('OTT 통신사 결합 총정리'));
    assert.deepEqual(blogPayload.hashtags, ['OTT할인', '유독']);

    const homePayload = buildHomeSharePayload(26, 42, 'https://gudoktip.com');
    assert.equal(homePayload.itemId, 'site:home');
    assert.ok(homePayload.message.includes('26종'));
    assert.ok(homePayload.message.includes('42건'));
  });
});
