import { runAllBundleScrapers } from '../ingestion/scrapers/adapters.ts';

async function main() {
  const args = process.argv.slice(2);
  const offline = args.includes('--offline');

  const reports = await runAllBundleScrapers({ offline });
  console.log(`[구독 두꺼비] 결합 플랫폼 크롤러 실행 완료 (${reports.length}개 어댑터)`);

  for (const r of reports) {
    console.log(
      `  - [${r.status}] ${r.platformName} (${r.adapterId}): ${r.note}`,
    );
  }
}

main().catch((err) => {
  console.error('[구독 두꺼비] 크롤러 실행 실패:', err);
  process.exit(1);
});
