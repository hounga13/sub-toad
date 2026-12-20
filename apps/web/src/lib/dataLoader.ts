import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  BlogPostSchema,
  CatalogSchema,
  ChangeEventSchema,
  DailyUpdateBatchSchema,
  FxRatesSchema,
  PromoContentSchema,
  type BlogPost,
  type Catalog,
  type ChangeEvent,
  type DailyUpdateBatch,
  type FxRates,
  type PromoContent,
} from '@sub-toad/shared';

function resolveDataDir(): string {
  if (process.env.SUB_TOAD_DATA_DIR) {
    return path.resolve(process.env.SUB_TOAD_DATA_DIR);
  }
  // apps/web 기준으로 모노레포 루트의 data/ 탐색
  const fromApp = path.resolve(process.cwd(), '../../data');
  if (fs.existsSync(fromApp)) return fromApp;
  return path.resolve(process.cwd(), 'data');
}

function readDataFile<T>(
  filename: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  fallback: T,
): T {
  try {
    const filePath = path.join(resolveDataDir(), filename);
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    const result = schema.safeParse(parsed);
    return result.success ? result.data : fallback;
  } catch {
    return fallback;
  }
}

export interface DashboardDataset {
  catalog: Catalog;
  fxRates: FxRates;
  changes: ChangeEvent[];
  batches: DailyUpdateBatch[];
  promoQueue: PromoContent[];
  blogPosts: BlogPost[];
}

export function loadDashboardDataset(): DashboardDataset {
  const catalog = readDataFile(
    'catalog.json',
    CatalogSchema,
    {
      version: 1,
      updatedAt: '2026-12-08T07:00:00+09:00',
      services: [],
    },
  );

  const fxRates = readDataFile<FxRates>(
    'fx-rates.json',
    FxRatesSchema,
    {
      base: 'USD',
      rates: { KRW: 1420 },
      source: 'fallback',
      fetchedAt: '2026-12-08T07:00:00+09:00',
      isFallback: true,
    },
  );

  const changes = readDataFile(
    'changes.json',
    z.array(ChangeEventSchema),
    [],
  );

  const batches = readDataFile(
    'batches.json',
    z.array(DailyUpdateBatchSchema),
    [],
  );

  const promoQueue = readDataFile(
    'promo-queue.json',
    z.array(PromoContentSchema),
    [],
  );

  const blogPosts = readDataFile(
    'blog-posts.json',
    z.array(BlogPostSchema),
    [],
  );

  return {
    catalog,
    fxRates,
    changes,
    batches,
    promoQueue,
    blogPosts,
  };
}
