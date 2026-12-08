import type { PromoChannel, PromoContent } from '@sub-toad/shared';
import { formatKstIso } from '../storage/jsonStore.ts';
import { BlogWebhookPublisher } from './blogWebhookPublisher.ts';
import { ThreadsPublisher } from './threadsPublisher.ts';
import type { PublisherAdapter } from './types.ts';
import { XPublisher } from './xPublisher.ts';

export function createPublisherRegistry(): Map<PromoChannel, PublisherAdapter> {
  const list: PublisherAdapter[] = [
    new BlogWebhookPublisher(),
    new XPublisher(),
    new ThreadsPublisher(),
  ];
  return new Map(list.map((adapter) => [adapter.channel, adapter]));
}

export async function publishPromoItem(
  item: PromoContent,
  registry: Map<PromoChannel, PublisherAdapter>,
): Promise<PromoContent> {
  const adapter = registry.get(item.channel);
  if (!adapter) {
    return {
      ...item,
      status: 'FAILED',
      errorMessage: `지원하지 않는 채널(${item.channel})입니다.`,
    };
  }

  if (!adapter.isConfigured()) {
    return {
      ...item,
      errorMessage: `${adapter.name} 환경변수가 설정되지 않아 대기 상태를 유지합니다.`,
    };
  }

  try {
    const result = await adapter.publish(item);
    if (result.success) {
      return {
        ...item,
        status: 'PUBLISHED',
        publishedAt: formatKstIso(),
        externalUrl: result.externalUrl,
        errorMessage: undefined,
      };
    }
    if (result.skipped) {
      return {
        ...item,
        errorMessage: result.message,
      };
    }
    return {
      ...item,
      status: 'FAILED',
      errorMessage: result.message,
    };
  } catch (err) {
    return {
      ...item,
      status: 'FAILED',
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}
