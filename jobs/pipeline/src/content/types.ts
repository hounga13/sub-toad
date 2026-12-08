import type {
  Catalog,
  ChangeEvent,
  FxRates,
  PromoContent,
  PublishMode,
} from '@sub-toad/shared';

export interface ContentGeneratorInput {
  batchId: string;
  catalog: Catalog;
  fxRates: FxRates;
  changes: ChangeEvent[];
  publishMode: PublishMode;
  now?: Date;
}

/**
 * 추후 LLM 생성기로 손쉽게 교체/확장할 수 있도록 추상화한 콘텐츠 생성 인터페이스
 */
export interface ContentGenerator {
  readonly name: string;
  generate(input: ContentGeneratorInput): Promise<PromoContent[]>;
}
