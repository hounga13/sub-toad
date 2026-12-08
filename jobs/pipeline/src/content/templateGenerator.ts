import {
  calculateDiscountedMonthlyKrw,
  formatKrw,
  getAnnualSavings,
  getMonthlyEquivalentKrw,
  isOfferApplicableToPlan,
  validatePromoContent,
  type Catalog,
  type ChangeEvent,
  type PromoContent,
  type PromoFact,
} from '@sub-toad/shared';
import { formatKstDate, formatKstIso } from '../storage/jsonStore.ts';
import { markdownToSafeHtml } from './markdownToHtml.ts';
import type { ContentGenerator, ContentGeneratorInput } from './types.ts';

interface HighlightPick {
  serviceName: string;
  serviceSlug: string;
  planName: string;
  baseMonthlyKrw: number;
  discountedMonthlyKrw: number;
  discountTitle: string;
  discountPercent?: number;
  annualSavingsKrw: number;
  caveat: string;
  sourceUrl: string;
  lastVerifiedAt: string;
}

function pickTopHighlights(catalog: Catalog, usdToKrw: number): HighlightPick[] {
  const picks: HighlightPick[] = [];

  for (const service of catalog.services) {
    const annual = getAnnualSavings(service.plans, usdToKrw);
    let chosenPlan =
      service.plans.find((p) => p.billingCycle === 'MONTHLY') ?? service.plans[0];
    if (!chosenPlan) continue;

    let bestOffer = service.discounts[0];
    let bestCalc = bestOffer
      ? calculateDiscountedMonthlyKrw(
          getMonthlyEquivalentKrw(chosenPlan, usdToKrw),
          bestOffer,
          chosenPlan,
        )
      : null;

    for (const plan of service.plans) {
      const planBase = getMonthlyEquivalentKrw(plan, usdToKrw);
      for (const offer of service.discounts) {
        if (!isOfferApplicableToPlan(plan, offer)) continue;
        const calc = calculateDiscountedMonthlyKrw(planBase, offer, plan);
        if (
          calc.monthlySavingsKrw > 0 &&
          (!bestCalc || calc.monthlySavingsKrw > bestCalc.monthlySavingsKrw)
        ) {
          chosenPlan = plan;
          bestOffer = offer;
          bestCalc = calc;
        }
      }
    }

    if (!bestOffer || !bestCalc || bestCalc.monthlySavingsKrw <= 0) continue;

    const baseMonthlyKrw = bestCalc.baseMonthlyKrw;
    const annualSavingsKrw = Math.max(
      bestCalc.annualSavingsKrw,
      annual?.savingsKrw ?? 0,
    );

    picks.push({
      serviceName: service.name,
      serviceSlug: service.slug,
      planName: chosenPlan.name,
      baseMonthlyKrw,
      discountedMonthlyKrw: bestCalc.discountedMonthlyKrw,
      discountTitle: bestOffer.title,
      discountPercent:
        bestOffer.discountType === 'PERCENT'
          ? Math.round(bestOffer.discountValue)
          : bestCalc.effectiveDiscountPercent > 0
            ? bestCalc.effectiveDiscountPercent
            : undefined,
      annualSavingsKrw,
      caveat: bestOffer.caveats[0] ?? '적용 전 공식 페이지 조건 확인 권장',
      sourceUrl: bestOffer.url,
      lastVerifiedAt: bestOffer.lastVerifiedAt,
    });
  }

  return picks
    .sort((a, b) => b.annualSavingsKrw - a.annualSavingsKrw)
    .slice(0, 4);
}

function buildFacts(
  highlights: HighlightPick[],
  changes: ChangeEvent[],
): PromoFact[] {
  const facts: PromoFact[] = [];

  for (const item of highlights) {
    facts.push(
      {
        serviceName: item.serviceName,
        label: `${item.planName} 기본 월 요금`,
        numericValue: item.baseMonthlyKrw,
        unit: 'KRW',
        sourceUrl: item.sourceUrl,
        lastVerifiedAt: item.lastVerifiedAt,
      },
      {
        serviceName: item.serviceName,
        label: `${item.discountTitle} 적용 체감가`,
        numericValue: item.discountedMonthlyKrw,
        unit: 'KRW',
        sourceUrl: item.sourceUrl,
        lastVerifiedAt: item.lastVerifiedAt,
      },
      {
        serviceName: item.serviceName,
        label: '연간 예상 절감액',
        numericValue: item.annualSavingsKrw,
        unit: 'KRW',
        sourceUrl: item.sourceUrl,
        lastVerifiedAt: item.lastVerifiedAt,
      },
    );

    if (typeof item.discountPercent === 'number') {
      facts.push({
        serviceName: item.serviceName,
        label: '할인/절감률',
        numericValue: item.discountPercent,
        unit: 'PERCENT',
        sourceUrl: item.sourceUrl,
        lastVerifiedAt: item.lastVerifiedAt,
      });
    }
  }

  for (const ev of changes.slice(0, 4)) {
    facts.push({
      serviceName: ev.serviceName,
      label: ev.targetName,
      unit: 'TEXT',
      sourceUrl: ev.sourceUrl,
      lastVerifiedAt: ev.detectedAt,
    });
  }

  return facts;
}

/**
 * 외부 LLM 없이 팩트(facts) 기반으로 자연스러운 블로그·X·스레드 초안을 생성하는 템플릿 엔진
 */
export class RuleBasedTemplateGenerator implements ContentGenerator {
  readonly name = 'rule-based-template-generator';

  async generate(input: ContentGeneratorInput): Promise<PromoContent[]> {
    const now = input.now ?? new Date();
    const dateStr = formatKstDate(now);
    const createdAt = formatKstIso(now);
    const [, month, day] = dateStr.split('-');
    const koreanDate = `${Number(month)}월 ${Number(day)}일`;

    const highlights = pickTopHighlights(input.catalog, input.fxRates.rates.KRW);
    const facts = buildFacts(highlights, input.changes);

    const siteUrl = (
      process.env.SITE_URL || 'https://hounga13.github.io/sub-toad/'
    ).replace(/\/?$/, '/');

    const activeChanges = input.changes.filter((c) => c.type !== 'LINK_BROKEN');
    const topPick = highlights[0];
    const secondPick = highlights[1];

    // 1. 블로그 초안 생성
    const blogTitle =
      activeChanges.length > 0
        ? `[${koreanDate} 구독 체크] 오늘 확인된 구독 가격 변동과 실속 할인 정리`
        : `[${koreanDate} 구독 체크] 매달 나가는 고정비, 공식 할인으로 줄여보는 점검표`;

    const changeLines =
      activeChanges.length > 0
        ? activeChanges
            .slice(0, 4)
            .map((c) => `- **${c.serviceName}**: ${c.summary} ([출처 확인](${c.sourceUrl}))`)
        : [
            `- 오늘은 주요 ${input.catalog.services.length}개 구독 서비스의 요금 변동 없이 기존 혜택이 안정적으로 유지되고 있습니다.`,
          ];

    const tableRows = highlights.map(
      (h) =>
        `| [${h.serviceName}](${siteUrl}services/${h.serviceSlug}/) (${h.planName}) | ${formatKrw(h.baseMonthlyKrw)} | ${formatKrw(h.discountedMonthlyKrw)} | 연 ${formatKrw(h.annualSavingsKrw)} | [공식/안내](${h.sourceUrl}) |`,
    );

    const caveatLines = highlights.map(
      (h) => `- **${h.serviceName}**: ${h.discountTitle} — ${h.caveat}`,
    );

    const blogMarkdown = [
      `# ${blogTitle}`,
      '',
      `> ${koreanDate} 오전 공식 페이지 확인 기준으로 [구독 두꺼비](${siteUrl})가 주요 구독 서비스 요금제와 묶음·이벤트 할인 꿀팁을 다시 점검했습니다.`,
      '',
      '매달 자동 결제되는 구독 서비스는 한두 개씩 늘어나면 고정비 부담이 생각보다 커지곤 합니다. 요금제를 해지하지 않더라도 **연간 결제 전환, 통신사·멤버십 묶음(유독·T우주·KT 구독), 학생·가족 요금제**를 챙기면 지출을 차분하게 줄일 수 있습니다.',
      '',
      '## 오늘의 가격·혜택 변동 요약',
      ...changeLines,
      '',
      '## 주요 구독 서비스 체감가 비교 표',
      '| 서비스 (기준 요금제) | 기본 월 요금 | 할인 적용 체감가 | 연간 절감 가능액 | 출처 |',
      '| :--- | ---: | ---: | ---: | :---: |',
      ...tableRows,
      '',
      '## 적용 전 확인해야 할 조건 및 유의사항',
      ...caveatLines,
      '',
      '## 한눈에 비교하기',
      `전체 구독 서비스 요금과 유독·T우주·공동구독 결합 할인 비교는 👉 **[구독 두꺼비에서 바로 확인하기](${siteUrl})**`,
      '',
      `모든 가격과 할인 조건은 **${dateStr} 공식 페이지 확인 기준**으로 정리되었으며, 통신사/카드사 이벤트 정책에 따라 변경될 수 있습니다. 실제 결제 전 연결된 공식 안내 링크에서 세부 조건을 한 번 더 확인해 주세요.`,
    ].join('\n');

    const blogPlainText = blogMarkdown
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
      .replace(/[*#>`|]/g, '');

    const blogGuardrail = validatePromoContent(
      {
        title: blogTitle,
        plainText: blogPlainText,
        bodyMarkdown: blogMarkdown,
      },
      facts,
    );

    const blogItem: PromoContent = {
      id: `${input.batchId}-blog`,
      batchId: input.batchId,
      createdAt,
      channel: 'BLOG',
      title: blogTitle,
      bodyMarkdown: blogMarkdown,
      bodyHtml: markdownToSafeHtml(blogMarkdown),
      plainText: blogPlainText,
      hashtags: ['#구독관리', '#고정비절약', '#구독할인', '#구독두꺼비'],
      facts,
      guardrailReport: blogGuardrail,
      publishMode: input.publishMode,
      status: 'DRAFT',
    };

    // 2. X (트위터) 초안 생성 (짧은 호흡, 280자 내외)
    const xTitle = `${koreanDate} 구독 고정비 점검 메모`;
    const xLines = [
      `${koreanDate} 구독 두꺼비 확인 기준, 고정비 줄이기 좋은 공식 혜택 정리`,
      topPick
        ? `• ${topPick.serviceName}: 월 ${formatKrw(topPick.baseMonthlyKrw)} → ${formatKrw(topPick.discountedMonthlyKrw)} (${topPick.discountTitle})`
        : '',
      secondPick
        ? `• ${secondPick.serviceName}: 연간 최대 ${formatKrw(secondPick.annualSavingsKrw)} 절감 가능`
        : '',
      activeChanges[0] ? `• 오늘 변동: ${activeChanges[0].summary}` : '',
      `구독료·할인 비교 👉 ${siteUrl}`,
    ].filter(Boolean);

    const xHashtags = ['#구독절약', '#구독두꺼비', '#고정비관리'];
    const xText = `${xLines.join('\n')}\n\n${xHashtags.join(' ')}`;

    const xItem: PromoContent = {
      id: `${input.batchId}-x`,
      batchId: input.batchId,
      createdAt,
      channel: 'X',
      title: xTitle,
      bodyMarkdown: xText,
      plainText: xText,
      hashtags: xHashtags,
      facts,
      guardrailReport: validatePromoContent(
        { title: xTitle, plainText: xText, bodyMarkdown: xText },
        facts,
      ),
      publishMode: input.publishMode,
      status: 'DRAFT',
    };

    // 3. 스레드(Threads) 초안 생성 (대화형 공감 톤)
    const threadsTitle = `${koreanDate} 오늘의 구독 점검`;
    const threadsLines = [
      `이번 달 카드 명세서에서 구독료가 유독 크게 느껴진다면, 해지 전에 공식 할인부터 확인해 보세요 (${koreanDate} 확인 기준).`,
      '',
      ...highlights.slice(0, 3).map(
        (h) =>
          `- ${h.serviceName}: 기본 ${formatKrw(h.baseMonthlyKrw)} → ${h.discountTitle} 적용 시 ${formatKrw(h.discountedMonthlyKrw)}`,
      ),
      '',
      activeChanges[0]
        ? `오늘 새로 확인된 변동: ${activeChanges[0].summary}`
        : `오늘 기준 ${input.catalog.services.length}개 서비스 요금과 공식 링크 정상 확인 완료.`,
      `전체 구독료 & 유독·T우주 결합 할인 비교 👇\n${siteUrl}`,
    ];

    const threadsHashtags = ['#구독관리', '#생활비절약', '#OTT할인', '#구독두꺼비'];
    const threadsText = `${threadsLines.join('\n')}\n\n${threadsHashtags.join(' ')}`;

    const threadsItem: PromoContent = {
      id: `${input.batchId}-threads`,
      batchId: input.batchId,
      createdAt,
      channel: 'THREADS',
      title: threadsTitle,
      bodyMarkdown: threadsText,
      plainText: threadsText,
      hashtags: threadsHashtags,
      facts,
      guardrailReport: validatePromoContent(
        {
          title: threadsTitle,
          plainText: threadsText,
          bodyMarkdown: threadsText,
        },
        facts,
      ),
      publishMode: input.publishMode,
      status: 'DRAFT',
    };

    return [blogItem, xItem, threadsItem];
  }
}
