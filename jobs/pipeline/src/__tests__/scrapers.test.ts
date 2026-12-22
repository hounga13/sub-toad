import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractPricesAndKeywordsFromHtml } from '../ingestion/scrapers/htmlPriceProbe.ts';
import { runAllBundleScrapers } from '../ingestion/scrapers/adapters.ts';

describe('bundle scrapers', () => {
  it('HTML에서 원화 가격과 감시 키워드를 정상 추출한다', () => {
    const sampleHtml = `
      <html>
        <head><title>유독 결합</title></head>
        <body>
          <div>더블 스트리밍 월 18,900원 · 구글 AI Pro 결합 19,800원</div>
          <script>const secret = "123,456원";</script>
        </body>
      </html>
    `;
    const parsed = extractPricesAndKeywordsFromHtml(sampleHtml, [
      '유독',
      '구글 AI',
      '없는키워드',
    ]);

    assert.deepEqual(parsed.prices, [18900, 19800]);
    assert.deepEqual(parsed.keywords, ['유독', '구글 AI']);
  });

  it('타이틀 및 메타 태그에만 노출되는 CSR/SPA 플랫폼 키워드도 추출한다', () => {
    const spaHtml = `
      <!DOCTYPE html>
      <html lang="ko">
        <head>
          <title>T 우주 | 홈</title>
          <meta name="Description" content="KT OTT 구독 서비스! 티빙/밀리/유튜브 할인받고 구독해 보세요." />
        </head>
        <body><div id="__next"></div></body>
      </html>
    `;
    const parsed = extractPricesAndKeywordsFromHtml(spaHtml, [
      'T 우주',
      '티빙',
      '밀리',
      '유튜브',
      '없는키워드',
    ]);

    assert.deepEqual(parsed.prices, []);
    assert.deepEqual(parsed.keywords, ['T 우주', '티빙', '밀리', '유튜브']);
  });

  it('오프라인 모드에서는 6개 결합 플랫폼 어댑터가 모두 SKIPPED 상태로 안전하게 종료된다', async () => {
    const reports = await runAllBundleScrapers({ offline: true });
    assert.equal(reports.length, 6);
    for (const r of reports) {
      assert.equal(r.status, 'SKIPPED');
    }
  });
});
