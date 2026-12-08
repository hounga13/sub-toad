import { z } from 'zod';
import { PromoContentSchema, type PromoContent } from '@sub-toad/shared';
import { createPublisherRegistry, publishPromoItem } from '../publishers/registry.ts';
import { dataPath, readJsonValidated, writeJsonAtomic } from '../storage/jsonStore.ts';

const PromoQueueSchema = z.array(PromoContentSchema);

async function main() {
  const queueRes = readJsonValidated<PromoContent[]>(
    dataPath('promo-queue.json'),
    PromoQueueSchema,
    [],
  );

  if (!queueRes.loaded || queueRes.data.length === 0) {
    console.log('[구독 두꺼비] 발행 대기 중인 콘텐츠가 없습니다.');
    return;
  }

  const registry = createPublisherRegistry();
  let approvedCount = 0;
  let publishedCount = 0;

  const updated: PromoContent[] = [];
  for (const item of queueRes.data) {
    if (item.status !== 'APPROVED') {
      updated.push(item);
      continue;
    }
    approvedCount += 1;
    const next = await publishPromoItem(item, registry);
    if (next.status === 'PUBLISHED') {
      publishedCount += 1;
    }
    updated.push(next);
  }

  writeJsonAtomic(dataPath('promo-queue.json'), updated, PromoQueueSchema);
  console.log(
    `[구독 두꺼비] 승인 콘텐츠 처리 완료: 대상 ${approvedCount}건 중 ${publishedCount}건 발행 완료`,
  );
}

main().catch((err) => {
  console.error('[구독 두꺼비] 승인 콘텐츠 발행 실패:', err);
  process.exit(1);
});
