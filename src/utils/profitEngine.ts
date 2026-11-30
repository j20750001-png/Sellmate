import type { PlatformId, ProfitBreakdown, ProfitInputs } from '../types';

export interface PlatformFeePreset {
  id: PlatformId;
  label: string;
  platformFeeRate: number;
  paymentFeeRate: number;
  includePaymentFeeInPlatform: boolean;
  sourceLabel: string;
  note: string;
}

export const PLATFORM_FEE_PRESETS: Record<PlatformId, PlatformFeePreset> = {
  smartstore: {
    id: 'smartstore',
    label: '네이버 스마트스토어',
    platformFeeRate: 3.63,
    paymentFeeRate: 1.98,
    includePaymentFeeInPlatform: false,
    sourceLabel: '공식 자료 참고치 (부가세 포함 기준, 등급/유입경로별 상이)',
    note: '주문관리수수료(매출규모별 1.98~3.63%) + 네이버쇼핑 매출연동 수수료(2%) 구조가 분리 또는 결합되므로 결제수수료 중복 적용 여부를 확인하세요.',
  },
  coupang: {
    id: 'coupang',
    label: '쿠팡 (마켓플레이스)',
    platformFeeRate: 10.8,
    paymentFeeRate: 0,
    includePaymentFeeInPlatform: true,
    sourceLabel: '공식 자료 참고치 (카테고리 평균 약 4.4~11.99%)',
    note: '쿠팡 판매수수료에는 결제대행 수수료가 일반적으로 포함되어 있으므로 결제수수료 별도 차감을 끄는 것이 기본값입니다.',
  },
  ownmall: {
    id: 'ownmall',
    label: '자사몰 (카페24·아임웹 등)',
    platformFeeRate: 0,
    paymentFeeRate: 3.3,
    includePaymentFeeInPlatform: false,
    sourceLabel: '공식 자료 참고치 (PG 결제수수료 약 3.0~3.5%)',
    note: '플랫폼 판매수수료 0% 대신 PG사 결제수수료와 자체 광고비 비중이 큽니다.',
  },
  overseas: {
    id: 'overseas',
    label: '해외구매대행 (오픈마켓)',
    platformFeeRate: 9.0,
    paymentFeeRate: 2.0,
    includePaymentFeeInPlatform: false,
    sourceLabel: '공식 자료 참고치 (입점 마켓별 상이)',
    note: '해외결제 환전 수수료(약 1~2%)와 관부가세/배대지 비용을 매입가·기타비용에 정확히 반영하세요.',
  },
  custom: {
    id: 'custom',
    label: '직접 입력',
    platformFeeRate: 5.0,
    paymentFeeRate: 2.0,
    includePaymentFeeInPlatform: false,
    sourceLabel: '실제 사용자 입력',
    note: '계약된 수수료율과 결제수수료 포함 여부를 직접 설정합니다.',
  },
};

function sanitizeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

function computeNetVat(
  sellingPrice: number,
  purchaseCost: number,
  vatMode: ProfitInputs['vatMode'],
  purchaseVatDeductible: boolean
): { vatOutput: number; vatInputCredit: number; netVat: number } {
  if (vatMode === 'general') {
    const vatOutput = sellingPrice / 11;
    const vatInputCredit = purchaseVatDeductible ? purchaseCost / 11 : 0;
    const netVat = Math.max(0, vatOutput - vatInputCredit);
    return { vatOutput, vatInputCredit, netVat };
  }
  if (vatMode === 'simplified') {
    // 간이과세자 소매업 부가가치율 15% * 10% = 매출액의 1.5%
    const vatOutput = sellingPrice * 0.015;
    return { vatOutput, vatInputCredit: 0, netVat: vatOutput };
  }
  return { vatOutput: 0, vatInputCredit: 0, netVat: 0 };
}

function evaluateProfitAtPrice(price: number, inputs: ProfitInputs): number {
  const purchaseCost = sanitizeNonNegative(inputs.purchaseCost);
  const platformFeeRate = Math.min(99, sanitizeNonNegative(inputs.platformFeeRate));
  const paymentFeeRate = inputs.includePaymentFeeInPlatform
    ? 0
    : Math.min(99, sanitizeNonNegative(inputs.paymentFeeRate));
  const shippingFee = sanitizeNonNegative(inputs.shippingFee);
  const packagingFee = sanitizeNonNegative(inputs.packagingFee);
  const adCost = sanitizeNonNegative(inputs.adCost);
  const returnCost =
    inputs.returnCostMode === 'rate'
      ? (Math.min(100, sanitizeNonNegative(inputs.returnRate)) / 100) *
        sanitizeNonNegative(inputs.returnLossPerUnit)
      : sanitizeNonNegative(inputs.directReturnReserve);
  const otherCost = sanitizeNonNegative(inputs.otherCost);

  const feeAmount = price * ((platformFeeRate + paymentFeeRate) / 100);
  const { netVat } = computeNetVat(
    price,
    purchaseCost,
    inputs.vatMode,
    inputs.purchaseVatDeductible
  );

  const totalCost =
    purchaseCost +
    feeAmount +
    shippingFee +
    packagingFee +
    adCost +
    returnCost +
    otherCost +
    netVat;

  return price - totalCost;
}

function solvePriceForTargetProfit(inputs: ProfitInputs, targetProfit: number): number | null {
  const purchaseCost = sanitizeNonNegative(inputs.purchaseCost);
  const platformFeeRate = Math.min(99, sanitizeNonNegative(inputs.platformFeeRate));
  const paymentFeeRate = inputs.includePaymentFeeInPlatform
    ? 0
    : Math.min(99, sanitizeNonNegative(inputs.paymentFeeRate));
  const f = (platformFeeRate + paymentFeeRate) / 100;

  const shippingFee = sanitizeNonNegative(inputs.shippingFee);
  const packagingFee = sanitizeNonNegative(inputs.packagingFee);
  const adCost = sanitizeNonNegative(inputs.adCost);
  const returnCost =
    inputs.returnCostMode === 'rate'
      ? (Math.min(100, sanitizeNonNegative(inputs.returnRate)) / 100) *
        sanitizeNonNegative(inputs.returnLossPerUnit)
      : sanitizeNonNegative(inputs.directReturnReserve);
  const otherCost = sanitizeNonNegative(inputs.otherCost);

  const nonVatFixedCost =
    purchaseCost + shippingFee + packagingFee + adCost + returnCost + otherCost;

  if (inputs.vatMode === 'general') {
    const vatInputCredit = inputs.purchaseVatDeductible ? purchaseCost / 11 : 0;
    const v = 1 / 11;
    // Case A: P >= purchaseCost (if deductible), netVat = P/11 - vatInputCredit
    const denomWithVat = 1 - f - v;
    if (denomWithVat > 0.0001) {
      const candidateA = (nonVatFixedCost - vatInputCredit + targetProfit) / denomWithVat;
      if (!inputs.purchaseVatDeductible || candidateA >= purchaseCost) {
        return Math.max(0, Math.ceil(candidateA / 10) * 10);
      }
    }
    // Case B: P < purchaseCost (vat floors at 0)
    const denomNoVat = 1 - f;
    if (denomNoVat > 0.0001) {
      const candidateB = (nonVatFixedCost + targetProfit) / denomNoVat;
      if (candidateB <= purchaseCost) {
        return Math.max(0, Math.ceil(candidateB / 10) * 10);
      }
    }
    return null;
  }

  const v = inputs.vatMode === 'simplified' ? 0.015 : 0;
  const denom = 1 - f - v;
  if (denom <= 0.0001) return null;
  const solved = (nonVatFixedCost + targetProfit) / denom;
  return Math.max(0, Math.ceil(solved / 10) * 10);
}

function solvePriceForTargetMargin(
  inputs: ProfitInputs,
  targetMarginRate: number
): { price: number | null; note: string | null } {
  const m = Math.max(0, targetMarginRate) / 100;
  const purchaseCost = sanitizeNonNegative(inputs.purchaseCost);
  const platformFeeRate = Math.min(99, sanitizeNonNegative(inputs.platformFeeRate));
  const paymentFeeRate = inputs.includePaymentFeeInPlatform
    ? 0
    : Math.min(99, sanitizeNonNegative(inputs.paymentFeeRate));
  const f = (platformFeeRate + paymentFeeRate) / 100;

  const shippingFee = sanitizeNonNegative(inputs.shippingFee);
  const packagingFee = sanitizeNonNegative(inputs.packagingFee);
  const adCost = sanitizeNonNegative(inputs.adCost);
  const returnCost =
    inputs.returnCostMode === 'rate'
      ? (Math.min(100, sanitizeNonNegative(inputs.returnRate)) / 100) *
        sanitizeNonNegative(inputs.returnLossPerUnit)
      : sanitizeNonNegative(inputs.directReturnReserve);
  const otherCost = sanitizeNonNegative(inputs.otherCost);

  const nonVatFixedCost =
    purchaseCost + shippingFee + packagingFee + adCost + returnCost + otherCost;

  const v =
    inputs.vatMode === 'general' ? 1 / 11 : inputs.vatMode === 'simplified' ? 0.015 : 0;

  const denom = 1 - f - v - m;
  if (denom <= 0.0001) {
    const maxTheoreticalMargin = Math.max(0, (1 - f - v) * 100);
    return {
      price: null,
      note: `수수료(${(f * 100).toFixed(1)}%)와 부가세(${(v * 100).toFixed(1)}%)를 제외한 이론상 최대 가능 마진율은 ${maxTheoreticalMargin.toFixed(1)}%입니다. 목표 마진율을 낮춰주세요.`,
    };
  }

  if (inputs.vatMode === 'general' && inputs.purchaseVatDeductible) {
    const vatInputCredit = purchaseCost / 11;
    const candidateA = (nonVatFixedCost - vatInputCredit) / denom;
    if (candidateA >= purchaseCost) {
      return {
        price: Math.max(0, Math.ceil(candidateA / 10) * 10),
        note: null,
      };
    }
    const denomNoVat = 1 - f - m;
    if (denomNoVat > 0.0001) {
      const candidateB = nonVatFixedCost / denomNoVat;
      return {
        price: Math.max(0, Math.ceil(candidateB / 10) * 10),
        note: null,
      };
    }
  }

  const solved = nonVatFixedCost / denom;
  return {
    price: Math.max(0, Math.ceil(solved / 10) * 10),
    note: null,
  };
}

export function calculateProfitBreakdown(inputs: ProfitInputs): ProfitBreakdown {
  const revenue = sanitizeNonNegative(inputs.sellingPrice);
  const purchaseCost = sanitizeNonNegative(inputs.purchaseCost);
  const platformFeeRate = Math.min(99, sanitizeNonNegative(inputs.platformFeeRate));
  const rawPaymentFeeRate = Math.min(99, sanitizeNonNegative(inputs.paymentFeeRate));
  const paymentFeeRate = inputs.includePaymentFeeInPlatform ? 0 : rawPaymentFeeRate;
  const effectiveFeeRate = platformFeeRate + paymentFeeRate;

  const platformFeeAmount = Math.round(revenue * (platformFeeRate / 100));
  const paymentFeeAmount = Math.round(revenue * (paymentFeeRate / 100));

  const shippingFee = sanitizeNonNegative(inputs.shippingFee);
  const packagingFee = sanitizeNonNegative(inputs.packagingFee);
  const adCost = sanitizeNonNegative(inputs.adCost);
  const returnCostAmount = Math.round(
    inputs.returnCostMode === 'rate'
      ? (Math.min(100, sanitizeNonNegative(inputs.returnRate)) / 100) *
          sanitizeNonNegative(inputs.returnLossPerUnit)
      : sanitizeNonNegative(inputs.directReturnReserve)
  );
  const otherCost = sanitizeNonNegative(inputs.otherCost);

  const { vatOutput, vatInputCredit, netVat } = computeNetVat(
    revenue,
    purchaseCost,
    inputs.vatMode,
    inputs.purchaseVatDeductible
  );

  const vatOutputAmount = Math.round(vatOutput);
  const vatInputCreditAmount = Math.round(vatInputCredit);
  const vatAmount = Math.round(netVat);

  const totalCost =
    purchaseCost +
    platformFeeAmount +
    paymentFeeAmount +
    shippingFee +
    packagingFee +
    adCost +
    returnCostAmount +
    otherCost +
    vatAmount;

  const netProfit = revenue - totalCost;
  const netMarginRate = revenue > 0 ? (netProfit / revenue) * 100 : 0;

  // 매출 대비 1차 공헌 마진율 (매입가 + 변동수수료 + 배송/포장 제외, 광고·반품·부가세 차감 전)
  const contributionProfit =
    revenue - purchaseCost - platformFeeAmount - paymentFeeAmount - shippingFee - packagingFee;
  const contributionMarginRate = revenue > 0 ? (contributionProfit / revenue) * 100 : 0;

  const roiOnPurchase = purchaseCost > 0 ? (netProfit / purchaseCost) * 100 : 0;

  const initialFixedCost = sanitizeNonNegative(inputs.initialFixedCost);
  const breakEvenUnits =
    netProfit > 0 ? (initialFixedCost > 0 ? Math.ceil(initialFixedCost / netProfit) : 1) : null;

  const breakEvenPrice = solvePriceForTargetProfit(inputs, 0);
  const recommendedPriceForTargetProfit = solvePriceForTargetProfit(
    inputs,
    sanitizeNonNegative(inputs.targetNetProfit)
  );
  const targetMarginSolved = solvePriceForTargetMargin(
    inputs,
    sanitizeNonNegative(inputs.targetMarginRate)
  );

  const assumptions: string[] = [
    inputs.includePaymentFeeInPlatform
      ? `결제 수수료 중복 차감 방지 적용: 판매 수수료(${platformFeeRate}%)에 결제 수수료가 포함된 것으로 계산해 결제 수수료를 0원으로 처리했습니다.`
      : `수수료 분리 적용: 플랫폼 판매 수수료(${platformFeeRate}%) + 결제 수수료(${paymentFeeRate}%)를 각각 중복 없이 합산(${effectiveFeeRate.toFixed(2)}%) 적용했습니다.`,
    inputs.returnCostMode === 'rate'
      ? `반품 충당금: 예상 반품률 ${inputs.returnRate}% × 1건당 평균 손실비 ${inputs.returnLossPerUnit.toLocaleString('ko-KR')}원 = 개당 ${returnCostAmount.toLocaleString('ko-KR')}원 반영`
      : `반품 충당금: 개당 직접 입력값 ${returnCostAmount.toLocaleString('ko-KR')}원 반영 (반품률 계산과 중복 미적용)`,
    inputs.vatMode === 'general'
      ? `일반과세자 부가세: 매출세액(판매가 ÷ 11)${
          inputs.purchaseVatDeductible
            ? '에서 매입세액(매입가 ÷ 11)을 공제한 순 납부세액 반영 (세금계산서 수취 가정)'
            : ' 전액 반영 (매입세액 공제 불가/해외사입 등 가정)'
        }`
      : inputs.vatMode === 'simplified'
      ? '간이과세자 부가세: 소매업 기준 부가가치율(15%) × 10% = 매출액의 1.5% 반영'
      : '부가세 미반영(면세 또는 부가세 별도 단순 마진 기준)',
    initialFixedCost > 0
      ? `손익분기점 수량(BEP): 초기 고정비 ${initialFixedCost.toLocaleString('ko-KR')}원 ÷ 개당 순이익 기준`
      : '초기 고정비가 0원일 때 개당 순이익 > 0이면 첫 1개 판매부터 흑자 전환됩니다.',
  ];

  // Double-check consistency with evaluation helper
  const check = Math.round(evaluateProfitAtPrice(revenue, inputs));
  if (Math.abs(check - netProfit) > 10) {
    assumptions.push('반올림 단수 차이(10원 이내)가 발생할 수 있습니다.');
  }

  const formulas = [
    {
      label: '총비용',
      expression:
        '매입가 + 플랫폼수수료 + 결제수수료(미포함 시) + 배송비 + 포장비 + 광고비 + 반품예상비용 + 기타비용 + 순납부부가세',
    },
    {
      label: '상품당 순이익',
      expression: '판매가(매출) - 총비용',
    },
    {
      label: '순이익률 (%)',
      expression: '(상품당 순이익 ÷ 판매가) × 100',
    },
    {
      label: '매출 대비 1차 마진율 (%)',
      expression: '((판매가 - 매입가 - 수수료 - 배송비 - 포장비) ÷ 판매가) × 100',
    },
    {
      label: '손익분기 판매량 (BEP)',
      expression: '올림(초기 고정비 ÷ 상품당 순이익) (순이익 > 0일 때)',
    },
  ];

  return {
    revenue,
    purchaseCost,
    platformFeeAmount,
    paymentFeeAmount,
    effectiveFeeRate,
    shippingFee,
    packagingFee,
    adCost,
    returnCostAmount,
    otherCost,
    vatOutputAmount,
    vatInputCreditAmount,
    vatAmount,
    totalCost,
    netProfit,
    netMarginRate,
    contributionMarginRate,
    roiOnPurchase,
    breakEvenUnits,
    breakEvenPrice,
    profit10: netProfit * 10,
    profit50: netProfit * 50,
    profit100: netProfit * 100,
    recommendedPriceForTargetProfit,
    minPriceForTargetMargin: targetMarginSolved.price,
    targetPriceNote: targetMarginSolved.note,
    assumptions,
    formulas,
  };
}

export function formatKRW(value: number): string {
  if (!Number.isFinite(value)) return '0원';
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}
