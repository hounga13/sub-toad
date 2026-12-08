import type { GuardrailReport, PromoFact } from './schema.ts';

/**
 * 과장·스팸성 금칙어 목록
 */
export const FORBIDDEN_EXAGGERATION_PHRASES: readonly string[] = [
  '무조건 공짜',
  '100% 무료 확정',
  '역대급 역대최저',
  '지금 안 하면 손해',
  '충격',
  '대박 특가',
  '미친 할인',
  '놓치면 후회',
  '클릭 필수',
  '평생 무료 보장',
];

/**
 * 홍보 초안이 사실 데이터(facts)에만 근거해 작성되었고
 * 과장 광고·할루시네이션이 없는지 검증합니다.
 */
export function validatePromoContent(
  input: {
    title: string;
    plainText: string;
    bodyMarkdown: string;
  },
  facts: PromoFact[],
): GuardrailReport {
  const violations: string[] = [];
  const warnings: string[] = [];
  const combined = `${input.title}\n${input.plainText}\n${input.bodyMarkdown}`;

  // 1. 과장·스팸성 표현 검사
  for (const phrase of FORBIDDEN_EXAGGERATION_PHRASES) {
    if (combined.includes(phrase)) {
      violations.push(`과장/스팸 금칙어 감지: "${phrase}"`);
    }
  }

  // 2. 근거 팩트 최소 1건 이상 존재 확인
  if (facts.length === 0) {
    violations.push('근거 데이터(facts)가 비어 있어 사실 검증이 불가능합니다.');
  }

  // 3. 확인 시각/출처 맥락 표기 여부 확인
  const hasVerificationContext =
    combined.includes('기준') ||
    combined.includes('확인') ||
    combined.includes('공식');
  if (!hasVerificationContext) {
    warnings.push('확인 시각 또는 공식 출처 안내 문구 포함을 권장합니다.');
  }

  // 4. 본문 내 할인율(%) 숫자 교차검증 (팩트 목록에 존재하는 퍼센트 값인지 검사)
  const allowedPercents = new Set(
    facts
      .filter((f) => f.unit === 'PERCENT' && typeof f.numericValue === 'number')
      .map((f) => Math.round(f.numericValue!)),
  );
  const percentMatches = [...combined.matchAll(/(\d{1,3})\s*%/g)];
  for (const match of percentMatches) {
    const val = Number(match[1]);
    if (!Number.isNaN(val) && !allowedPercents.has(val)) {
      warnings.push(
        `본문의 할인/비율 수치(${val}%)가 facts 목록과 정확히 일치하지 않습니다.`,
      );
    }
  }

  // 5. 본문 내 원화 금액(예: 13,500원) 교차검증
  const allowedKrw = new Set(
    facts
      .filter((f) => f.unit === 'KRW' && typeof f.numericValue === 'number')
      .map((f) => Math.round(f.numericValue!)),
  );
  const krwMatches = [...combined.matchAll(/(\d{1,3}(?:,\d{3})+|\d+)\s*원/g)];
  for (const match of krwMatches) {
    const raw = match[1]?.replaceAll(',', '') ?? '';
    const val = Number(raw);
    if (!Number.isNaN(val) && val >= 100 && !allowedKrw.has(val)) {
      warnings.push(
        `본문의 원화 금액(${val.toLocaleString('ko-KR')}원)이 facts에 등록된 원금/환산가와 다릅니다.`,
      );
    }
  }

  return {
    passed: violations.length === 0,
    violations,
    warnings,
    checkedFactsCount: facts.length,
  };
}
