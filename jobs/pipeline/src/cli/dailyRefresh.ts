import { runDailyRefresh } from '../runDailyRefresh.ts';

async function main() {
  const args = process.argv.slice(2);
  const skipLinkCheck = args.includes('--skip-link-check');
  const offline = args.includes('--offline');
  const modeArg = args.find((a) => a.startsWith('--publish-mode='));
  const publishMode =
    modeArg === '--publish-mode=AUTO_PUBLISH'
      ? 'AUTO_PUBLISH'
      : modeArg === '--publish-mode=DRAFT'
        ? 'DRAFT'
        : undefined;

  const result = await runDailyRefresh({
    skipLinkCheck,
    offline,
    publishMode,
  });

  console.log(
    `[구독 두꺼비] 일일 갱신 완료 (${result.batch.status}): 서비스 ${result.batch.servicesChecked}종, 변경 ${result.changes.length}건, 초안 ${result.generated.length}건, 자동발행 ${result.batch.publishedContents}건`,
  );
  for (const note of result.batch.notes) {
    console.log(`  - ${note}`);
  }
}

main().catch((err) => {
  console.error('[구독 두꺼비] 일일 갱신 실패:', err);
  process.exit(1);
});
