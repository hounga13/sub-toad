import type { PromoContent } from '@sub-toad/shared';
import type { PublisherAdapter, PublishResult } from './types.ts';

/**
 * X (트위터) API v2 발행 어댑터
 * - X_API_ACCESS_TOKEN (OAuth 2.0 User Context Bearer Token) 설정 시 POST /2/tweets 호출
 */
export class XPublisher implements PublisherAdapter {
  readonly channel = 'X' as const;
  readonly name = 'x-api-v2-publisher';

  isConfigured(): boolean {
    return Boolean(process.env.X_API_ACCESS_TOKEN?.trim());
  }

  async publish(item: PromoContent): Promise<PublishResult> {
    const token = process.env.X_API_ACCESS_TOKEN?.trim();
    if (!token) {
      return {
        success: false,
        skipped: true,
        message: 'X_API_ACCESS_TOKEN 미설정으로 발행을 건너뛰었습니다.',
      };
    }

    const text = item.plainText.slice(0, 280);
    const res = await fetch('https://api.x.com/2/tweets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return {
        success: false,
        message: `X API 발행 실패 (HTTP ${res.status}): ${body.slice(0, 200)}`,
      };
    }

    const json = (await res.json().catch(() => ({}))) as {
      data?: { id?: string };
    };
    const tweetId = json.data?.id;

    return {
      success: true,
      externalUrl: tweetId ? `https://x.com/i/web/status/${tweetId}` : undefined,
      message: 'X(트위터)에 게시물을 발행했습니다.',
    };
  }
}
