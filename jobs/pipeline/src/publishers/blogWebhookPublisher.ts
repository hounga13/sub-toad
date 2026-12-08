import type { PromoContent } from '@sub-toad/shared';
import type { PublisherAdapter, PublishResult } from './types.ts';

/**
 * 블로그 Webhook / API 발행 어댑터
 * - BLOG_WEBHOOK_URL 환경변수 설정 시 JSON 페이로드(title, bodyMarkdown, bodyHtml, hashtags)를 POST 전송합니다.
 * - 티스토리, WordPress, Ghost, 개인 블로그 서버리스 Webhook 등과 손쉽게 연동할 수 있습니다.
 */
export class BlogWebhookPublisher implements PublisherAdapter {
  readonly channel = 'BLOG' as const;
  readonly name = 'blog-webhook-publisher';

  isConfigured(): boolean {
    return Boolean(process.env.BLOG_WEBHOOK_URL?.trim());
  }

  async publish(item: PromoContent): Promise<PublishResult> {
    const webhookUrl = process.env.BLOG_WEBHOOK_URL?.trim();
    if (!webhookUrl) {
      return {
        success: false,
        skipped: true,
        message: 'BLOG_WEBHOOK_URL 미설정으로 발행을 건너뛰고 DRAFT/APPROVED 상태를 유지합니다.',
      };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = process.env.BLOG_WEBHOOK_TOKEN?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        id: item.id,
        title: item.title,
        bodyMarkdown: item.bodyMarkdown,
        bodyHtml: item.bodyHtml,
        hashtags: item.hashtags,
        createdAt: item.createdAt,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return {
        success: false,
        message: `블로그 Webhook 전송 실패 (HTTP ${res.status}): ${text.slice(0, 200)}`,
      };
    }

    let externalUrl: string | undefined;
    try {
      const data = (await res.json()) as { url?: string };
      externalUrl = data.url;
    } catch {
      // 응답 본문이 JSON이 아니어도 2xx면 성공 처리
    }

    return {
      success: true,
      externalUrl,
      message: '블로그 Webhook으로 성공적으로 발행했습니다.',
    };
  }
}
