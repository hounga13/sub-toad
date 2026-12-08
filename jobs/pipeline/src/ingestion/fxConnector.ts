import { FxRatesSchema, type FxRates } from '@sub-toad/shared';
import type { ConnectorFetchResult, FxConnector } from './types.ts';
import { formatKstIso } from '../storage/jsonStore.ts';

const DEFAULT_FX_URL = 'https://open.er-api.com/v6/latest/USD';

export const DEFAULT_FALLBACK_FX: FxRates = {
  base: 'USD',
  rates: { KRW: 1420 },
  source: 'fallback-seed',
  fetchedAt: '2026-12-08T07:00:00+09:00',
  isFallback: true,
};

export class LiveFxConnector implements FxConnector {
  readonly name = 'open-er-api-usd-krw';
  private readonly offline: boolean;

  constructor(options?: { offline?: boolean }) {
    this.offline = Boolean(options?.offline);
  }

  async fetch(previous: FxRates | null): Promise<ConnectorFetchResult<FxRates>> {
    const safePrevious = previous ?? DEFAULT_FALLBACK_FX;

    if (this.offline) {
      return {
        data: { ...safePrevious, isFallback: true },
        usedFallback: true,
        note: '오프라인 모드: 기존 환율 데이터를 보존했습니다.',
      };
    }

    const url = process.env.FX_API_URL || DEFAULT_FX_URL;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timer);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const json = (await res.json()) as {
        rates?: { KRW?: number };
      };
      const krw = json?.rates?.KRW;
      if (typeof krw !== 'number' || !Number.isFinite(krw) || krw <= 500 || krw >= 5000) {
        throw new Error(`비정상 KRW 환율 값 수신: ${String(krw)}`);
      }

      const next = FxRatesSchema.parse({
        base: 'USD',
        rates: { KRW: Math.round(krw * 100) / 100 },
        source: url,
        fetchedAt: formatKstIso(),
        isFallback: false,
      });

      return {
        data: next,
        usedFallback: false,
        note: `실시간 USD/KRW 환율(${next.rates.KRW})을 갱신했습니다.`,
      };
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      return {
        data: { ...safePrevious, isFallback: true },
        usedFallback: true,
        note: `환율 조회 실패(${reason})로 기존 정상 환율(${safePrevious.rates.KRW}원)을 보존했습니다.`,
      };
    }
  }
}
