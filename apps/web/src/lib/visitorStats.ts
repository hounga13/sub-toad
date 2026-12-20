export interface VisitorStats {
  today: number;
  total: number;
  date: string;
}

/**
 * KST(UTC+9) 기준 YYYY-MM-DD 날짜 키를 반환합니다.
 */
export function getKstDateKey(now: Date = new Date()): string {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

/**
 * 쉼표·K·M 표기가 포함된 숫자 문자열을 정수로 변환합니다.
 * 예: "1,234" -> 1234, "1.5K" -> 1500, "2.3M" -> 2300000
 */
export function parseCompactCount(raw: string): number | null {
  const cleaned = raw.trim().replaceAll(',', '').toUpperCase();
  if (!cleaned) return null;

  const match = cleaned.match(/^(\d+(?:\.\d+)?)([KMB])?$/);
  if (!match) return null;

  const value = Number(match[1]);
  if (!Number.isFinite(value) || value < 0) return null;

  const unit = match[2];
  if (unit === 'K') return Math.round(value * 1_000);
  if (unit === 'M') return Math.round(value * 1_000_000);
  if (unit === 'B') return Math.round(value * 1_000_000_000);
  return Math.round(value);
}

/**
 * visitorbadge.io combined SVG 응답에서 오늘(today)과 누적(total) 방문자 수를 추출합니다.
 * 예: <title>VISITORS: 12 / 345</title>
 */
export function parseVisitorBadgeSvg(
  svgText: string,
): { today: number; total: number } | null {
  const titleMatch = svgText.match(/<title>([^<]+)<\/title>/i);
  const ariaMatch = svgText.match(/aria-label="([^"]+)"/i);
  const label = titleMatch?.[1] ?? ariaMatch?.[1] ?? '';

  const pairMatch = label.match(/VISITORS:\s*([0-9.,KMBkmb]+)\s*\/\s*([0-9.,KMBkmb]+)/i);
  if (!pairMatch) return null;

  const today = parseCompactCount(pairMatch[1]!);
  const total = parseCompactCount(pairMatch[2]!);
  if (today === null || total === null) return null;

  return { today, total };
}
