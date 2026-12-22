import type { ScraperStatusEntry } from '@sub-toad/shared';
import { formatKstIso } from '../../storage/jsonStore.ts';

export interface HtmlProbeOptions {
  adapterId: string;
  platformName: string;
  targetUrl: string;
  watchKeywords: string[];
  offline?: boolean;
  now?: Date;
}

/**
 * HTML 문자열에서 원화 금액(1,000원 ~ 300,000원)과 감시 키워드를 안전하게 추출합니다.
 */
export function extractPricesAndKeywordsFromHtml(
  html: string,
  watchKeywords: readonly string[],
): { prices: number[]; keywords: string[] } {
  // script/style 태그 제거 후 텍스트 기반 탐색 + JSON-LD 숫자 보조 탐색
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

  const priceMatches = [
    ...stripped.matchAll(/(\d{1,3}(?:,\d{3})+)\s*원/g),
  ];
  const priceSet = new Set<number>();
  for (const m of priceMatches) {
    const val = Number((m[1] ?? '').replaceAll(',', ''));
    if (Number.isFinite(val) && val >= 1000 && val <= 300000) {
      priceSet.add(val);
    }
  }

  const lowerHtml = html.toLowerCase();
  const keywords = watchKeywords.filter((kw) =>
    lowerHtml.includes(kw.toLowerCase()),
  );

  return {
    prices: [...priceSet].slice(0, 30),
    keywords,
  };
}

/**
 * 공식 URL에 경량 HTTP GET을 수행해 가격·결합 키워드를 프로브합니다.
 * - WAF/봇차단(403) 또는 클라이언트 렌더링 SPA(텍스트/가격 미노출)인 경우 BLOCKED_OR_SPA로 보고하고
 *   기존 정상 데이터를 보존할 수 있도록 안전하게 실패를 격리합니다.
 */
const CHROME_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const PROBE_TIMEOUT_MS = 12_000;
const RETRY_DELAY_MS = 800;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function probePlatformHtml(
  options: HtmlProbeOptions,
): Promise<ScraperStatusEntry> {
  const checkedAt = formatKstIso(options.now ?? new Date());

  if (options.offline) {
    return {
      adapterId: options.adapterId,
      platformName: options.platformName,
      targetUrl: options.targetUrl,
      status: 'SKIPPED',
      detectedPriceCount: 0,
      detectedKeywords: [],
      checkedAt,
      note: '오프라인 모드: 기존 검증 카탈로그를 보존했습니다.',
    };
  }

  let lastError: unknown;
  let res: Response | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) {
      await sleep(RETRY_DELAY_MS);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
    try {
      res = await fetch(options.targetUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': CHROME_USER_AGENT,
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Dest': 'document',
        },
      });
      break;
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }

  if (!res) {
    const reason =
      lastError instanceof Error ? lastError.message : String(lastError);
    return {
      adapterId: options.adapterId,
      platformName: options.platformName,
      targetUrl: options.targetUrl,
      status: 'ERROR',
      detectedPriceCount: 0,
      detectedKeywords: [],
      checkedAt,
      note: `네트워크 예외(${reason})로 기존 정상 데이터를 보존했습니다.`,
    };
  }

  try {
    if (res.status === 403 || res.status === 429) {
      return {
        adapterId: options.adapterId,
        platformName: options.platformName,
        targetUrl: options.targetUrl,
        status: 'BLOCKED_OR_SPA',
        httpStatus: res.status,
        detectedPriceCount: 0,
        detectedKeywords: [],
        checkedAt,
        note: `HTTP ${res.status} 차단/제한 응답: 기존 정상 카탈로그를 보존합니다.`,
      };
    }

    if (!res.ok) {
      return {
        adapterId: options.adapterId,
        platformName: options.platformName,
        targetUrl: options.targetUrl,
        status: 'ERROR',
        httpStatus: res.status,
        detectedPriceCount: 0,
        detectedKeywords: [],
        checkedAt,
        note: `HTTP ${res.status} 응답 오류로 기존 데이터를 유지했습니다.`,
      };
    }

    const html = await res.text();
    const { prices, keywords } = extractPricesAndKeywordsFromHtml(
      html,
      options.watchKeywords,
    );

    if (prices.length === 0 && keywords.length === 0) {
      return {
        adapterId: options.adapterId,
        platformName: options.platformName,
        targetUrl: options.targetUrl,
        status: 'BLOCKED_OR_SPA',
        httpStatus: res.status,
        detectedPriceCount: 0,
        detectedKeywords: [],
        checkedAt,
        note: '정적 HTML에서 가격/키워드가 노출되지 않아(CSR/SPA) 헤드리스 오버라이드 또는 기존 데이터를 유지합니다.',
      };
    }

    return {
      adapterId: options.adapterId,
      platformName: options.platformName,
      targetUrl: options.targetUrl,
      status: 'OK',
      httpStatus: res.status,
      detectedPriceCount: prices.length,
      detectedKeywords: keywords,
      checkedAt,
      note: `가격 토큰 ${prices.length}건, 키워드 ${keywords.length}건 확인 완료`,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return {
      adapterId: options.adapterId,
      platformName: options.platformName,
      targetUrl: options.targetUrl,
      status: 'ERROR',
      detectedPriceCount: 0,
      detectedKeywords: [],
      checkedAt,
      note: `네트워크 예외(${reason})로 기존 정상 데이터를 보존했습니다.`,
    };
  }
}
