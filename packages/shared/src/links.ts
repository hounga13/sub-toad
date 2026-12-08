/**
 * 외부 URL이 안전한 HTTPS 프로토콜인지 검증합니다.
 * javascript:, data:, http: 등 안전하지 않은 스킴을 차단합니다.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * 만료일까지 남은 일수(D-day)를 계산합니다.
 * 이미 지났으면 음수, 당일이면 0, 미래면 양수를 반환합니다.
 */
export function getDaysUntilExpiry(
  expiresAt: string | undefined,
  now: Date = new Date(),
): number | null {
  if (!expiresAt) return null;
  const expiryTime = Date.parse(expiresAt);
  if (Number.isNaN(expiryTime)) return null;

  const diffMs = expiryTime - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * 제휴/공유 링크에 안전한 UTM 파라미터를 선택적으로 부여합니다.
 */
export function appendUtm(
  rawUrl: string,
  channel: 'dashboard' | 'blog' | 'x' | 'threads',
): string {
  if (!isSafeExternalUrl(rawUrl)) {
    return rawUrl;
  }
  const url = new URL(rawUrl);
  if (!url.searchParams.has('utm_source')) {
    url.searchParams.set('utm_source', 'gudok_dukkeobi');
  }
  if (!url.searchParams.has('utm_medium')) {
    url.searchParams.set('utm_medium', channel);
  }
  return url.toString();
}
