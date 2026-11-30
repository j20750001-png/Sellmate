import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Calculator,
  BookmarkPlus,
  Megaphone,
  AlertTriangle,
  Loader2,
  FileSearch,
  RefreshCw,
  X,
  Info,
  PlayCircle,
  Globe,
  ExternalLink,
  SearchCheck,
  TrendingUp,
  CalendarRange,
} from 'lucide-react';
import { DataTrustTag } from '../components/DataTrustTag';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import {
  ApiRequestError,
  apiService,
  type ServerHealthStatus,
} from '../services/apiService';
import type {
  DiscoveredProduct,
  DiscoveryMarketResearch,
  DiscoveryParams,
  MenuId,
  PlatformId,
  ProductRecord,
  ProfitInputs,
  SubscriptionPlan,
  UsageState,
} from '../types';
import { formatKRW, PLATFORM_FEE_PRESETS } from '../utils/profitEngine';

interface DiscoveryPageProps {
  usage: UsageState;
  activePlan: SubscriptionPlan;
  onConsumeAiQuota: (serverUsage?: UsageState) => boolean;
  onSaveProduct: (product: ProductRecord) => void;
  onSendToCalculator: (inputs: Partial<ProfitInputs>) => void;
  onSendToStrategy: (payload: {
    productName: string;
    category: string;
    platform: PlatformId;
    purchaseCost: number;
    sellingPrice: number;
    notes: string;
  }) => void;
  onRecordHistory: (title: string, summary: string, payload: unknown) => void;
  onNavigate: (menu: MenuId) => void;
}

const PRICE_RANGE_OPTIONS = [
  '1만원 이하',
  '1만~2만원대',
  '2만~3만원대',
  '3만~5만원대',
  '5만~10만원대',
  '10만원 이상',
  '제한 없음 (AI 제안)',
];

const PLATFORM_OPTIONS = ['스마트스토어', '쿠팡', '자사몰', '기타'];
const SOURCING_OPTIONS = ['국내 도매', '해외 소싱', '구매대행', '제조'];

function buildDemoDiscoveryProducts(
  params: DiscoveryParams,
  effectiveCategory: string
): DiscoveredProduct[] {
  const now = new Date();
  const verifiedAt = new Date(now.getTime() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');

  const feeRate =
    params.platform === '쿠팡'
      ? 10.8
      : params.platform === '자사몰'
      ? 3.3
      : params.platform === '스마트스토어'
      ? 5.61
      : 8.0;

  const baseTemplates = [
    {
      suffix: '모듈형 실리콘 수납 정리 트레이 세트',
      purchase: 6400,
      selling: 19900,
      shipping: 3000,
      customer: '1~2인 가구 및 공간 정리 수요가 높은 2040 직장인',
      painPoint: '기성 수납함은 크기가 고정되어 서랍·선반 틈새 공간이 남는 불편',
      diff: '규격 조합이 가능한 모듈 구조 + 미끄럼 방지 패드 기본 동봉',
      reason: '부피가 작고 파손 위험이 낮아 초기 예산 내에서 소량 테스트가 용이합니다.',
      entry: '낮음' as const,
      comp: '보통' as const,
      burden: '낮음' as const,
      cautions: [
        '유사 저가 제품과 차별화된 실사용 컷 및 규격 가이드 제공 필수',
        '실리콘 재질 냄새 제거 안내 필요',
      ],
      validation: '초도 30세트 소량 사입 후 검색광고 클릭률 및 장바구니 전환 테스트',
      evalScores: {
        profitability: 16,
        competition: 11,
        capitalBurden: 13,
        differentiation: 12,
        marketDemand: 15,
        salesRisk: 12,
      },
    },
    {
      suffix: '자석 부착형 케이블·리모컨 멀티 홀더',
      purchase: 4800,
      selling: 15900,
      shipping: 2800,
      customer: '데스크테리어와 깔끔한 거실 정리에 관심 있는 재택근무자',
      painPoint: '책상 위 충전 케이블과 리모컨이 굴러다니며 접착식 제품은 자국이 남음',
      diff: '무타공 자석+실리콘 하이브리드 결합 및 3구 케이블 클립 구성',
      reason: '단가가 낮아 초도 재고 부담이 적고 묶음(1+1) 판매로 객단가를 높이기 좋습니다.',
      entry: '낮음' as const,
      comp: '보통' as const,
      burden: '낮음' as const,
      cautions: ['접착 패드 내하중 테스트 후 최대 하중 수치를 상세페이지에 명확히 표기'],
      validation: '1+1 옵션 구성으로 평균 주문금액(AOV) 상승 여부 검증',
      evalScores: {
        profitability: 15,
        competition: 10,
        capitalBurden: 14,
        differentiation: 12,
        marketDemand: 14,
        salesRisk: 13,
      },
    },
    {
      suffix: '원터치 밀폐 소분 보관 용기 (4개입 패키지)',
      purchase: 8900,
      selling: 26900,
      shipping: 3000,
      customer: '식재료·간식·반려동물 사료 소분 보관을 원하는 3040 주부·1인가구',
      painPoint: '일반 밀폐용기는 세척 시 패킹 분리가 번거롭고 냉장고 적재 효율이 떨어짐',
      diff: '원터치 버튼 밀폐 + 동일 규격 스택형 모듈 설계',
      reason: '세트 단위 판매로 배송비 비중을 낮추고 재구매 유도 가능성이 있습니다.',
      entry: '보통' as const,
      comp: '높음' as const,
      burden: '보통' as const,
      cautions: ['식품 접촉 용기인 경우 식약처 수입식품 등 정밀검사·안전기준 확인 필수'],
      validation: '용량별 세트(소형+중형 조합) 리뷰 반응 테스트',
      evalScores: {
        profitability: 15,
        competition: 9,
        capitalBurden: 11,
        differentiation: 11,
        marketDemand: 16,
        salesRisk: 10,
      },
    },
    {
      suffix: '초경량 접이식 휴대용 거치대 파우치 에디션',
      purchase: 7200,
      selling: 22900,
      shipping: 3000,
      customer: '카페·출장 이동이 잦은 대학생 및 프리랜서',
      painPoint: '알루미늄 거치대는 무겁고 가방 속에서 노트북·태블릿에 스크래치를 유발함',
      diff: '전용 펠트 파우치 기본 포함 + 6단계 각도 조절 및 경량 설계',
      reason: '파우치 번들 구성으로 기존 단품 판매자와 가격 직접 비교를 피할 수 있습니다.',
      entry: '보통' as const,
      comp: '보통' as const,
      burden: '낮음' as const,
      cautions: ['힌지 내구성 초기 불량 검수 강화 필요 (반품률 관리 핵심)'],
      validation: '전용 파우치 포함 패키지를 강조한 썸네일 A/B 테스트',
      evalScores: {
        profitability: 16,
        competition: 11,
        capitalBurden: 12,
        differentiation: 13,
        marketDemand: 14,
        salesRisk: 11,
      },
    },
    {
      suffix: '프리미엄 논슬립 패브릭 매트 (생활방수 코팅)',
      purchase: 9500,
      selling: 28900,
      shipping: 3500,
      customer: '인테리어 감성과 실용성을 동시에 중시하는 2535 여성 고객',
      painPoint: '일반 패브릭 매트는 오염 시 세탁이 번거롭고 바닥에서 쉽게 밀림',
      diff: '생활방수 발수 코팅 + 하단 천연고무 논슬립 + 시즌 컬러 4종',
      reason: '디자인·컬러 차별화가 가능해 리뷰가 쌓이면 브랜드화 여지가 있습니다.',
      entry: '보통' as const,
      comp: '보통' as const,
      burden: '보통' as const,
      cautions: ['실물 색감 차이로 인한 단순 변심 반품 방지를 위해 자연광 촬영 컷 제공'],
      validation: '핵심 2개 컬러만 먼저 소량 입고해 수요 검증 후 컬러 확장',
      evalScores: {
        profitability: 16,
        competition: 11,
        capitalBurden: 11,
        differentiation: 13,
        marketDemand: 15,
        salesRisk: 11,
      },
    },
  ];

  return baseTemplates.map((tpl, idx) => {
    const feeAmount = Math.round(tpl.selling * (feeRate / 100));
    const estVat = Math.max(0, Math.round(tpl.selling / 11 - tpl.purchase / 11));
    const netProfit = tpl.selling - tpl.purchase - feeAmount - tpl.shipping - estVat;
    const marginRate = Number(((netProfit / tpl.selling) * 100).toFixed(1));
    const totalScore =
      tpl.evalScores.profitability +
      tpl.evalScores.competition +
      tpl.evalScores.capitalBurden +
      tpl.evalScores.differentiation +
      tpl.evalScores.marketDemand +
      tpl.evalScores.salesRisk;

    return {
      id: `demo-disc-${Date.now()}-${idx}`,
      name: `[${effectiveCategory}] ${tpl.suffix}`,
      category: effectiveCategory,
      targetCustomer: tpl.customer,
      customerPainPoint: tpl.painPoint,
      differentiation: tpl.diff,
      cautions: tpl.cautions,
      verifiedPriceRange: {
        min: null,
        max: null,
        sampleCount: 0,
        note: '체험용 샘플 데이터이므로 실제 검색 기반 판매가격 범위가 조회되지 않았습니다.',
      },
      competitorProducts: [],
      seasonalityAndDemand: '체험용 샘플 데이터입니다. 실제 Google 검색 조사를 실행해 수요 근거를 확인하세요.',
      marketTrends: '체험용 샘플 데이터입니다. 실제 검색 연동 후 최신 시장 트렌드가 표시됩니다.',
      researchSources: [],
      estimatedPurchaseCost: tpl.purchase,
      estimatedSellingPrice: tpl.selling,
      estimatedPlatformFeeRate: feeRate,
      estimatedPlatformFeeAmount: feeAmount,
      estimatedShippingFee: tpl.shipping,
      estimatedNetProfit: netProfit,
      estimatedNetMarginRate: marginRate,
      initialInventoryBurden: tpl.burden,
      competitionRisk: tpl.comp,
      marketEntryDifficulty: tpl.entry,
      marketEntryReason: '체험용 샘플 평가입니다.',
      marketValidationMethod: tpl.validation,
      recommendationReason: tpl.reason,
      evaluation: {
        ...tpl.evalScores,
        totalScore,
        details: {
          profitability: {
            score: tpl.evalScores.profitability,
            maxScore: 20,
            reason: '샘플 매입가·판매가 기준 참고 점수입니다.',
          },
          competition: {
            score: tpl.evalScores.competition,
            maxScore: 15,
            reason: '샘플 기준 잠정 경쟁 평가입니다.',
          },
          capitalBurden: {
            score: tpl.evalScores.capitalBurden,
            maxScore: 15,
            reason: '샘플 기준 초기 예산 적합도입니다.',
          },
          differentiation: {
            score: tpl.evalScores.differentiation,
            maxScore: 15,
            reason: '샘플 기준 차별화 참고 점수입니다.',
          },
          marketDemand: {
            score: tpl.evalScores.marketDemand,
            maxScore: 20,
            reason: '샘플 모드에서는 실제 검색 수요 근거가 포함되지 않습니다.',
          },
          salesRisk: {
            score: tpl.evalScores.salesRisk,
            maxScore: 15,
            reason: '샘플 기준 반품·품질 위험 참고 점수입니다.',
          },
        },
      },
      isProvisionalAssessment: true,
      dataSource: '샘플 데이터',
      verifiedAt,
    };
  });
}

export const DiscoveryPage: React.FC<DiscoveryPageProps> = ({
  usage,
  activePlan,
  onConsumeAiQuota,
  onSaveProduct,
  onSendToCalculator,
  onSendToStrategy,
  onRecordHistory,
  onNavigate,
}) => {
  const [params, setParams] = useState<DiscoveryParams>({
    category: PRODUCT_CATEGORIES[0],
    initialCapital: 1500000,
    targetNetProfit: 5000,
    targetMarginRate: 25,
    platform: '스마트스토어',
    sourcingMethod: '국내 도매',
    desiredPriceRange: '1만~3만원대',
    sizeAndShipping: '소형 택배 가능 (파손 위험 낮음)',
    sellerExperience: '예비·초기 판매자',
  });
  const [customCategory, setCustomCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<DiscoveredProduct[]>([]);
  const [marketResearch, setMarketResearch] = useState<DiscoveryMarketResearch | null>(null);
  const [lastVerifiedAt, setLastVerifiedAt] = useState<string | null>(null);
  const [resultMode, setResultMode] = useState<'ai' | 'insufficient' | 'demo' | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [detailTarget, setDetailTarget] = useState<DiscoveredProduct | null>(null);
  const [health, setHealth] = useState<ServerHealthStatus | null>(null);

  useEffect(() => {
    apiService
      .checkHealth()
      .then((h) => setHealth(h))
      .catch(() => setHealth(null));
  }, []);

  const monthlyLimit = usage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit;
  const remainingQuota = Math.max(0, monthlyLimit - usage.aiAnalysisCount);

  const mapPlatformNameToId = (label: string): PlatformId => {
    if (label.includes('쿠팡')) return 'coupang';
    if (label.includes('자사몰')) return 'ownmall';
    if (params.sourcingMethod.includes('구매대행')) return 'overseas';
    if (label.includes('기타')) return 'custom';
    return 'smartstore';
  };

  const runDiscovery = async () => {
    setError(null);

    if (remainingQuota <= 0) {
      setError(
        `이번 달 ${activePlan.name} 요금제 AI 분석 한도(${monthlyLimit}회)를 모두 사용했습니다. 요금제 페이지에서 한도를 확인해 주세요.`
      );
      return;
    }

    const effectiveCategory = customCategory.trim() || params.category;
    if (!effectiveCategory) {
      setError('관심 상품 카테고리를 선택하거나 입력해 주세요.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiService.discoverProducts({
        ...params,
        category: effectiveCategory,
      });

      if (response.searchStatus === 'insufficient_data') {
        setResults([]);
        setMarketResearch(response.marketResearch ?? null);
        setLastVerifiedAt(response.verifiedAt || null);
        setResultMode('insufficient');
        setSavedIds({});
        return;
      }

      const productsList = Array.isArray(response?.products) ? response.products : [];
      if (productsList.length === 0) {
        throw new Error('AI 응답에서 추천 상품 목록을 받지 못했습니다. 다시 시도해 주세요.');
      }

      onConsumeAiQuota(response.usage);
      setResults(productsList);
      setMarketResearch(response.marketResearch ?? null);
      setLastVerifiedAt(response.verifiedAt || null);
      setResultMode('ai');
      setSavedIds({});

      onRecordHistory(
        `시장 조사 기반 AI 상품 발굴: ${effectiveCategory} (${productsList.length}건)`,
        `Google 검색 출처 ${response.marketResearch?.sources.length ?? 0}건 확인 · 예산 ${formatKRW(
          params.initialCapital
        )} · 목표 순이익 ${formatKRW(params.targetNetProfit)} · ${params.platform}`,
        { products: productsList, marketResearch: response.marketResearch }
      );
    } catch (err) {
      if (err instanceof ApiRequestError && err.usage) {
        onConsumeAiQuota(err.usage);
      }
      setError(err instanceof Error ? err.message : 'AI 상품 발굴 요청 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runDiscovery();
  };

  const handleRunDemoMode = () => {
    setError(null);
    const effectiveCategory = customCategory.trim() || params.category;
    const demoProducts = buildDemoDiscoveryProducts(params, effectiveCategory);
    setResults(demoProducts);
    setMarketResearch({
      status: 'demo',
      searchProvider: 'demo',
      queries: [],
      sources: [],
      verifiedAt: demoProducts[0]?.verifiedAt ?? '',
      summary: '현재 결과는 검색 API 호출 결과가 아닌 체험용 샘플 데이터입니다.',
      notice:
        '데모 모드에서는 실제 Google 검색을 수행하지 않으므로 경쟁 상품·출처 URL이 제공되지 않습니다.',
    });
    setLastVerifiedAt(demoProducts[0]?.verifiedAt ?? null);
    setResultMode('demo');
    setSavedIds({});
  };

  const handleSaveToVault = (item: DiscoveredProduct) => {
    const platformId = mapPlatformNameToId(params.platform);
    const preset = PLATFORM_FEE_PRESETS[platformId];
    const now = new Date().toISOString();
    const initialStockUnits = Math.max(
      10,
      Math.floor(params.initialCapital / Math.max(1000, item.estimatedPurchaseCost) / 2)
    );

    const priceRangeText =
      item.verifiedPriceRange?.min && item.verifiedPriceRange?.max
        ? `확인 가격범위 ${formatKRW(item.verifiedPriceRange.min)}~${formatKRW(
            item.verifiedPriceRange.max
          )}`
        : '확인 가격 미상';

    const record: ProductRecord = {
      id: `vault-${item.id}`,
      name: item.name,
      category: item.category,
      platform: platformId,
      purchaseCost: item.estimatedPurchaseCost,
      sellingPrice: item.estimatedSellingPrice,
      platformFeeRate: item.estimatedPlatformFeeRate,
      paymentFeeRate: preset.includePaymentFeeInPlatform ? 0 : preset.paymentFeeRate,
      includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
      shippingFee: item.estimatedShippingFee,
      packagingFee: 500,
      adCost: 1500,
      returnReserve: 200,
      otherCost: 0,
      vatMode: 'general',
      netProfit: item.estimatedNetProfit,
      netMarginRate: item.estimatedNetMarginRate,
      initialStockUnits,
      initialInvestment: item.estimatedPurchaseCost * initialStockUnits,
      competitionRisk: item.competitionRisk,
      shippingBurden: item.initialInventoryBurden,
      returnRisk: item.evaluation.salesRisk <= 8 ? '높음' : '보통',
      favorite: false,
      notes: `[시장조사 AI 발굴 · 참고점수 ${item.evaluation.totalScore}/100 · ${priceRangeText}] 타깃: ${item.targetCustomer} / 차별화: ${item.differentiation}`,
      dataSource: item.dataSource,
      verifiedAt: item.verifiedAt,
      createdAt: now,
      updatedAt: now,
    };

    onSaveProduct(record);
    setSavedIds((prev) => ({ ...prev, [item.id]: true }));
  };

  const handleSendProductToCalculator = (item: DiscoveredProduct) => {
    const platformId = mapPlatformNameToId(params.platform);
    onSendToCalculator({
      productName: item.name,
      platform: platformId,
      purchaseCost: item.estimatedPurchaseCost,
      sellingPrice: item.estimatedSellingPrice,
      platformFeeRate: item.estimatedPlatformFeeRate,
      paymentFeeRate: 0,
      includePaymentFeeInPlatform: true,
      shippingFee: item.estimatedShippingFee,
      targetNetProfit: params.targetNetProfit,
      targetMarginRate: params.targetMarginRate,
    });
  };

  const safeResults = Array.isArray(results) ? results : [];

  const getEvalCriteriaRows = (ev: DiscoveredProduct['evaluation']) => {
    if (ev.details) {
      return [
        { key: 'profitability', label: '예상 수익성', ...ev.details.profitability },
        { key: 'competition', label: '경쟁 강도', ...ev.details.competition },
        { key: 'capitalBurden', label: '초기 투자 부담', ...ev.details.capitalBurden },
        { key: 'differentiation', label: '차별화 가능성', ...ev.details.differentiation },
        { key: 'marketDemand', label: '시장 수요 근거', ...ev.details.marketDemand },
        { key: 'salesRisk', label: '판매 위험성', ...ev.details.salesRisk },
      ];
    }
    return [
      { key: 'profitability', label: '예상 수익성', score: ev.profitability, maxScore: 20, reason: '' },
      { key: 'competition', label: '경쟁 강도', score: ev.competition, maxScore: 15, reason: '' },
      { key: 'capitalBurden', label: '초기 투자 부담', score: ev.capitalBurden, maxScore: 15, reason: '' },
      { key: 'differentiation', label: '차별화 가능성', score: ev.differentiation, maxScore: 15, reason: '' },
      { key: 'marketDemand', label: '시장 수요 근거', score: ev.marketDemand ?? 14, maxScore: 20, reason: '' },
      { key: 'salesRisk', label: '판매 위험성', score: ev.salesRisk, maxScore: 15, reason: '' },
    ];
  };

  return (
    <div className="space-y-6">
      {/* Discovery Input Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                실시간 시장 조사 기반 AI 상품 발굴
              </h2>
              <span className="text-xs text-slate-400">·</span>
              <span
                className={`text-xs font-semibold ${
                  health?.geminiConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {health === null
                  ? 'API 상태 확인 중'
                  : health.geminiConfigured
                  ? `Google 검색 그라운딩 + ${health.model} 연결됨`
                  : '검색/AI API 미연결 (데모 모드 지원)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              조건을 입력하면 서버에서 Google 웹 검색으로 실제 판매 중인 경쟁 상품·확인 가능한 가격·시장 트렌드를 조사한 뒤 5개 상품 후보와 6대 기준(100점) 평가를 제공합니다.
            </p>
          </div>

          <div className="text-xs text-slate-600 flex items-center gap-3 shrink-0">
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

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              관심 상품 카테고리 *
            </label>
            <select
              value={params.category}
              onChange={(e) => setParams((p) => ({ ...p, category: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              세부 키워드 직접 입력 (선택)
            </label>
            <input
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="예: 1인가구 실리콘 식기건조매트"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              초기 투자 예산 (원) *
            </label>
            <input
              type="number"
              min={50000}
              step={100000}
              value={params.initialCapital}
              onChange={(e) =>
                setParams((p) => ({ ...p, initialCapital: Number(e.target.value) }))
              }
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              목표 상품당 순이익 (원) *
            </label>
            <input
              type="number"
              min={500}
              step={500}
              value={params.targetNetProfit}
              onChange={(e) =>
                setParams((p) => ({ ...p, targetNetProfit: Number(e.target.value) }))
              }
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              목표 순이익률 (%) *
            </label>
            <input
              type="number"
              min={5}
              max={80}
              value={params.targetMarginRate}
              onChange={(e) =>
                setParams((p) => ({ ...p, targetMarginRate: Number(e.target.value) }))
              }
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">판매 플랫폼 *</label>
            <select
              value={params.platform}
              onChange={(e) => setParams((p) => ({ ...p, platform: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {PLATFORM_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">공급 방식 *</label>
            <select
              value={params.sourcingMethod}
              onChange={(e) => setParams((p) => ({ ...p, sourcingMethod: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {SOURCING_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              희망 판매 가격대 *
            </label>
            <select
              value={params.desiredPriceRange}
              onChange={(e) => setParams((p) => ({ ...p, desiredPriceRange: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {PRICE_RANGE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
            <DataTrustTag source="실제 사용자 입력" />
            <div className="flex flex-wrap items-center gap-2.5">
              {health && !health.geminiConfigured ? (
                <button
                  type="button"
                  onClick={handleRunDemoMode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <PlayCircle className="h-4 w-4 text-blue-600" />
                  <span>데모 모드로 체험 (5개)</span>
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
                    <span>Google 검색 조사 · AI 분석 중...</span>
                  </>
                ) : (
                  <>
                    <Globe className="h-4 w-4" />
                    <span>실제 시장 조사 + AI 상품 발굴 실행</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Data Reliability Policy Box */}
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600 space-y-1 leading-relaxed">
          <div className="font-semibold text-slate-800 flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            <span>데이터 구분 및 신뢰성 원칙</span>
          </div>
          <p>
            • <strong>실제 확인 데이터(Google 검색 출처):</strong> 실제 판매 중인 경쟁 상품, 검색에서 확인된 가격 표본 범위, 원문 URL 및 확인 날짜
            <span className="mx-2 text-slate-300">|</span>
            <strong>AI 추정치:</strong> 예상 매입가·판매가·배송비·순이익 및 6대 기준 종합 점수(일부 가격 표본으로 전체 시장을 단정하거나 미확인 판매량·검색량 수치를 생성하지 않습니다)
          </p>
        </div>

        {/* Error & Retry */}
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-3 text-sm text-red-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">시장 조사 및 AI 상품 발굴 요청을 완료하지 못했습니다</p>
                <p className="text-xs text-red-800 leading-relaxed">{error}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <button
                type="button"
                onClick={runDiscovery}
                className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>검색·분석 다시 시도</span>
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
                onClick={handleRunDemoMode}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <PlayCircle className="h-3.5 w-3.5 text-blue-600" />
                <span>샘플 데모 데이터 보기</span>
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-4">
          <div className="text-xs font-medium text-blue-700 flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>
              서버에서 Google 웹 검색으로 실제 판매 상품과 가격·트렌드를 조사하고 6개 항목 평가를 생성하고 있습니다...
            </span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 animate-pulse"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-2/3 bg-slate-200 rounded" />
                  <div className="h-5 w-16 bg-slate-200 rounded" />
                </div>
                <div className="h-3 w-1/2 bg-slate-100 rounded" />
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div className="h-14 bg-slate-100 rounded-lg" />
                  <div className="h-14 bg-slate-100 rounded-lg" />
                  <div className="h-14 bg-slate-100 rounded-lg" />
                </div>
                <div className="h-20 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Insufficient Data Notice (When Search Returned No Verifiable Results) */}
      {!loading && resultMode === 'insufficient' ? (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-6 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-amber-950">
                검색 결과 부족 (데이터 부족)
              </h3>
              <p className="text-xs text-amber-900 leading-relaxed">
                {marketResearch?.notice ||
                  'Google 검색에서 확인 가능한 실제 판매 상품 및 가격 데이터를 충분히 찾지 못했습니다. 확인되지 않은 데이터를 임의로 꾸며내지 않고 데이터 부족으로 안내합니다.'}
              </p>
              {marketResearch?.verifiedAt ? (
                <p className="text-[11px] text-amber-800">
                  자료 확인 일시: {marketResearch.verifiedAt} (KST) · 사용량 횟수는 차감되지 않았습니다.
                </p>
              ) : null}
            </div>
          </div>
          <div className="pl-8 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={runDiscovery}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>키워드 조정 후 다시 조사</span>
            </button>
          </div>
        </section>
      ) : null}

      {/* Market Research Grounding Sources Summary */}
      {!loading && marketResearch && resultMode === 'ai' ? (
        <section className="rounded-xl border border-emerald-200 bg-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <SearchCheck className="h-4 w-4 text-emerald-700 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">
                Google 검색 기반 시장 조사 출처 ({marketResearch.sources.length}건 확인)
              </h3>
              <DataTrustTag source="외부 데이터 수집" verifiedAt={marketResearch.verifiedAt} />
            </div>
            <span className="text-[11px] text-slate-500">
              확인 일시: {marketResearch.verifiedAt} KST
            </span>
          </div>

          {marketResearch.summary ? (
            <p className="text-xs text-slate-700 leading-relaxed">{marketResearch.summary}</p>
          ) : null}

          {marketResearch.queries.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-slate-600">실행된 검색어:</span>
              {marketResearch.queries.map((q) => (
                <span
                  key={q}
                  className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-slate-700"
                >
                  {q}
                </span>
              ))}
            </div>
          ) : null}

          {marketResearch.sources.length > 0 ? (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-700">원문 출처 링크</div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {marketResearch.sources.map((src, i) => (
                  <a
                    key={`${src.url}-${i}`}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{src.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {src.domain} · {src.verifiedAt}
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          <p className="text-[11px] text-slate-500 leading-relaxed">{marketResearch.notice}</p>
        </section>
      ) : null}

      {/* Discovered Results */}
      {!loading && safeResults.length > 0 ? (
        <section className="space-y-4">
          {resultMode === 'demo' ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>데모 모드 결과 표시 중:</strong> 현재 결과는 실제 Google 검색 API 호출 결과가 아닌 체험용 샘플 데이터 5건입니다.
              </span>
              <button
                type="button"
                onClick={runDiscovery}
                className="font-semibold text-amber-900 underline hover:text-amber-700"
              >
                실제 시장 조사 다시 시도
              </button>
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                발굴된 추천 상품 후보 ({safeResults.length}건)
              </h3>
              <p className="text-xs text-slate-500">
                실제 검색 확인 정보(출처·경쟁상품·표본가격)와 AI 추정 정보(매입가·순이익·100점 참고평가)를 분리 표시합니다.
              </p>
            </div>
            {lastVerifiedAt ? (
              <DataTrustTag
                source={resultMode === 'demo' ? '샘플 데이터' : '외부 데이터 수집'}
                verifiedAt={lastVerifiedAt}
              />
            ) : null}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {safeResults.map((item) => {
              const isSaved = Boolean(savedIds[item.id]);
              const criteriaRows = getEvalCriteriaRows(item.evaluation);
              const hasVerifiedRange =
                Boolean(item.verifiedPriceRange?.min) && Boolean(item.verifiedPriceRange?.max);
              const itemSources = item.researchSources ?? [];
              const competitors = item.competitorProducts ?? [];

              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-4">
                    {/* Title + Reference Score */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-1">
                        <h4 className="text-base font-bold text-slate-900">{item.name}</h4>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <DataTrustTag source={item.dataSource} verifiedAt={item.verifiedAt} />
                        </div>
                      </div>

                      <div className="text-right shrink-0 rounded-lg border border-slate-200 bg-slate-950 text-white px-3 py-2">
                        <div className="text-[10px] text-slate-300 whitespace-nowrap">
                          종합 참고 점수
                        </div>
                        <div className="font-mono-num text-lg font-bold leading-tight">
                          {item.evaluation.totalScore}
                          <span className="text-xs font-normal text-slate-400"> / 100</span>
                        </div>
                      </div>
                    </div>

                    {/* Section A: Verified Search Evidence */}
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                          <SearchCheck className="h-3.5 w-3.5 text-emerald-700" />
                          <span>조사 출처 및 확인된 판매가격 범위</span>
                        </span>
                        <span className="text-[11px] text-emerald-800">{item.verifiedAt}</span>
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-2 bg-white rounded-md border border-emerald-100 px-3 py-2">
                        <span className="text-slate-600">확인된 판매가격 범위</span>
                        <span className="font-mono-num font-bold text-slate-900">
                          {hasVerifiedRange
                            ? `${formatKRW(item.verifiedPriceRange!.min!)} ~ ${formatKRW(
                                item.verifiedPriceRange!.max!
                              )} (표본 ${item.verifiedPriceRange!.sampleCount}건)`
                            : '검색 표본 가격 데이터 부족'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {item.verifiedPriceRange?.note}
                      </p>

                      {/* Observed Competitor Products */}
                      {competitors.length > 0 ? (
                        <div className="space-y-1.5">
                          <div className="font-semibold text-slate-800">
                            실제 확인된 주요 경쟁 상품 ({competitors.length}건)
                          </div>
                          <div className="space-y-1.5">
                            {competitors.map((comp, idx) => (
                              <div
                                key={`${comp.name}-${idx}`}
                                className="rounded-md bg-white border border-slate-200 px-2.5 py-2 space-y-0.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-900 truncate">
                                    {comp.name}
                                  </span>
                                  <span className="font-mono-num font-bold text-blue-700 shrink-0">
                                    {comp.observedPrice
                                      ? formatKRW(comp.observedPrice)
                                      : '가격 미확인'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-600">
                                  {comp.sellerOrChannel} · {comp.features}
                                </div>
                                {comp.sourceUrl ? (
                                  <a
                                    href={comp.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                                  >
                                    <span>출처: {comp.sourceTitle || '검색 원문 보기'}</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500">
                          개별 경쟁 상품 매칭 결과: 데이터 부족 (원문 출처 및 상세 분석을 확인하세요)
                        </div>
                      )}

                      {/* Product-specific Sources */}
                      {itemSources.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[11px] font-semibold text-slate-700">조사 출처:</span>
                          {itemSources.map((src, sIdx) => (
                            <a
                              key={`${src.url}-${sIdx}`}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] text-blue-700 hover:border-blue-400"
                            >
                              <span className="truncate max-w-[160px]">{src.domain || src.title}</span>
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                            </a>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {/* Section B: AI Estimated Pricing & Profit Grid */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">
                          예상 수익 구조 (AI 추정치 · {params.platform} 수수료 기준)
                        </span>
                        <span>모두 추정치</span>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs">
                        <div>
                          <div className="text-slate-500">매입가(추정)</div>
                          <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                            {formatKRW(item.estimatedPurchaseCost)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">판매가(추정)</div>
                          <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                            {formatKRW(item.estimatedSellingPrice)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">수수료({item.estimatedPlatformFeeRate}%)</div>
                          <div className="font-mono-num font-semibold text-slate-800 mt-0.5">
                            {formatKRW(item.estimatedPlatformFeeAmount)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">배송비(추정)</div>
                          <div className="font-mono-num font-semibold text-slate-800 mt-0.5">
                            {formatKRW(item.estimatedShippingFee)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">순이익(추정)</div>
                          <div
                            className={`font-mono-num font-bold mt-0.5 ${
                              item.estimatedNetProfit >= 0 ? 'text-blue-700' : 'text-red-600'
                            }`}
                          >
                            {formatKRW(item.estimatedNetProfit)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">순이익률(추정)</div>
                          <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                            {item.estimatedNetMarginRate.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section C: 6-Criteria 100-Point Reference Evaluation */}
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-[11px]">
                      {criteriaRows.map((crit) => (
                        <div key={crit.key} className="space-y-1">
                          <div className="flex items-center justify-between text-slate-600 gap-1">
                            <span className="truncate">{crit.label}</span>
                            <span className="font-mono-num font-semibold text-slate-900 shrink-0">
                              {crit.score}/{crit.maxScore}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-blue-600"
                              style={{ width: `${(crit.score / crit.maxScore) * 100}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Core Qualitative Summary */}
                    <dl className="space-y-2 text-xs text-slate-700 leading-relaxed">
                      <div>
                        <dt className="font-semibold text-slate-900 inline">추천 이유: </dt>
                        <dd className="inline">{item.recommendationReason}</dd>
                      </div>
                      {item.seasonalityAndDemand ? (
                        <div className="flex items-start gap-1.5">
                          <CalendarRange className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div>
                            <dt className="font-semibold text-slate-900 inline">계절성·수요 정보: </dt>
                            <dd className="inline">{item.seasonalityAndDemand}</dd>
                          </div>
                        </div>
                      ) : null}
                      {item.marketTrends ? (
                        <div className="flex items-start gap-1.5">
                          <TrendingUp className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div>
                            <dt className="font-semibold text-slate-900 inline">시장 트렌드: </dt>
                            <dd className="inline">{item.marketTrends}</dd>
                          </div>
                        </div>
                      ) : null}
                      <div>
                        <dt className="font-semibold text-slate-900 inline">차별화 전략: </dt>
                        <dd className="inline">{item.differentiation}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-900 inline">주의사항: </dt>
                        <dd className="inline">
                          {(item.cautions ?? [])[0] || '도매 단가 및 품질 사전 확인'}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span>
                        경쟁 강도(추정):{' '}
                        <strong className="text-slate-900">{item.competitionRisk}</strong>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span>
                        시장 진입 난이도(추정):{' '}
                        <strong className="text-slate-900">{item.marketEntryDifficulty}</strong>
                      </span>
                    </div>
                  </div>

                  {/* 4 Required Action Buttons */}
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDetailTarget(item)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <FileSearch className="h-3.5 w-3.5" />
                      <span>상세 분석 · 평가 이유</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => handleSaveToVault(item)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                        isSaved
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      <span>{isSaved ? '저장 완료' : '상품 저장'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendProductToCalculator(item)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      <span>수익 계산기로 보내기</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSendToStrategy({
                          productName: item.name,
                          category: item.category,
                          platform: mapPlatformNameToId(params.platform),
                          purchaseCost: item.estimatedPurchaseCost,
                          sellingPrice: item.estimatedSellingPrice,
                          notes: `${item.differentiation} / 타깃: ${item.targetCustomer}`,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      <span>AI 판매 전략 만들기</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Detail Analysis Modal */}
      {detailTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-analysis-title"
        >
          <div className="my-8 w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div className="space-y-1">
                <h3 id="detail-analysis-title" className="text-base font-bold text-slate-900">
                  {detailTarget.name}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{detailTarget.category}</span>
                  <span aria-hidden="true">·</span>
                  <DataTrustTag
                    source={detailTarget.dataSource}
                    verifiedAt={detailTarget.verifiedAt}
                  />
                  <span aria-hidden="true">·</span>
                  <span>확인 일시 {detailTarget.verifiedAt}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="상세 분석 닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[76vh] overflow-y-auto text-sm">
              {/* 6-Criteria 100-Point Evaluation Breakdown WITH Reasons */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      6대 기준 상품 종합 평가 (100점 만점 · 참고용)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      AI 분석 결과에 따른 참고 점수이며, 실제 판매 성공 확률이나 확인된 매출이 아닙니다.
                    </div>
                  </div>
                  <div className="font-mono-num text-xl font-bold text-blue-700">
                    {detailTarget.evaluation.totalScore} / 100점
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 pt-1 text-xs">
                  {getEvalCriteriaRows(detailTarget.evaluation).map((row) => (
                    <div
                      key={row.key}
                      className="rounded-lg bg-white border border-slate-200 p-3 space-y-1.5"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-slate-900">{row.label}</span>
                        <span className="font-mono-num font-bold text-blue-700">
                          {row.score} / {row.maxScore}점
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-blue-600"
                          style={{ width: `${(row.score / row.maxScore) * 100}%` }}
                        />
                      </div>
                      {row.reason ? (
                        <p className="text-[11px] text-slate-600 leading-relaxed">{row.reason}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              {/* Verified Market Research & Sources inside Modal */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3 text-xs">
                <div className="font-bold text-emerald-950">
                  실제 검색 확인 정보 (출처 · 가격 표본 · 경쟁 상품)
                </div>

                <div>
                  <span className="font-semibold text-slate-800">확인된 판매가격 범위: </span>
                  <span className="font-mono-num font-bold text-slate-900">
                    {detailTarget.verifiedPriceRange?.min && detailTarget.verifiedPriceRange?.max
                      ? `${formatKRW(detailTarget.verifiedPriceRange.min)} ~ ${formatKRW(
                          detailTarget.verifiedPriceRange.max
                        )} (표본 ${detailTarget.verifiedPriceRange.sampleCount}건)`
                      : '데이터 부족'}
                  </span>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {detailTarget.verifiedPriceRange?.note}
                  </p>
                </div>

                {(detailTarget.competitorProducts ?? []).length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-800">주요 경쟁 상품</div>
                    {(detailTarget.competitorProducts ?? []).map((cp, idx) => (
                      <div
                        key={`${cp.name}-${idx}`}
                        className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1"
                      >
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold text-slate-900">{cp.name}</span>
                          <span className="font-mono-num font-bold text-blue-700">
                            {cp.observedPrice ? formatKRW(cp.observedPrice) : '가격 미확인'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {cp.sellerOrChannel} · {cp.features}
                        </div>
                        {cp.sourceUrl ? (
                          <a
                            href={cp.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                          >
                            <span>{cp.sourceTitle || '원문 출처 보기'}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}

                {(detailTarget.researchSources ?? []).length > 0 ? (
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800">조사 출처 링크</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(detailTarget.researchSources ?? []).map((s, idx) => (
                        <a
                          key={`${s.url}-${idx}`}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-white border border-slate-200 px-2.5 py-1 text-[11px] text-blue-700 hover:border-blue-400"
                        >
                          <span>{s.title}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Cost & Price Estimates */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {[
                  {
                    label: '예상 매입 가격 (추정치)',
                    val: formatKRW(detailTarget.estimatedPurchaseCost),
                  },
                  {
                    label: '예상 판매 가격 (추정치)',
                    val: formatKRW(detailTarget.estimatedSellingPrice),
                  },
                  {
                    label: `플랫폼 수수료 (${detailTarget.estimatedPlatformFeeRate}% 기준)`,
                    val: formatKRW(detailTarget.estimatedPlatformFeeAmount),
                  },
                  {
                    label: '예상 배송비 (추정치)',
                    val: formatKRW(detailTarget.estimatedShippingFee),
                  },
                  {
                    label: '예상 상품당 순이익 (추정치)',
                    val: formatKRW(detailTarget.estimatedNetProfit),
                  },
                  {
                    label: '예상 순이익률 (추정치)',
                    val: `${detailTarget.estimatedNetMarginRate.toFixed(1)}%`,
                  },
                ].map((cell) => (
                  <div
                    key={cell.label}
                    className="rounded-lg border border-slate-200 p-3 bg-white"
                  >
                    <div className="text-slate-500">{cell.label}</div>
                    <div className="font-mono-num text-sm font-bold text-slate-900 mt-1">
                      {cell.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Qualitative Fields */}
              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <div>
                  <div className="font-bold text-slate-900 mb-0.5">추천 이유</div>
                  <p>{detailTarget.recommendationReason}</p>
                </div>
                <div>
                  <div className="font-bold text-slate-900 mb-0.5">주요 구매 고객 및 문제점</div>
                  <p>
                    {detailTarget.targetCustomer} — {detailTarget.customerPainPoint}
                  </p>
                </div>
                {detailTarget.seasonalityAndDemand ? (
                  <div>
                    <div className="font-bold text-slate-900 mb-0.5">계절성 및 수요 관련 정보</div>
                    <p>{detailTarget.seasonalityAndDemand}</p>
                  </div>
                ) : null}
                {detailTarget.marketTrends ? (
                  <div>
                    <div className="font-bold text-slate-900 mb-0.5">관련 시장 트렌드</div>
                    <p>{detailTarget.marketTrends}</p>
                  </div>
                ) : null}
                <div>
                  <div className="font-bold text-slate-900 mb-0.5">차별화 전략</div>
                  <p>{detailTarget.differentiation}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div>
                    <span className="text-slate-500">경쟁 강도 (추정): </span>
                    <strong className="text-slate-900">{detailTarget.competitionRisk}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">시장 진입 난이도 (추정): </span>
                    <strong className="text-slate-900">{detailTarget.marketEntryDifficulty}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">초기 재고 부담: </span>
                    <strong className="text-slate-900">
                      {detailTarget.initialInventoryBurden}
                    </strong>
                  </div>
                </div>
                {detailTarget.marketEntryReason ? (
                  <div>
                    <div className="font-bold text-slate-900 mb-0.5">시장 진입 가능성 평가</div>
                    <p>{detailTarget.marketEntryReason}</p>
                  </div>
                ) : null}
                <div>
                  <div className="font-bold text-slate-900 mb-1">판매 시 주의사항</div>
                  <ul className="list-disc pl-4 space-y-1">
                    {(detailTarget.cautions ?? []).map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-bold text-slate-900 mb-0.5">권장 시장 검증 방법</div>
                  <p>{detailTarget.marketValidationMethod}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => {
                  const target = detailTarget;
                  setDetailTarget(null);
                  handleSendProductToCalculator(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>수익 계산기로 보내기</span>
              </button>
              <button
                type="button"
                disabled={Boolean(savedIds[detailTarget.id])}
                onClick={() => handleSaveToVault(detailTarget)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>{savedIds[detailTarget.id] ? '보관함 저장 완료' : '상품 저장'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

