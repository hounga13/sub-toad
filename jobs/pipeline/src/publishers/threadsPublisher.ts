import type { PromoContent } from '@sub-toad/shared';
import type { PublisherAdapter, PublishResult } from './types.ts';

/**
 * Meta Threads Graph API 발행 어댑터
 * - THREADS_USER_ID, THREADS_ACCESS_TOKEN 설정 시 2단계(컨테이너 생성 → 게시) API 호출
 */
export class ThreadsPublisher implements PublisherAdapter {
  readonly channel = 'THREADS' as const;
  readonly name = 'threads-graph-publisher';

  isConfigured(): boolean {
    return Boolean(
      process.env.THREADS_USER_ID?.trim() &&
        process.env.THREADS_ACCESS_TOKEN?.trim(),
    );
  }

  async publish(item: PromoContent): Promise<PublishResult> {
    const userId = process.env.THREADS_USER_ID?.trim();
    const token = process.env.THREADS_ACCESS_TOKEN?.trim();

    if (!userId || !token) {
      return {
        success: false,
        skipped: true,
        message: 'THREADS_USER_ID 또는 THREADS_ACCESS_TOKEN 미설정으로 발행을 건너뛰었습니다.',
      };
    }

    const text = item.plainText.slice(0, 500);
    const createUrl = new URL(`https://graph.threads.net/v1.0/${userId}/threads`);
    createUrl.searchParams.set('media_type', 'TEXT');
    createUrl.searchParams.set('text', text);
    createUrl.searchParams.set('access_token', token);

    const createRes = await fetch(createUrl, { method: 'POST' });
    if (!createRes.ok) {
      const body = await createRes.text().catch(() => '');
      return {
        success: false,
        message: `Threads 컨테이너 생성 실패 (HTTP ${createRes.status}): ${body.slice(0, 200)}`,
      };
    }

    const created = (await createRes.json()) as { id?: string };
    if (!created.id) {
      return {
        success: false,
        message: 'Threads 컨테이너 ID를 수신하지 못했습니다.',
      };
    }

    const publishUrl = new URL(
      `https://graph.threads.net/v1.0/${userId}/threads_publish`,
    );
    publishUrl.searchParams.set('creation_id', created.id);
    publishUrl.searchParams.set('access_token', token);

    const publishRes = await fetch(publishUrl, { method: 'POST' });
    if (!publishRes.ok) {
      const body = await publishRes.text().catch(() => '');
      return {
        success: false,
        message: `Threads 게시 실패 (HTTP ${publishRes.status}): ${body.slice(0, 200)}`,
      };
    }

    return {
      success: true,
      message: '스레드(Threads)에 게시물을 발행했습니다.',
    };
  }
}
