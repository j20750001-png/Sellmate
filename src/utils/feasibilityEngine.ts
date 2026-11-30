import type {
  FeasibilityDiagnosisInput,
  FeasibilityDiagnosisResult,
  FeasibilityFinancialSummary,
  FeasibilityScoreCriterion,
  PlatformId,
  ProductRecord,
  RiskLevel,
} from '../types';
import {
  calculateProfitBreakdown,
  formatKRW,
  PLATFORM_FEE_PRESETS,
} from './profitEngine';

export const FEASIBILITY_SCORE_WEIGHTS = {
  profitability: { label: '수익성', maxScore: 25 },
  marketability: { label: '시장성', maxScore: 20 },
  competitiveness: { label: '경쟁력', maxScore: 20 },
  capitalBurden: { label: '초기 투자 부담', maxScore: 15 },
  differentiation: { label: '차별화 가능성', maxScore: 10 },
  riskManagement: { label: '위험 관리', maxScore: 10 },
} as const;

export const FEASIBILITY_SOURCING_OPTIONS = [
  '국내 도매',
  '해외 소싱',
  '구매대행',
  '위탁 판매',
  '자체 제조 / OEM',
] as const;

export const FEASIBILITY_DISCLAIMER =
  '본 점수와 진단 결과는 사용자가 입력한 조건과 공식 플랫폼 수수료율, AI 추정치를 종합한 참고용 분석입니다. 실제 시장의 판매량·검색량·성공 확률이나 실현 수익을 보장하지 않으며, 미입력 변동비(배송·포장·광고·반품·세금)는 판매 전 정밀 수익 계산기에서 반드시 재검증하세요.';

export function sanitizeNoGuaranteeText(text: string): string {
  return text
    .replace(/성공\s*확률(\s*은|\s*이)?\s*\d+(\.\d+)?%/g, '참고 사업성 평가')
    .replace(/(100%|무조건|반드시)\s*(성공|수익|매출|완판)/g, '긍정적 수익 여지')
    .replace(/수익(을|이)?\s*보장/g, '수익 구조 검토 가능');
}

export function calculateFeasibilityFinancials(
  input: FeasibilityDiagnosisInput
): FeasibilityFinancialSummary {
  const platform: PlatformId =
    input.platform in PLATFORM_FEE_PRESETS ? input.platform : 'smartstore';
  const preset = PLATFORM_FEE_PRESETS[platform];

  const sellingPrice = Math.max(0, Math.round(Number(input.sellingPrice) || 0));
  const purchaseCost = Math.max(0, Math.round(Number(input.purchaseCost) || 0));
  const initialCapital = Math.max(0, Math.round(Number(input.initialCapital) || 0));

  const platformFeeAmount = Math.round(sellingPrice * (preset.platformFeeRate / 100));
  const paymentFeeAmount = preset.includePaymentFeeInPlatform
    ? 0
    : Math.round(sellingPrice * (preset.paymentFeeRate / 100));
  const totalFeeAmount = platformFeeAmount + paymentFeeAmount;
  const effectiveFeeRate =
    preset.platformFeeRate + (preset.includePaymentFeeInPlatform ? 0 : preset.paymentFeeRate);

  // Confirmed inputs + official fee preset ONLY (no unentered variable costs committed)
  const grossProfitAfterFees = sellingPrice - purchaseCost - totalFeeAmount;
  const grossMarginAfterFeesRate =
    sellingPrice > 0 ? Number(((grossProfitAfterFees / sellingPrice) * 100).toFixed(1)) : 0;

  // Transparent reference simulation for unentered variable costs (explicitly marked as reference assumption)
  const isConsignmentOrDropship =
    input.sourcingMethod.includes('위탁') || input.sourcingMethod.includes('구매대행');
  const referenceShippingFee = 3000;
  const referencePackagingFee = isConsignmentOrDropship ? 0 : 500;
  const referenceReturnReserve = 200;

  const breakdown = calculateProfitBreakdown({
    productName: input.productName || '진단 상품',
    platform,
    purchaseCost,
    sellingPrice,
    platformFeeRate: preset.platformFeeRate,
    paymentFeeRate: preset.paymentFeeRate,
    includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
    shippingFee: referenceShippingFee,
    packagingFee: referencePackagingFee,
    adCost: 0,
    returnCostMode: 'fixed',
    returnRate: 0,
    returnLossPerUnit: 0,
    directReturnReserve: referenceReturnReserve,
    otherCost: 0,
    vatMode: 'general',
    purchaseVatDeductible: !input.sourcingMethod.includes('구매대행'),
    initialFixedCost: initialCapital,
    targetNetProfit: 5000,
    targetMarginRate: 25,
  });

  const referenceNetProfit = breakdown.netProfit;
  const referenceNetMarginRate = Number(breakdown.netMarginRate.toFixed(1));

  // Initial capital allocation based on sourcing method
  const suggestedStockRatioPct = input.sourcingMethod.includes('위탁')
    ? 20
    : input.sourcingMethod.includes('제조') || input.sourcingMethod.includes('해외')
    ? 65
    : 55;

  const targetStockBudget = Math.round(initialCapital * (suggestedStockRatioPct / 100));
  const suggestedInitialUnits =
    purchaseCost > 0 ? Math.max(0, Math.floor(targetStockBudget / purchaseCost)) : 0;
  const suggestedStockBudget = suggestedInitialUnits * purchaseCost;
  const suggestedReserveBudget = Math.max(0, initialCapital - suggestedStockBudget);

  const breakEvenUnitsOnCapital =
    referenceNetProfit > 0 && initialCapital > 0
      ? Math.ceil(initialCapital / referenceNetProfit)
      : referenceNetProfit > 0
      ? 1
      : null;

  const breakEvenUnitsOnStock =
    referenceNetProfit > 0 && suggestedStockBudget > 0
      ? Math.ceil(suggestedStockBudget / referenceNetProfit)
      : referenceNetProfit > 0
      ? 1
      : null;

  return {
    sellingPrice,
    purchaseCost,
    platform,
    platformLabel: preset.label,
    platformFeeRate: preset.platformFeeRate,
    paymentFeeRate: preset.includePaymentFeeInPlatform ? 0 : preset.paymentFeeRate,
    includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
    effectiveFeeRate: Number(effectiveFeeRate.toFixed(2)),
    platformFeeAmount,
    paymentFeeAmount,
    totalFeeAmount,
    grossProfitAfterFees,
    grossMarginAfterFeesRate,
    unenteredCosts: [
      '실제 택배비/배송비(무료배송·조건부 여부)',
      '포장·부자재비',
      '광고·마케팅비(CPA/ROAS)',
      '반품·교환 예상 손실 충당금',
      '과세 유형(일반/간이) 및 매입세액 공제 여부에 따른 부가세',
    ],
    referenceAssumptionsNote: `배송비(${formatKRW(referenceShippingFee)}), 포장비(${formatKRW(
      referencePackagingFee
    )}), 반품충당금(${formatKRW(
      referenceReturnReserve
    )}), 일반과세자 부가세 기준 참고 가정치 적용 (광고비는 미입력으로 0원 기준 · 실제 사업자/물류 조건에 따라 변동)`,
    referenceShippingFee,
    referencePackagingFee,
    referenceReturnReserve,
    referenceVatAmount: breakdown.vatAmount,
    referenceNetProfit,
    referenceNetMarginRate,
    initialCapital,
    suggestedStockRatioPct,
    suggestedInitialUnits,
    suggestedStockBudget,
    suggestedReserveBudget,
    breakEvenUnitsOnCapital,
    breakEvenUnitsOnStock,
    breakEvenPrice: breakdown.breakEvenPrice,
  };
}

export function normalizeFeasibilityScores(raw: {
  profitability?: { score?: unknown; reason?: unknown };
  marketability?: { score?: unknown; reason?: unknown };
  competitiveness?: { score?: unknown; reason?: unknown };
  capitalBurden?: { score?: unknown; reason?: unknown };
  differentiation?: { score?: unknown; reason?: unknown };
  riskManagement?: { score?: unknown; reason?: unknown };
}): FeasibilityDiagnosisResult['scores'] {
  const clamp = (val: unknown, max: number, fallback: number) => {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(0, n));
  };

  const profitability: FeasibilityScoreCriterion = {
    key: 'profitability',
    label: FEASIBILITY_SCORE_WEIGHTS.profitability.label,
    maxScore: FEASIBILITY_SCORE_WEIGHTS.profitability.maxScore,
    score: clamp(raw.profitability?.score, 25, 15),
    reason: sanitizeNoGuaranteeText(
      String(raw.profitability?.reason || '입력된 매입가·판매가 및 플랫폼 수수료 구조 기준 참고 평가입니다.')
    ),
  };
  const marketability: FeasibilityScoreCriterion = {
    key: 'marketability',
    label: FEASIBILITY_SCORE_WEIGHTS.marketability.label,
    maxScore: FEASIBILITY_SCORE_WEIGHTS.marketability.maxScore,
    score: clamp(raw.marketability?.score, 20, 12),
    reason: sanitizeNoGuaranteeText(
      String(raw.marketability?.reason || '카테고리 수요 특성과 목표 고객층 적합도 기준 AI 추정 평가입니다.')
    ),
  };
  const competitiveness: FeasibilityScoreCriterion = {
    key: 'competitiveness',
    label: FEASIBILITY_SCORE_WEIGHTS.competitiveness.label,
    maxScore: FEASIBILITY_SCORE_WEIGHTS.competitiveness.maxScore,
    score: clamp(raw.competitiveness?.score, 20, 11),
    reason: sanitizeNoGuaranteeText(
      String(raw.competitiveness?.reason || '판매 플랫폼 내 예상 가격·진입 경쟁 강도 기준 AI 추정 평가입니다.')
    ),
  };
  const capitalBurden: FeasibilityScoreCriterion = {
    key: 'capitalBurden',
    label: FEASIBILITY_SCORE_WEIGHTS.capitalBurden.label,
    maxScore: FEASIBILITY_SCORE_WEIGHTS.capitalBurden.maxScore,
    score: clamp(raw.capitalBurden?.score, 15, 10),
    reason: sanitizeNoGuaranteeText(
      String(raw.capitalBurden?.reason || '초기 투자 가능 금액과 매입 단가·공급 방식 적합도 평가입니다.')
    ),
  };
  const differentiation: FeasibilityScoreCriterion = {
    key: 'differentiation',
    label: FEASIBILITY_SCORE_WEIGHTS.differentiation.label,
    maxScore: FEASIBILITY_SCORE_WEIGHTS.differentiation.maxScore,
    score: clamp(raw.differentiation?.score, 10, 6),
    reason: sanitizeNoGuaranteeText(
      String(raw.differentiation?.reason || '상품 특징·구성 차별화 여지에 대한 AI 참고 평가입니다.')
    ),
  };
  const riskManagement: FeasibilityScoreCriterion = {
    key: 'riskManagement',
    label: FEASIBILITY_SCORE_WEIGHTS.riskManagement.label,
    maxScore: FEASIBILITY_SCORE_WEIGHTS.riskManagement.maxScore,
    score: clamp(raw.riskManagement?.score, 10, 6),
    reason: sanitizeNoGuaranteeText(
      String(raw.riskManagement?.reason || '재고 회전·반품·미입력 비용 변동 위험을 고려한 평가입니다.')
    ),
  };

  const totalScore =
    profitability.score +
    marketability.score +
    competitiveness.score +
    capitalBurden.score +
    differentiation.score +
    riskManagement.score;

  return {
    profitability,
    marketability,
    competitiveness,
    capitalBurden,
    differentiation,
    riskManagement,
    totalScore,
  };
}

export function detectInputDataLimitations(
  input: FeasibilityDiagnosisInput,
  financials: FeasibilityFinancialSummary
): string[] {
  const limitations: string[] = [
    '본 진단에서는 실시간 쇼핑몰 크롤링이나 외부 검색량·판매량 API가 조회되지 않았으므로, 시장성·경쟁 강도·재고 위험은 AI 추정치로 제공됩니다.',
    '배송비·포장비·광고비·반품비·부가세는 사용자 입력 항목에 포함되지 않아 임의로 확정하지 않았으며, 참고 시뮬레이션과 차감 전 기준 이익을 분리 표시했습니다.',
  ];

  if (financials.sellingPrice <= financials.purchaseCost) {
    limitations.push(
      '예상 판매가격이 매입가격 이하로 입력되어 정상적인 수익 구조가 성립하지 않습니다. 매입가·판매가를 다시 점검하세요.'
    );
  } else if (financials.referenceNetProfit <= 0) {
    limitations.push(
      '표준 배송비·부가세 참고 가정치 적용 시 개당 순이익이 0원 이하이므로, 손익분기점 수량 산출이 제한되며 가격 또는 원가 구조 조정이 필요합니다.'
    );
  }

  if (financials.initialCapital > 0 && financials.purchaseCost > financials.initialCapital) {
    limitations.push(
      '입력하신 초기 투자 가능 금액이 1개당 매입가격보다 적어 초도 재고 확보(1개 이상)에 제약이 있습니다.'
    );
  }

  if (!input.targetCustomer || input.targetCustomer.trim().length < 4) {
    limitations.push(
      '목표 고객층 정보가 구체적으로 입력되지 않아 타깃 적합도 및 마케팅 전략 평가에 한계가 있습니다.'
    );
  }

  if (!input.productFeatures || input.productFeatures.trim().length < 6) {
    limitations.push(
      '상품의 구체적 스펙·소재·차별화 포인트가 입력되지 않아 차별화 가능성 및 위험 요소 평가는 일반 카테고리 특성 기반 추정치입니다.'
    );
  }

  return limitations;
}

export function buildProductRecordFromFeasibility(
  result: FeasibilityDiagnosisResult
): ProductRecord {
  const nowIso = new Date().toISOString();
  const { input, financials, scores, analysis } = result;
  return {
    id: `feas-prod-${Date.now().toString(36)}`,
    name: input.productName.trim(),
    category: input.category,
    platform: financials.platform,
    purchaseCost: financials.purchaseCost,
    sellingPrice: financials.sellingPrice,
    platformFeeRate: financials.platformFeeRate,
    paymentFeeRate: financials.paymentFeeRate,
    includePaymentFeeInPlatform: financials.includePaymentFeeInPlatform,
    shippingFee: financials.referenceShippingFee,
    packagingFee: financials.referencePackagingFee,
    adCost: 0,
    returnReserve: financials.referenceReturnReserve,
    otherCost: 0,
    vatMode: 'general',
    netProfit: financials.referenceNetProfit,
    netMarginRate: financials.referenceNetMarginRate,
    initialStockUnits: Math.max(1, financials.suggestedInitialUnits),
    initialInvestment: financials.suggestedStockBudget || financials.purchaseCost,
    competitionRisk: analysis.competitionLevel as RiskLevel,
    shippingBurden: financials.sellingPrice > 0 && financials.referenceShippingFee / financials.sellingPrice > 0.2 ? '높음' : '보통',
    returnRisk: analysis.inventoryRiskLevel as RiskLevel,
    favorite: false,
    notes: `[AI 사업성 종합 진단 ${scores.totalScore}/100점] ${analysis.finalVerdictLabel} · 공급: ${input.sourcingMethod} · 타깃: ${input.targetCustomer || '미입력'}`,
    dataSource: result.dataSource,
    verifiedAt: result.verifiedAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function formatFeasibilityReportText(result: FeasibilityDiagnosisResult): string {
  const { input, financials, scores, analysis } = result;
  const scoreLines = [
    scores.profitability,
    scores.marketability,
    scores.competitiveness,
    scores.capitalBurden,
    scores.differentiation,
    scores.riskManagement,
  ].map((s) => `- ${s.label}: ${s.score}/${s.maxScore}점 (${s.reason})`);

  return [
    `[SellMate AI 상품 사업성 종합 진단 리포트]`,
    `생성일시: ${result.verifiedAt} KST · 데이터 구분: ${result.dataSource}`,
    ``,
    `■ 진단 대상 상품 (실제 사용자 입력)`,
    `- 상품명: ${input.productName}`,
    `- 카테고리: ${input.category}`,
    `- 판매 플랫폼: ${financials.platformLabel} (수수료 참고율 ${financials.effectiveFeeRate}%)`,
    `- 공급 방식: ${input.sourcingMethod}`,
    `- 목표 고객층: ${input.targetCustomer || '미입력'}`,
    `- 예상 매입가: ${formatKRW(financials.purchaseCost)} / 예상 판매가: ${formatKRW(financials.sellingPrice)}`,
    `- 초기 투자 가능 금액: ${formatKRW(financials.initialCapital)}`,
    ``,
    `■ 종합 점수 (참고용 100점 만점): ${scores.totalScore} / 100점 (${analysis.finalVerdictLabel})`,
    ...scoreLines,
    ``,
    `■ 손익 및 초기 투자금·손익분기점 분석`,
    `- [확정 가능] 수수료 차감 후 1차 기준 이익 (배송·광고·부가세 차감 전): ${formatKRW(financials.grossProfitAfterFees)} (${financials.grossMarginAfterFeesRate.toFixed(1)}%)`,
    `- [참고 시뮬레이션] 표준 변동비 가정 적용 시 예상 순이익: ${formatKRW(financials.referenceNetProfit)} (순이익률 ${financials.referenceNetMarginRate.toFixed(1)}%)`,
    `  ※ 가정 기준: ${financials.referenceAssumptionsNote}`,
    `- 권장 초도 재고 예산(${financials.suggestedStockRatioPct}%): ${formatKRW(financials.suggestedStockBudget)} (약 ${financials.suggestedInitialUnits}개) / 마케팅·운영 예비비: ${formatKRW(financials.suggestedReserveBudget)}`,
    `- 손익분기점(초기 투자금 기준): ${financials.breakEvenUnitsOnCapital !== null ? `${financials.breakEvenUnitsOnCapital.toLocaleString('ko-KR')}개 판매` : '적자 구조로 산출 불가'} / 손익분기 판매가: ${financials.breakEvenPrice !== null ? formatKRW(financials.breakEvenPrice) : '산출 불가'}`,
    ``,
    `■ AI 종합 진단 (10대 항목)`,
    `1. 상품 시장성: ${analysis.marketabilitySummary}`,
    `2. 경쟁 강도 (${analysis.competitionLevel}): ${analysis.competitionSummary}`,
    `3. 재고 위험 (${analysis.inventoryRiskLevel}): ${analysis.inventoryRiskSummary}`,
    `4. 차별화 가능성: ${analysis.differentiationSummary}`,
    ...analysis.differentiationPoints.map((p, i) => `   ${i + 1}) ${p}`),
    `5. 주요 위험 요소:`,
    ...analysis.majorRiskFactors.map((r) => `   - ${r}`),
    `6. 추천 판매 전략:`,
    ...analysis.recommendedStrategies.map((s, i) => `   ${i + 1}) ${s}`),
    `7. 최종 진단 의견: ${analysis.finalOpinion}`,
    ``,
    `■ 분석 한계 및 주의사항`,
    ...result.dataLimitations.map((l) => `- ${l}`),
    ``,
    `※ ${result.disclaimer}`,
  ].join('\n');
}
