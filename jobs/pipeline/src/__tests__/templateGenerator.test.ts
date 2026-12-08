import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Catalog, FxRates } from '@sub-toad/shared';
import { RuleBasedTemplateGenerator } from '../content/templateGenerator.ts';
import { buildCuratedServices } from '../ingestion/curatedCatalogConnector.ts';

describe('RuleBasedTemplateGenerator', () => {
  it('블로그, X, 스레드 3개 채널 초안을 생성하고 모두 가드레일을 통과한다', async () => {
    const now = new Date('2026-12-08T07:00:00+09:00');
    const fx: FxRates = {
      base: 'USD',
      rates: { KRW: 1420 },
      source: 'test',
      fetchedAt: '2026-12-08T07:00:00+09:00',
      isFallback: false,
    };
    const catalog: Catalog = {
      version: 1,
      updatedAt: '2026-12-08T07:00:00+09:00',
      services: buildCuratedServices('2026-12-08T07:00:00+09:00'),
    };

    const generator = new RuleBasedTemplateGenerator();
    const items = await generator.generate({
      batchId: 'batch-test',
      catalog,
      fxRates: fx,
      changes: [],
      publishMode: 'DRAFT',
      now,
    });

    assert.equal(items.length, 3);
    assert.deepEqual(
      items.map((i) => i.channel),
      ['BLOG', 'X', 'THREADS'],
    );
    for (const item of items) {
      assert.equal(item.guardrailReport.passed, true);
      assert.equal(item.status, 'DRAFT');
      assert.ok(item.facts.length > 0);
      assert.ok(
        item.bodyMarkdown.includes('https://hounga13.github.io/sub-toad/'),
        `${item.channel} 초안에 사이트 URL이 포함되어야 합니다.`,
      );
    }
    assert.ok(items[0]?.bodyHtml?.includes('<table>'));
  });
});
