import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validatePromoContent } from '../guardrails.ts';
import type { PromoFact } from '../schema.ts';

describe('guardrails 검증기', () => {
  const sampleFacts: PromoFact[] = [
    {
      serviceName: '유튜브 프리미엄',
      label: '개인 월간 요금제',
      numericValue: 14900,
      unit: 'KRW',
      sourceUrl: 'https://www.youtube.com/premium',
      lastVerifiedAt: '2026-12-08T07:00:00+09:00',
    },
    {
      serviceName: '유튜브 프리미엄',
      label: '통신사 제휴 할인율',
      numericValue: 15,
      unit: 'PERCENT',
      sourceUrl: 'https://www.youtube.com/premium',
      lastVerifiedAt: '2026-12-08T07:00:00+09:00',
    },
  ];

  it('팩트 기반의 담백한 글은 위반 없이 통과한다', () => {
    const report = validatePromoContent(
      {
        title: '12월 8일 기준 유튜브 프리미엄 요금 정리',
        plainText:
          '유튜브 프리미엄 개인 요금제는 14,900원이며 통신사 제휴 시 최대 15% 할인이 확인됩니다.',
        bodyMarkdown: '공식 페이지 확인 기준 안내입니다.',
      },
      sampleFacts,
    );
    assert.equal(report.passed, true);
    assert.equal(report.violations.length, 0);
    assert.equal(report.warnings.length, 0);
  });

  it('과장/스팸 금칙어가 포함되면 실패 처리한다', () => {
    const report = validatePromoContent(
      {
        title: '충격! 지금 안 하면 손해 보는 구독 특가',
        plainText: '무조건 공짜로 쓰는 방법 안내',
        bodyMarkdown: '',
      },
      sampleFacts,
    );
    assert.equal(report.passed, false);
    assert.ok(report.violations.length >= 2);
  });

  it('facts에 없는 임의 금액/할인율이 등장하면 경고를 남긴다', () => {
    const report = validatePromoContent(
      {
        title: '오늘의 구독 정리 (공식 확인 기준)',
        plainText: '오늘만 50% 할인되어 5,000원입니다.',
        bodyMarkdown: '',
      },
      sampleFacts,
    );
    assert.equal(report.passed, true);
    assert.ok(report.warnings.length >= 2);
  });
});
