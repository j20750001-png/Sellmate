import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  Calculator,
  Check,
  ClipboardCheck,
  Copy,
  FileDown,
  Info,
  Loader2,
  Megaphone,
  PlayCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Swords,
  TrendingUp,
  LayoutTemplate,
} from 'lucide-react';
import { DataTrustTag } from '../components/DataTrustTag';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import {
  ApiRequestError,
  apiService,
  type ServerHealthStatus,
} from '../services/apiService';
import type {
  CompetitorDraftSeed,
  DetailPageDraftSeed,
  FeasibilityDiagnosisInput,
  FeasibilityDiagnosisResult,
  MenuId,
  PlatformId,
  ProductRecord,
  ProfitInputs,
  RiskLevel,
  SubscriptionPlan,
  UsageState,
} from '../types';
import {
  buildProductRecordFromFeasibility,
  calculateFeasibilityFinancials,
  detectInputDataLimitations,
  FEASIBILITY_DISCLAIMER,
  FEASIBILITY_SOURCING_OPTIONS,
  formatFeasibilityReportText,
  normalizeFeasibilityScores,
} from '../utils/feasibilityEngine';
import { formatKRW, PLATFORM_FEE_PRESETS } from '../utils/profitEngine';
import type { StrategyDraftSeed } from './StrategyPage';

interface FeasibilityPageProps {
  products: ProductRecord[];
  usage: UsageState;
  activePlan: SubscriptionPlan;
  onConsumeAiQuota: (serverUsage?: UsageState) => boolean;
  onSaveProduct: (product: ProductRecord) => void;
  onSendToCalculator: (inputs: Partial<ProfitInputs>) => void;
  onSendToCompetitor: (seed: CompetitorDraftSeed) => void;
  onSendToStrategy: (seed: StrategyDraftSeed) => void;
  onSendToDetailPage?: (seed: DetailPageDraftSeed) => void;
  onRecordHistory: (title: string, summary: string, payload: unknown) => void;
  onNavigate: (menu: MenuId) => void;
}

function getRiskTone(level: RiskLevel): string {
  if (level === '낮음') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (level === '높음') return 'border-red-200 bg-red-50 text-red-800';
  return 'border-amber-200 bg-amber-50 text-amber-800';
}

function buildDemoFeasibilityResult(
  input: FeasibilityDiagnosisInput
): FeasibilityDiagnosisResult {
  const now = new Date();
  const verifiedAt = new Date(now.getTime() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');

  const financials = calculateFeasibilityFinancials(input);
  const limitations = detectInputDataLimitations(input, financials);

  const marginRatio = financials.referenceNetMarginRate;
  const profScore =
    marginRatio >= 30 ? 22 : marginRatio >= 20 ? 18 : marginRatio >= 10 ? 13 : marginRatio > 0 ? 8 : 2;
  const capScore =
    financials.initialCapital >= financials.purchaseCost * 30
      ? 13
      : financials.initialCapital >= financials.purchaseCost * 10
      ? 10
      : 5;

  const scores = normalizeFeasibilityScores({
    profitability: {
      score: profScore,
      reason: `입력된 매입가(${formatKRW(financials.purchaseCost)})와 판매가(${formatKRW(
        financials.sellingPrice
      )}), ${financials.platformLabel} 수수료 기준 참고 시뮬레이션 순이익률 ${marginRatio.toFixed(
        1
      )}%를 반영한 점수입니다.`,
    },
    marketability: {
      score: 14,
      reason: `${input.category} 카테고리 수요 특성과 목표 고객층(${
        input.targetCustomer || '일반 소비자'
      }) 적합도에 대한 데모 참고 점수입니다.`,
    },
    competitiveness: {
      score: 12,
      reason: `${financials.platformLabel} 내 동일 가격대 진입 난이도 및 가격 경쟁 여지를 반영한 데모 참고 점수입니다.`,
    },
    capitalBurden: {
      score: capScore,
      reason: `초기 투자금 ${formatKRW(financials.initialCapital)}으로 약 ${
        financials.suggestedInitialUnits
      }개 초도 확보 및 마케팅 예비비 배분이 가능한지 기준으로 평가했습니다.`,
    },
    differentiation: {
      score: input.productFeatures && input.productFeatures.trim().length > 10 ? 7 : 5,
      reason:
        input.productFeatures && input.productFeatures.trim().length > 10
          ? '입력하신 상품 특징을 상세페이지와 세트 구성으로 차별화할 여지가 있습니다.'
          : '구체적인 차별화 특징이 입력되지 않아 보수적 기준 점수를 적용했습니다.',
    },
    riskManagement: {
      score: input.sourcingMethod.includes('위탁') ? 8 : 6,
      reason: `${input.sourcingMethod} 방식의 재고·반품 부담과 미입력 변동비(광고비·택배비) 리스크를 반영한 점수입니다.`,
    },
  });

  return {
    id: `demo-feas-${Date.now()}`,
    input,
    financials,
    scores,
    analysis: {
      marketabilitySummary: `${input.category} 카테고리는 실사용 문제 해결 여부에 따라 수요 편차가 큰 영역입니다. 입력하신 목표 고객층(${
        input.targetCustomer || '미입력'
      })의 실제 구매 동기를 상세페이지 첫 화면에 제시하는 것이 중요합니다. (데모 참고 요약)`,
      competitionLevel: '보통',
      competitionSummary: `${financials.platformLabel}에서는 저가 단품 판매자가 많아 단순 최저가 진입 시 마진이 빠르게 축소될 수 있습니다. 리뷰·구성품·사용 가이드 차별화가 필요합니다.`,
      inventoryRiskLevel: input.sourcingMethod.includes('위탁') ? '낮음' : '보통',
      inventoryRiskSummary: `초기 예산 ${formatKRW(
        financials.initialCapital
      )} 중 ${financials.suggestedStockRatioPct}% 범위인 약 ${
        financials.suggestedInitialUnits
      }개만 초도 테스트로 진행하고, 나머지 ${formatKRW(
        financials.suggestedReserveBudget
      )}은 광고·반품 예비비로 남기는 구조를 권장합니다.`,
      differentiationSummary:
        '기존 유사 상품과의 가격 직접 비교를 피하려면 보조 구성품 동봉, 규격 호환 안내표, 묶음(1+1) 옵션 설계가 유효합니다.',
      differentiationPoints: [
        '구매 전 규격·설치 가능 여부를 한눈에 확인하는 시각적 비교표 제공',
        '단품 외 2개입·보조 액세서리 세트 옵션 구성으로 객단가 개선',
        '초기 불량·오배송 방지 검수 체크리스트 및 한글 사용 가이드 동봉',
      ],
      majorRiskFactors: [
        '미입력 비용(실제 광고비·택배비·반품 손실비)이 예상보다 높을 경우 순이익이 빠르게 감소할 수 있음',
        '유사 키워드 저가 경쟁 상품 유입으로 인한 광고 단가(CPC) 상승 위험',
        '초도 물량 회전 지연 시 자금 회수 기간(손익분기점 도달)이 길어질 가능성',
      ],
      recommendedStrategies: [
        '수익 계산기에서 예상 광고비(CPA)와 실제 택배 계약 단가를 입력해 최소 마지노선 판매가 확정',
        '초도 물량은 소량 테스트로 시작해 클릭률(CTR)·전환율 반응 확인 후 재발주 결정',
        '경쟁 상품 분석에서 유사 가격대 경쟁자의 리뷰 불만 포인트를 추출해 상세페이지 상단에 반영',
      ],
      finalVerdictLabel:
        scores.totalScore >= 75
          ? '데모 참고: 검토 유망 (비용 재검증 후 소량 테스트 권장)'
          : scores.totalScore >= 55
          ? '데모 참고: 조건부 검토 필요 (원가·차별화 보완 권장)'
          : '데모 참고: 신중 검토 필요 (가격·원가 구조 재설계 권장)',
      finalOpinion:
        '현재 화면은 API 미연결 환경 또는 미리보기용 데모 데이터로 생성된 참고 결과입니다. 실제 판매 의사결정 전에는 AI 종합 진단 실행 및 수익 계산기를 통한 변동비 전수 입력 검증을 권장합니다.',
    },
    dataLimitations: [
      '현재 결과는 AI API 호출 없이 로컬 계산 엔진과 데모 템플릿으로 생성된 샘플 예시입니다.',
      ...limitations,
    ],
    disclaimer: FEASIBILITY_DISCLAIMER,
    dataSource: '샘플 데이터',
    verifiedAt,
  };
}

export const FeasibilityPage: React.FC<FeasibilityPageProps> = ({
  products,
  usage,
  activePlan,
  onConsumeAiQuota,
  onSaveProduct,
  onSendToCalculator,
  onSendToCompetitor,
  onSendToStrategy,
  onSendToDetailPage,
  onRecordHistory,
  onNavigate,
}) => {
  const [form, setForm] = useState<FeasibilityDiagnosisInput>({
    productName: products[0]?.name || '',
    category: products[0]?.category && PRODUCT_CATEGORIES.includes(products[0].category)
      ? products[0].category
      : PRODUCT_CATEGORIES[0],
    purchaseCost: products[0]?.purchaseCost || 7800,
    sellingPrice: products[0]?.sellingPrice || 22900,
    initialCapital: 1500000,
    platform: products[0]?.platform || 'smartstore',
    sourcingMethod: FEASIBILITY_SOURCING_OPTIONS[0],
    targetCustomer: '1~2인 가구 및 공간 정리 수요가 높은 2040 직장인',
    productFeatures: '',
  });
  const [useCustomCategory, setUseCustomCategory] = useState(false);
  const [customCategory, setCustomCategory] = useState('');

  const [health, setHealth] = useState<ServerHealthStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FeasibilityDiagnosisResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedToVault, setSavedToVault] = useState(false);

  const inFlightRef = useRef(false);

  useEffect(() => {
    apiService
      .checkHealth()
      .then((h) => setHealth(h))
      .catch(() => setHealth(null));
  }, []);

  const effectiveCategory = useCustomCategory
    ? customCategory.trim() || PRODUCT_CATEGORIES[0]
    : form.category;

  const livePreviewFinancials = useMemo(
    () =>
      calculateFeasibilityFinancials({
        ...form,
        category: effectiveCategory,
      }),
    [form, effectiveCategory]
  );

  const monthlyLimit = usage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit;
  const remainingQuota = Math.max(0, monthlyLimit - usage.aiAnalysisCount);

  const handlePrefillFromVault = (productId: string) => {
    const found = products.find((p) => p.id === productId);
    if (!found) return;
    const isPresetCat = PRODUCT_CATEGORIES.includes(found.category);
    setUseCustomCategory(!isPresetCat);
    if (!isPresetCat) setCustomCategory(found.category);
    setForm((prev) => ({
      ...prev,
      productName: found.name,
      category: isPresetCat ? found.category : PRODUCT_CATEGORIES[0],
      purchaseCost: found.purchaseCost,
      sellingPrice: found.sellingPrice,
      initialCapital: Math.max(300000, found.initialInvestment || 1500000),
      platform: found.platform,
      productFeatures: found.notes && !found.notes.startsWith('샘플 상품') ? found.notes : '',
    }));
  };

  const runDiagnosis = async () => {
    if (inFlightRef.current || loading) return;
    setError(null);
    setSavedToVault(false);

    if (!form.productName.trim()) {
      setError('진단할 상품명을 입력해 주세요.');
      return;
    }
    if (form.purchaseCost <= 0 || form.sellingPrice <= 0) {
      setError('예상 매입가격과 예상 판매가격은 1원 이상 입력해 주세요.');
      return;
    }
    if (form.initialCapital <= 0) {
      setError('초기 투자 가능 금액을 1원 이상 입력해 주세요.');
      return;
    }
    if (remainingQuota <= 0) {
      setError(
        `이번 달 ${activePlan.name} 요금제 AI 분석 한도(${monthlyLimit}회)를 모두 사용했습니다. 요금제 페이지에서 한도를 확인해 주세요.`
      );
      return;
    }

    inFlightRef.current = true;
    setLoading(true);
    try {
      const payload: FeasibilityDiagnosisInput = {
        ...form,
        productName: form.productName.trim(),
        category: effectiveCategory,
        targetCustomer: form.targetCustomer.trim(),
        productFeatures: (form.productFeatures || '').trim(),
      };
      const res = await apiService.diagnoseFeasibility(payload);
      onConsumeAiQuota(res.usage);
      setResult(res.diagnosis);
      onRecordHistory(
        `AI 사업성 종합 진단: ${res.diagnosis.input.productName} (${res.diagnosis.scores.totalScore}/100점)`,
        `${res.diagnosis.financials.platformLabel} · 참고 순이익 ${formatKRW(
          res.diagnosis.financials.referenceNetProfit
        )} (${res.diagnosis.financials.referenceNetMarginRate.toFixed(1)}%) · ${
          res.diagnosis.analysis.finalVerdictLabel
        }`,
        res.diagnosis
      );
    } catch (err) {
      if (err instanceof ApiRequestError && err.usage) {
        onConsumeAiQuota(err.usage);
      }
      setError(err instanceof Error ? err.message : 'AI 사업성 종합 진단 중 오류가 발생했습니다.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runDiagnosis();
  };

  const handleRunDemo = () => {
    setError(null);
    setSavedToVault(false);
    const demoInput: FeasibilityDiagnosisInput = {
      ...form,
      productName: form.productName.trim() || '모듈형 실리콘 수납 정리 트레이 세트',
      category: effectiveCategory,
      targetCustomer: form.targetCustomer.trim() || '1~2인 가구 및 공간 정리 수요가 높은 2040 직장인',
      productFeatures: (form.productFeatures || '').trim(),
    };
    setResult(buildDemoFeasibilityResult(demoInput));
  };

  const handleCopyReport = async () => {
    if (!result) return;
    const text = formatFeasibilityReportText(result);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleSaveToVault = () => {
    if (!result || savedToVault) return;
    const record = buildProductRecordFromFeasibility(result);
    onSaveProduct(record);
    setSavedToVault(true);
  };

  const handleSendToCalculator = () => {
    if (!result) return;
    const { input, financials } = result;
    onSendToCalculator({
      productName: input.productName,
      platform: financials.platform,
      purchaseCost: financials.purchaseCost,
      sellingPrice: financials.sellingPrice,
      platformFeeRate: financials.platformFeeRate,
      paymentFeeRate: financials.paymentFeeRate,
      includePaymentFeeInPlatform: financials.includePaymentFeeInPlatform,
      shippingFee: financials.referenceShippingFee,
      packagingFee: financials.referencePackagingFee,
      adCost: 0,
      returnCostMode: 'fixed',
      directReturnReserve: financials.referenceReturnReserve,
      initialFixedCost: financials.initialCapital,
    });
  };

  const handleSendToCompetitor = () => {
    if (!result) return;
    onSendToCompetitor({
      productName: result.input.productName,
      category: result.input.category,
      platform: result.financials.platform,
      expectedPrice: result.financials.sellingPrice,
      productFeatures:
        result.input.productFeatures ||
        `${result.input.sourcingMethod} · 목표 고객층: ${result.input.targetCustomer || '일반'}`,
    });
  };

  const handleSendToStrategy = () => {
    if (!result) return;
    onSendToStrategy({
      productName: result.input.productName,
      category: result.input.category,
      platform: result.financials.platform,
      purchaseCost: result.financials.purchaseCost,
      sellingPrice: result.financials.sellingPrice,
      notes:
        result.input.productFeatures ||
        `목표 고객층: ${result.input.targetCustomer || '미입력'} / 차별화 포인트: ${result.analysis.differentiationPoints[0] || ''}`,
    });
  };

  const scoreItems = result
    ? [
        result.scores.profitability,
        result.scores.marketability,
        result.scores.competitiveness,
        result.scores.capitalBurden,
        result.scores.differentiation,
        result.scores.riskManagement,
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Input Section (hidden during PDF print) */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">AI 상품 사업성 종합 진단</h2>
              <span className="text-xs text-slate-300" aria-hidden="true">
                ·
              </span>
              <span
                className={`text-xs font-semibold ${
                  health?.geminiConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {health === null
                  ? 'API 상태 확인 중'
                  : health.geminiConfigured
                  ? `서버 AI 분석 연결됨 (${health.model})`
                  : 'AI API 미설정 (데모 모드 지원)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              8가지 핵심 사업 조건을 입력하면 정량 손익·초기 투자금·손익분기점과 6대 항목(100점) AI 종합 진단을 제공합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 shrink-0">
            <span>
              남은 AI 분석:{' '}
              <strong
                className={`font-mono-num ${
                  remainingQuota === 0 ? 'text-red-600' : 'text-blue-700'
                }`}
              >
                {remainingQuota}/{monthlyLimit}회
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('pricing')}
              className="text-blue-700 font-semibold hover:underline whitespace-nowrap"
            >
              요금제 보기
            </button>
          </div>
        </div>

        {/* Vault Prefill Helper */}
        {products.length > 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <span className="text-xs font-medium text-slate-700">
              보관함에 저장된 상품 정보를 불러와 빠르게 진단 입력할 수 있습니다.
            </span>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handlePrefillFromVault(e.target.value);
              }}
              aria-label="보관함 상품 불러오기"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 max-w-full sm:max-w-xs"
            >
              <option value="">보관함 상품 선택해서 채우기...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatKRW(p.sellingPrice)})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              1. 상품명 *
            </label>
            <input
              type="text"
              value={form.productName}
              onChange={(e) => setForm((p) => ({ ...p, productName: e.target.value }))}
              placeholder="예: 실리콘 접이식 주방 배수구 거름망 세트"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">
                2. 상품 카테고리 *
              </label>
              <button
                type="button"
                onClick={() => setUseCustomCategory((v) => !v)}
                className="text-[11px] font-medium text-blue-700 hover:underline"
              >
                {useCustomCategory ? '목록 선택' : '직접 입력'}
              </button>
            </div>
            {useCustomCategory ? (
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="카테고리 직접 입력"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            ) : (
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              6. 판매 플랫폼 *
            </label>
            <select
              value={form.platform}
              onChange={(e) =>
                setForm((p) => ({ ...p, platform: e.target.value as PlatformId }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {Object.values(PLATFORM_FEE_PRESETS).map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              3. 예상 매입가격 (원) *
            </label>
            <input
              type="number"
              min={100}
              step={100}
              value={form.purchaseCost}
              onChange={(e) =>
                setForm((p) => ({ ...p, purchaseCost: Number(e.target.value) }))
              }
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              4. 예상 판매가격 (원) *
            </label>
            <input
              type="number"
              min={100}
              step={100}
              value={form.sellingPrice}
              onChange={(e) =>
                setForm((p) => ({ ...p, sellingPrice: Number(e.target.value) }))
              }
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              5. 초기 투자 가능 금액 (원) *
            </label>
            <input
              type="number"
              min={10000}
              step={50000}
              value={form.initialCapital}
              onChange={(e) =>
                setForm((p) => ({ ...p, initialCapital: Number(e.target.value) }))
              }
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              7. 공급 방식 *
            </label>
            <select
              value={form.sourcingMethod}
              onChange={(e) => setForm((p) => ({ ...p, sourcingMethod: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {FEASIBILITY_SOURCING_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              8. 목표 고객층 *
            </label>
            <input
              type="text"
              value={form.targetCustomer}
              onChange={(e) => setForm((p) => ({ ...p, targetCustomer: e.target.value }))}
              placeholder="예: 좁은 주방을 깔끔하게 정리하고 싶은 1~2인 가구 및 신혼부부"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              상품 특징·차별화 메모 (선택)
            </label>
            <input
              type="text"
              value={form.productFeatures || ''}
              onChange={(e) => setForm((p) => ({ ...p, productFeatures: e.target.value }))}
              placeholder="예: 100% 국내 생산 실리콘, 2개입 세트 구성, 설치 도구 불필요"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          {/* Instant Quantitative Pre-Check Bar */}
          <div className="sm:col-span-2 lg:col-span-4 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
              <span>
                플랫폼 수수료 참고율:{' '}
                <strong className="font-mono-num text-slate-900">
                  {livePreviewFinancials.effectiveFeeRate}% ({formatKRW(livePreviewFinancials.totalFeeAmount)})
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span>
                수수료 차감 후 1차 이익(변동비 미차감):{' '}
                <strong
                  className={`font-mono-num ${
                    livePreviewFinancials.grossProfitAfterFees >= 0
                      ? 'text-blue-700'
                      : 'text-red-600'
                  }`}
                >
                  {formatKRW(livePreviewFinancials.grossProfitAfterFees)} (
                  {livePreviewFinancials.grossMarginAfterFeesRate.toFixed(1)}%)
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span>
                참고 초도 가능 수량:{' '}
                <strong className="font-mono-num text-slate-900">
                  약 {livePreviewFinancials.suggestedInitialUnits.toLocaleString('ko-KR')}개
                </strong>
              </span>
            </div>
            <DataTrustTag source="실제 사용자 입력" />
          </div>

          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              실행 시 월간 AI 분석 사용량이 1회 차감됩니다. (성공 확률·수익 보장 표현 미사용)
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {health && !health.geminiConfigured ? (
                <button
                  type="button"
                  onClick={handleRunDemo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <PlayCircle className="h-4 w-4 text-blue-600" />
                  <span>데모 모드로 체험</span>
                </button>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>AI 사업성 종합 진단 중...</span>
                  </>
                ) : (
                  <>
                    <ClipboardCheck className="h-4 w-4" />
                    <span>AI 상품 사업성 종합 진단 실행</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-3 text-sm text-red-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">사업성 종합 진단을 완료하지 못했습니다</p>
                <p className="text-xs text-red-800 leading-relaxed">{error}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <button
                type="button"
                onClick={runDiagnosis}
                className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>다시 시도</span>
              </button>
              {remainingQuota === 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('pricing')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <span>요금제 · 남은 횟수 확인</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={handleRunDemo}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <PlayCircle className="h-3.5 w-3.5 text-blue-600" />
                <span>데모 예시 보기</span>
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="no-print space-y-4">
          <div className="text-xs font-medium text-blue-700 flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>
              입력된 원가·투자금 계산과 6대 항목(100점) 사업성 종합 진단을 생성하고 있습니다...
            </span>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 animate-pulse">
            <div className="h-6 w-1/3 bg-slate-200 rounded" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="h-20 bg-slate-100 rounded-lg" />
              <div className="h-20 bg-slate-100 rounded-lg" />
              <div className="h-20 bg-slate-100 rounded-lg" />
              <div className="h-20 bg-slate-100 rounded-lg" />
            </div>
            <div className="h-40 bg-slate-100 rounded-lg" />
          </div>
        </div>
      ) : null}

      {/* Empty State */}
      {!loading && !result ? (
        <section className="no-print rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          <Sparkles className="h-7 w-7 text-blue-600 mx-auto" />
          <div className="space-y-1 max-w-lg mx-auto">
            <h3 className="text-base font-bold text-slate-900">
              상품 조건을 입력하고 사업성을 종합 진단해 보세요
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              매입가·판매가·초기 투자금·플랫폼·공급 방식을 입력하면 100점 만점 참고 점수와 손익분기점, 위험 요소, 추천 판매 전략을 한 번에 확인할 수 있습니다.
            </p>
          </div>
        </section>
      ) : null}

      {/* Diagnosis Result Report */}
      {!loading && result ? (
        <div id="feasibility-print-report" className="space-y-6">
          {/* Action Toolbar (Hidden in PDF Print) */}
          <section className="no-print rounded-xl border border-slate-200 bg-white p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <DataTrustTag source={result.dataSource} verifiedAt={result.verifiedAt} />
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-medium text-slate-800">{result.input.productName}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? '복사 완료' : '결과 복사'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>PDF 저장 / 인쇄</span>
              </button>

              <button
                type="button"
                onClick={handleSaveToVault}
                disabled={savedToVault}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                  savedToVault
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {savedToVault ? (
                  <BookmarkCheck className="h-3.5 w-3.5" />
                ) : (
                  <BookmarkPlus className="h-3.5 w-3.5" />
                )}
                <span>{savedToVault ? '보관함 저장됨' : '보관함에 저장'}</span>
              </button>

              <button
                type="button"
                onClick={handleSendToCalculator}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>수익 계산기로 전달</span>
              </button>

              <button
                type="button"
                onClick={handleSendToCompetitor}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Swords className="h-3.5 w-3.5" />
                <span>경쟁 상품 분석으로 이동</span>
              </button>

              <button
                type="button"
                onClick={handleSendToStrategy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Megaphone className="h-3.5 w-3.5" />
                <span>AI 판매 전략 생성으로 이동</span>
              </button>

              {onSendToDetailPage ? (
                <button
                  type="button"
                  onClick={() =>
                    onSendToDetailPage({
                      productName: result.input.productName,
                      category: result.input.category,
                      sellingPrice: result.input.sellingPrice,
                      features: result.input.productFeatures || '',
                      targetAudience: result.input.targetCustomer || '일반 소비자',
                      platform: result.input.platform.includes('쿠팡')
                        ? 'coupang'
                        : result.input.platform.includes('스마트스토어')
                        ? 'smartstore'
                        : 'other',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap"
                >
                  <LayoutTemplate className="h-3.5 w-3.5" />
                  <span>AI 상세페이지 제작으로 이동</span>
                </button>
              ) : null}
            </div>
          </section>

          {/* Report Header + Total Score + Score Breakdown Chart */}
          <section className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-blue-700">SellMate AI 사업성 종합 진단 리포트</span>
                  <span aria-hidden="true">·</span>
                  <span>{result.input.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{result.financials.platformLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{result.input.sourcingMethod}</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900">{result.input.productName}</h3>
                <p className="text-xs text-slate-600">
                  목표 고객층: {result.input.targetCustomer || '미입력'} · 진단 일시: {result.verifiedAt} KST
                </p>
              </div>

              <div className="rounded-xl bg-slate-950 text-white px-5 py-4 shrink-0 text-left md:text-right space-y-1">
                <div className="text-[11px] text-slate-300">종합 사업성 참고 점수</div>
                <div className="font-mono-num text-3xl font-bold tracking-tight">
                  {result.scores.totalScore}
                  <span className="text-sm font-normal text-slate-400"> / 100점</span>
                </div>
                <div className="text-xs font-medium text-blue-300">
                  {result.analysis.finalVerdictLabel}
                </div>
              </div>
            </div>

            {/* 6-Criteria Horizontal Score Bar Chart + Reasons */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900">
                  항목별 점수 그래프 및 평가 근거 (합계 100점 만점)
                </h4>
                <DataTrustTag source={result.dataSource} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {scoreItems.map((item) => {
                  const pct = Math.min(100, Math.round((item.score / item.maxScore) * 100));
                  const barColor =
                    pct >= 75
                      ? 'bg-blue-600'
                      : pct >= 55
                      ? 'bg-emerald-600'
                      : pct >= 40
                      ? 'bg-amber-500'
                      : 'bg-red-500';
                  return (
                    <div
                      key={item.key}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.label}</span>
                        <span className="font-mono-num text-sm font-bold text-slate-900">
                          {item.score}
                          <span className="text-xs font-normal text-slate-500">
                            {' '}
                            / {item.maxScore}점 ({pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-sm bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-sm ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.reason}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Financial Profit, Initial Capital & Break-Even Section */}
          <section className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  예상 손익 · 초기 투자금 · 손익분기점 분석
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  실제 입력값과 공식 플랫폼 수수료율 기준 계산 결과와 미입력 변동비 가정 시뮬레이션을 구분 표시합니다.
                </p>
              </div>
              <DataTrustTag source="실제 사용자 입력" />
            </div>

            {/* 4 Key Financial Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1">
                <div className="text-xs text-slate-500">수수료 차감 후 1차 이익</div>
                <div
                  className={`font-mono-num text-xl font-bold ${
                    result.financials.grossProfitAfterFees >= 0 ? 'text-slate-900' : 'text-red-600'
                  }`}
                >
                  {formatKRW(result.financials.grossProfitAfterFees)}
                </div>
                <div className="text-[11px] text-slate-500">
                  마진율 {result.financials.grossMarginAfterFeesRate.toFixed(1)}% · 변동비/부가세 차감 전
                </div>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-1">
                <div className="text-xs text-blue-800 font-medium">
                  참고 예상 순이익 (변동비 가정)
                </div>
                <div
                  className={`font-mono-num text-xl font-bold ${
                    result.financials.referenceNetProfit >= 0 ? 'text-blue-700' : 'text-red-600'
                  }`}
                >
                  {formatKRW(result.financials.referenceNetProfit)}
                </div>
                <div className="font-mono-num text-[11px] text-blue-900">
                  예상 순이익률 {result.financials.referenceNetMarginRate.toFixed(1)}% (광고비 미포함)
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1">
                <div className="text-xs text-slate-500">초기 투자금 배분 권장</div>
                <div className="font-mono-num text-xl font-bold text-slate-900">
                  {formatKRW(result.financials.suggestedStockBudget)}
                </div>
                <div className="text-[11px] text-slate-500">
                  재고 약 {result.financials.suggestedInitialUnits.toLocaleString('ko-KR')}개 (
                  {result.financials.suggestedStockRatioPct}%) · 예비비{' '}
                  {formatKRW(result.financials.suggestedReserveBudget)}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1">
                <div className="text-xs text-slate-500">손익분기점 (BEP)</div>
                <div className="font-mono-num text-xl font-bold text-slate-900">
                  {result.financials.breakEvenUnitsOnCapital !== null
                    ? `${result.financials.breakEvenUnitsOnCapital.toLocaleString('ko-KR')}개`
                    : '산출 불가'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {result.financials.breakEvenUnitsOnStock !== null
                    ? `초도 재고 원가 회수 ${result.financials.breakEvenUnitsOnStock.toLocaleString('ko-KR')}개 · 손익분기 판매가 ${
                        result.financials.breakEvenPrice !== null
                          ? formatKRW(result.financials.breakEvenPrice)
                          : '-'
                      }`
                    : '개당 예상 순이익이 0원 이하입니다'}
                </div>
              </div>
            </div>

            {/* Detailed Cost Transparency Table & Unentered Cost Warning */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 text-left font-medium">구분 항목</th>
                      <th className="py-2 text-right font-medium">금액 / 비율</th>
                      <th className="py-2 text-right font-medium">데이터 출처</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2 text-slate-700">예상 판매가격</td>
                      <td className="py-2 text-right font-mono-num font-semibold text-slate-900">
                        {formatKRW(result.financials.sellingPrice)}
                      </td>
                      <td className="py-2 text-right text-emerald-700">실제 사용자 입력</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-700">예상 매입가격</td>
                      <td className="py-2 text-right font-mono-num text-slate-900">
                        -{formatKRW(result.financials.purchaseCost)}
                      </td>
                      <td className="py-2 text-right text-emerald-700">실제 사용자 입력</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-700">
                        플랫폼·결제 수수료 ({result.financials.effectiveFeeRate}%)
                      </td>
                      <td className="py-2 text-right font-mono-num text-slate-900">
                        -{formatKRW(result.financials.totalFeeAmount)}
                      </td>
                      <td className="py-2 text-right text-blue-700">공식 자료 참고율</td>
                    </tr>
                    <tr className="bg-slate-50/80 font-semibold">
                      <td className="py-2 text-slate-900">1차 기준 이익 (변동비 차감 전)</td>
                      <td className="py-2 text-right font-mono-num text-slate-900">
                        {formatKRW(result.financials.grossProfitAfterFees)} (
                        {result.financials.grossMarginAfterFeesRate.toFixed(1)}%)
                      </td>
                      <td className="py-2 text-right text-slate-600">입력값+공식수수료</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-600">배송비·포장·반품·부가세 (표준 가정)</td>
                      <td className="py-2 text-right font-mono-num text-amber-800">
                        -
                        {formatKRW(
                          result.financials.referenceShippingFee +
                            result.financials.referencePackagingFee +
                            result.financials.referenceReturnReserve +
                            result.financials.referenceVatAmount
                        )}
                      </td>
                      <td className="py-2 text-right text-amber-700">미입력 비용 가정치</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-600">광고·마케팅비</td>
                      <td className="py-2 text-right font-mono-num text-slate-500">
                        미입력 (확정 안 함)
                      </td>
                      <td className="py-2 text-right text-slate-500">별도 입력 필요</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5 rounded-lg border border-amber-200 bg-amber-50/70 p-4 space-y-2.5 text-xs">
                <div className="font-bold text-amber-950 flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>미입력 비용 확정 금지 안내</span>
                </div>
                <p className="text-amber-900 leading-relaxed">
                  아래 비용은 사용자가 직접 입력하지 않았으므로 임의로 확정하지 않았습니다. 참고 시뮬레이션 기준: {result.financials.referenceAssumptionsNote}
                </p>
                <ul className="space-y-1 text-amber-950 list-disc pl-4">
                  {result.financials.unenteredCosts.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* 10-Item Qualitative Diagnosis Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <article className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                  <span>1. 상품 시장성 & 목표 고객 적합도</span>
                </h4>
                <DataTrustTag source={result.dataSource} />
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {result.analysis.marketabilitySummary}
              </p>
            </article>

            <article className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Swords className="h-4 w-4 text-slate-700" />
                  <span>2. 경쟁 강도 분석</span>
                </h4>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getRiskTone(
                    result.analysis.competitionLevel
                  )}`}
                >
                  경쟁 강도: {result.analysis.competitionLevel}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {result.analysis.competitionSummary}
              </p>
            </article>

            <article className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  <span>7. 재고 위험 분석</span>
                </h4>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getRiskTone(
                    result.analysis.inventoryRiskLevel
                  )}`}
                >
                  재고 위험: {result.analysis.inventoryRiskLevel}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {result.analysis.inventoryRiskSummary}
              </p>
            </article>

            <article className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  <span>8. 차별화 가능성</span>
                </h4>
                <DataTrustTag source={result.dataSource} />
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {result.analysis.differentiationSummary}
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {result.analysis.differentiationPoints.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </article>

            <article className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <span>주요 위험 요소</span>
              </h4>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {result.analysis.majorRiskFactors.map((risk, idx) => (
                  <li key={idx}>{risk}</li>
                ))}
              </ul>
            </article>

            <article className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-blue-600" />
                <span>9. 추천 판매 전략</span>
              </h4>
              <ol className="space-y-2 text-xs text-slate-700 list-decimal pl-4 leading-relaxed">
                {result.analysis.recommendedStrategies.map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>
            </article>
          </section>

          {/* Final Opinion & Data Limitations */}
          <section className="print-avoid-break rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-base font-bold text-slate-900">
                  10. 최종 사업성 평가 (최종 진단 의견)
                </h4>
                <span className="text-xs font-semibold text-blue-700">
                  {result.analysis.finalVerdictLabel}
                </span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">
                {result.analysis.finalOpinion}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-600">
              <div className="font-bold text-slate-800">분석 한계 및 데이터 신뢰성 안내</div>
              <ul className="space-y-1 list-disc pl-4 leading-relaxed">
                {result.dataLimitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
              <p className="pt-1 text-[11px] text-slate-500 leading-relaxed border-t border-slate-200">
                {result.disclaimer}
              </p>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
};
