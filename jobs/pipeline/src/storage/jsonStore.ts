import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ZodType, ZodTypeDef } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 모노레포 루트 data/ 디렉터리 경로를 반환합니다.
 * SUB_TOAD_DATA_DIR 환경변수가 있으면 우선 사용합니다.
 */
export function resolveDataDir(): string {
  if (process.env.SUB_TOAD_DATA_DIR) {
    return path.resolve(process.env.SUB_TOAD_DATA_DIR);
  }
  return path.resolve(__dirname, '../../../../data');
}

export function dataPath(...segments: string[]): string {
  return path.join(resolveDataDir(), ...segments);
}

/**
 * JSON 파일을 읽어 Zod 스키마로 검증합니다.
 * 파일이 없거나 검증에 실패하면 fallback을 반환합니다.
 */
export function readJsonValidated<T>(
  filePath: string,
  schema: ZodType<T, ZodTypeDef, unknown>,
  fallback: T,
): { data: T; loaded: boolean; error?: string } {
  try {
    if (!fs.existsSync(filePath)) {
      return { data: fallback, loaded: false, error: '파일이 존재하지 않습니다.' };
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    const result = schema.safeParse(parsed);
    if (!result.success) {
      return {
        data: fallback,
        loaded: false,
        error: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      };
    }
    return { data: result.data, loaded: true };
  } catch (err) {
    return {
      data: fallback,
      loaded: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * 스키마 검증을 먼저 통과한 경우에만 임시 파일(.tmp)에 기록한 뒤
 * fs.renameSync로 원자적으로 교체합니다. 실패 시 기존 정상 파일을 손상시키지 않습니다.
 */
export function writeJsonAtomic<T>(
  filePath: string,
  data: T,
  schema: ZodType<T, ZodTypeDef, unknown>,
): T {
  const validated = schema.parse(data);
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });

  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(validated, null, 2)}\n`, 'utf-8');
  fs.renameSync(tmpPath, filePath);
  return validated;
}

/**
 * KST(UTC+9) 기준 YYYY-MM-DD 날짜 문자열을 반환합니다.
 */
export function formatKstDate(date: Date = new Date()): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

/**
 * KST ISO-8601 타임스탬프 문자열을 반환합니다.
 */
export function formatKstIso(date: Date = new Date()): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return `${kst.toISOString().slice(0, 19)}+09:00`;
}
