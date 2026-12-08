import type { PromoChannel, PromoContent } from '@sub-toad/shared';

export interface PublishResult {
  success: boolean;
  skipped?: boolean;
  externalUrl?: string;
  message: string;
}

export interface PublisherAdapter {
  readonly channel: PromoChannel;
  readonly name: string;
  isConfigured(): boolean;
  publish(item: PromoContent): Promise<PublishResult>;
}

export interface AutoPublishConfig {
  publishMode: 'DRAFT' | 'AUTO_PUBLISH';
  minEventsForAutoPublish: number;
}

/**
 * 조건부 자동 발행 정책 판정
 * - PUBLISH_MODE === 'AUTO_PUBLISH'
 * - 가드레일(과장·팩트) 통과
 * - 최소 변경 이벤트 건수 충족
 */
export function shouldAutoPublish(
  item: PromoContent,
  changesCount: number,
  config: AutoPublishConfig,
): { allow: boolean; reason: string } {
  if (config.publishMode !== 'AUTO_PUBLISH') {
    return { allow: false, reason: 'PUBLISH_MODE가 DRAFT(승인 대기)입니다.' };
  }
  if (!item.guardrailReport.passed) {
    return {
      allow: false,
      reason: `가드레일 위반(${item.guardrailReport.violations.join(', ')})으로 자동 발행을 보류합니다.`,
    };
  }
  if (changesCount < config.minEventsForAutoPublish) {
    return {
      allow: false,
      reason: `변경 감지 건수(${changesCount})가 최소 기준(${config.minEventsForAutoPublish}) 미만이라 초안(DRAFT)으로 보관합니다.`,
    };
  }
  return { allow: true, reason: '자동 발행 조건을 충족했습니다.' };
}
