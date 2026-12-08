import {
  getDaysUntilExpiry,
  isSafeExternalUrl,
  type Catalog,
  type LinkStatus,
} from '@sub-toad/shared';
import { formatKstIso } from '../storage/jsonStore.ts';

export interface LinkCheckSummary {
  totalChecked: number;
  okCount: number;
  expiringCount: number;
  brokenCount: number;
  skipped: boolean;
}

async function probeUrl(url: string): Promise<{ ok: boolean; status?: number }> {
  if (!isSafeExternalUrl(url)) {
    return { ok: false };
  }

  for (const method of ['HEAD', 'GET'] as const) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        method,
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'GudokDukkeobiBot/1.0 (+https://github.com)',
        },
      });
      clearTimeout(timer);

      // 일부 공식 사이트는 HEAD를 405로 거절하거나 봇 UA에 403을 반환하므로 405면 GET 재시도
      if (method === 'HEAD' && (res.status === 405 || res.status === 403)) {
        continue;
      }

      if (res.status === 404 || res.status === 410 || res.status >= 500) {
        return { ok: false, status: res.status };
      }

      // 2xx, 3xx, 혹은 봇 차단 403(페이지 존재는 확인됨)은 정상 접근 가능 범위로 취급
      return { ok: true, status: res.status };
    } catch {
      if (method === 'HEAD') continue;
      return { ok: false };
    }
  }

  return { ok: false };
}

/**
 * 카탈로그 내 모든 할인 링크의 HTTP 상태와 만료 임박 여부를 점검합니다.
 */
export async function checkCatalogLinks(
  catalog: Catalog,
  options: { skipNetwork?: boolean; now?: Date } = {},
): Promise<{ catalog: Catalog; summary: LinkCheckSummary }> {
  const now = options.now ?? new Date();
  const skipNetwork = Boolean(options.skipNetwork);
  const nowIso = formatKstIso(now);

  let totalChecked = 0;
  let okCount = 0;
  let expiringCount = 0;
  let brokenCount = 0;

  const allDiscounts = catalog.services.flatMap((s) => s.discounts);
  const concurrency = 4;
  const results = new Map<string, { linkStatus: LinkStatus; httpStatus?: number }>();

  for (let i = 0; i < allDiscounts.length; i += concurrency) {
    const batch = allDiscounts.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (offer) => {
        totalChecked += 1;
        const daysLeft = getDaysUntilExpiry(offer.expiresAt, now);

        if (skipNetwork) {
          const linkStatus: LinkStatus =
            daysLeft !== null && daysLeft <= 7 ? 'EXPIRING' : 'OK';
          results.set(offer.id, {
            linkStatus,
            httpStatus: offer.httpStatus,
          });
          return;
        }

        const probe = await probeUrl(offer.url);
        let linkStatus: LinkStatus = 'OK';
        if (!probe.ok) {
          linkStatus = 'BROKEN';
        } else if (daysLeft !== null && daysLeft <= 7) {
          linkStatus = 'EXPIRING';
        }

        results.set(offer.id, {
          linkStatus,
          httpStatus: probe.status,
        });
      }),
    );
  }

  const nextServices = catalog.services.map((service) => ({
    ...service,
    discounts: service.discounts.map((offer) => {
      const checked = results.get(offer.id);
      if (!checked) return offer;

      if (checked.linkStatus === 'OK') okCount += 1;
      else if (checked.linkStatus === 'EXPIRING') expiringCount += 1;
      else if (checked.linkStatus === 'BROKEN') brokenCount += 1;

      return {
        ...offer,
        linkStatus: checked.linkStatus,
        httpStatus: checked.httpStatus,
        lastVerifiedAt: skipNetwork ? offer.lastVerifiedAt : nowIso,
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
      skipped: skipNetwork,
    },
  };
}
