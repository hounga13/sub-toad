import {
  getDaysUntilExpiry,
  isSafeExternalUrl,
  type Catalog,
  type DiscountOffer,
  type LinkStatus,
} from '@sub-toad/shared';
import { formatKstIso } from '../storage/jsonStore.ts';

const CHROME_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const REQUEST_TIMEOUT_MS = 12_000;
const RETRY_DELAY_MS = 800;

export interface LinkCheckSummary {
  totalChecked: number;
  okCount: number;
  expiringCount: number;
  brokenCount: number;
  unverifiedCount: number;
  skipped: boolean;
}

export interface ProbeResult {
  ok: boolean;
  status?: number;
  transientNetworkError?: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildHeaders(): Record<string, string> {
  return {
    'User-Agent': CHROME_USER_AGENT,
    Accept:
      'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
  };
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  method: 'HEAD' | 'GET',
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers: buildHeaders(),
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function probeUrl(
  url: string,
  options: { fetchImpl?: typeof fetch; retryDelayMs?: number } = {},
): Promise<ProbeResult> {
  if (!isSafeExternalUrl(url)) {
    return { ok: false, transientNetworkError: false };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const retryDelayMs = options.retryDelayMs ?? RETRY_DELAY_MS;

  // 1. HEAD 우선 시도: 4xx/5xx(Google 고객센터 HEAD 404 등) 또는 예외 시 GET으로 폴백
  try {
    const res = await fetchWithTimeout(
      fetchImpl,
      url,
      'HEAD',
      REQUEST_TIMEOUT_MS,
    );
    await res.body?.cancel?.().catch(() => {});
    if (res.status < 400) {
      return { ok: true, status: res.status };
    }
  } catch {
    // HEAD 소켓 리셋·미지원 시 GET으로 즉시 폴백
  }

  // 2. GET 시도 (순수 네트워크/타임아웃 오류일 때 1회 재시도)
  let lastStatus: number | undefined;
  let lastWasNetworkError = false;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0 && retryDelayMs > 0) {
      await sleep(retryDelayMs);
    }

    try {
      const res = await fetchWithTimeout(
        fetchImpl,
        url,
        'GET',
        REQUEST_TIMEOUT_MS,
      );
      lastStatus = res.status;
      lastWasNetworkError = false;
      await res.body?.cancel?.().catch(() => {});

      if (res.status === 404 || res.status === 410 || res.status >= 500) {
        return {
          ok: false,
          status: res.status,
          transientNetworkError: false,
        };
      }

      // 2xx, 3xx, 혹은 봇 차단 403/429(페이지 존재는 확인됨)은 정상 접근 가능 범위로 취급
      return { ok: true, status: res.status };
    } catch {
      lastWasNetworkError = true;
    }
  }

  return {
    ok: false,
    status: lastStatus,
    transientNetworkError: lastWasNetworkError,
  };
}

/**
 * 카탈로그 내 모든 할인 링크의 HTTP 상태와 만료 임박 여부를 점검합니다.
 * - 고유 URL 단위로 중복 요청을 제거해 동일 도메인 WAF 차단을 방지합니다.
 * - 해외 러너의 일시적 타임아웃은 직전 정상(OK) 이력이 있을 경우 UNVERIFIED로 1회 완화합니다.
 */
export async function checkCatalogLinks(
  catalog: Catalog,
  options: {
    skipNetwork?: boolean;
    now?: Date;
    prevCatalog?: Catalog | null;
    fetchImpl?: typeof fetch;
    retryDelayMs?: number;
  } = {},
): Promise<{ catalog: Catalog; summary: LinkCheckSummary }> {
  const now = options.now ?? new Date();
  const skipNetwork = Boolean(options.skipNetwork);
  const nowIso = formatKstIso(now);

  const prevOfferMap = new Map<string, DiscountOffer>();
  if (options.prevCatalog) {
    for (const service of options.prevCatalog.services) {
      for (const offer of service.discounts) {
        prevOfferMap.set(offer.id, offer);
      }
    }
  }

  let totalChecked = 0;
  let okCount = 0;
  let expiringCount = 0;
  let brokenCount = 0;
  let unverifiedCount = 0;

  const allDiscounts = catalog.services.flatMap((s) => s.discounts);
  const results = new Map<
    string,
    { linkStatus: LinkStatus; httpStatus?: number; lastVerifiedAt: string }
  >();

  if (skipNetwork) {
    for (const offer of allDiscounts) {
      totalChecked += 1;
      const daysLeft = getDaysUntilExpiry(offer.expiresAt, now);
      const linkStatus: LinkStatus =
        daysLeft !== null && daysLeft >= 0 && daysLeft <= 7 ? 'EXPIRING' : 'OK';
      results.set(offer.id, {
        linkStatus,
        httpStatus: offer.httpStatus,
        lastVerifiedAt: offer.lastVerifiedAt,
      });
    }
  } else {
    // 고유 URL 단위로 1회씩만 프로브
    const uniqueUrls = [...new Set(allDiscounts.map((d) => d.url))];
    const urlProbeCache = new Map<string, ProbeResult>();
    const concurrency = 4;

    for (let i = 0; i < uniqueUrls.length; i += concurrency) {
      const batch = uniqueUrls.slice(i, i + concurrency);
      await Promise.all(
        batch.map(async (url) => {
          const probe = await probeUrl(url, {
            fetchImpl: options.fetchImpl,
            retryDelayMs: options.retryDelayMs,
          });
          urlProbeCache.set(url, probe);
        }),
      );
    }

    for (const offer of allDiscounts) {
      totalChecked += 1;
      const daysLeft = getDaysUntilExpiry(offer.expiresAt, now);
      const probe = urlProbeCache.get(offer.url) ?? {
        ok: false,
        transientNetworkError: true,
      };
      const prevOffer = prevOfferMap.get(offer.id);

      let linkStatus: LinkStatus = 'OK';
      let lastVerifiedAt = nowIso;
      let httpStatus = probe.status;

      if (!probe.ok) {
        if (probe.transientNetworkError && prevOffer?.linkStatus === 'OK') {
          // 1회성 해외 러너 지연/타임아웃: 즉시 BROKEN으로 떨어뜨리지 않고 UNVERIFIED로 완화
          linkStatus = 'UNVERIFIED';
          httpStatus = probe.status ?? prevOffer.httpStatus;
          lastVerifiedAt = prevOffer.lastVerifiedAt;
        } else {
          linkStatus = 'BROKEN';
        }
      } else if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
        linkStatus = 'EXPIRING';
      }

      results.set(offer.id, {
        linkStatus,
        httpStatus,
        lastVerifiedAt,
      });
    }
  }

  const nextServices = catalog.services.map((service) => ({
    ...service,
    discounts: service.discounts.map((offer) => {
      const checked = results.get(offer.id);
      if (!checked) return offer;

      if (checked.linkStatus === 'OK') okCount += 1;
      else if (checked.linkStatus === 'EXPIRING') expiringCount += 1;
      else if (checked.linkStatus === 'BROKEN') brokenCount += 1;
      else if (checked.linkStatus === 'UNVERIFIED') unverifiedCount += 1;

      return {
        ...offer,
        linkStatus: checked.linkStatus,
        httpStatus: checked.httpStatus,
        lastVerifiedAt: checked.lastVerifiedAt,
      };
    }),
  }));

  return {
    catalog: {
      ...catalog,
      services: nextServices,
    },
    summary: {
      totalChecked,
      okCount,
      expiringCount,
      brokenCount,
      unverifiedCount,
      skipped: skipNetwork,
    },
  };
}
