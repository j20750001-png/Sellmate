import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Sparkles,
  Info,
  ExternalLink,
  Loader2,
  AlertTriangle,
  Copy,
  Check,
  BookmarkPlus,
  Calculator,
  RefreshCw,
  PlayCircle,
  ShieldAlert,
  TrendingUp,
  Layers,
  Tag,
  MessageSquareQuote,
  Users,
  ThumbsUp,
  ThumbsDown,
  Gauge,
} from 'lucide-react';
import { DataTrustTag } from '../components/DataTrustTag';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import {
  ApiRequestError,
  apiService,
  type ServerHealthStatus,
} from '../services/apiService';
import type {
  AiCompetitorAnalysisInput,
  AiCompetitorAnalysisResult,
  CompetitorDraftSeed,
  CompetitorItem,
  CompetitorStrategyResult,
  MenuId,
  PlatformId,
  ProductRecord,
  ProfitInputs,
  RiskLevel,
  SubscriptionPlan,
  UsageState,
} from '../types';
import {
  calculateProfitBreakdown,
  formatKRW,
  PLATFORM_FEE_PRESETS,
} from '../utils/profitEngine';

interface CompetitorPageProps {
  products: ProductRecord[];
  competitors: CompetitorItem[];
  seed?: CompetitorDraftSeed | null;
  onSaveCompetitors: (items: CompetitorItem[]) => void;
  onSaveProduct: (product: ProductRecord) => void;
  onSendToCalculator: (inputs: Partial<ProfitInputs>) => void;
  onNavigate: (menu: MenuId) => void;
  usage: UsageState;
  activePlan: SubscriptionPlan;
  onConsumeAiQuota: (serverUsage?: UsageState) => boolean;
  onRecordHistory: (title: string, summary: string, payload: unknown) => void;
}

const AI_PLATFORM_OPTIONS = ['쿠팡', '네이버 스마트스토어', '기타'] as const;

function mapPlatformLabelToId(platformLabel: string): PlatformId {
  if (platformLabel.includes('쿠팡')) return 'coupang';
  if (platformLabel.includes('스마트스토어')) return 'smartstore';
  return 'custom';
}

function mapPlatformIdToLabel(platformId: PlatformId): string {
  if (platformId === 'coupang') return '쿠팡';
  if (platformId === 'smartstore') return '네이버 스마트스토어';
  return '기타';
}

function getRiskTone(level: RiskLevel): string {
  if (level === '낮음') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (level === '높음') return 'border-red-200 bg-red-50 text-red-800';
  return 'border-amber-200 bg-amber-50 text-amber-800';
}

function buildDemoCompetitorAnalysis(
  input: AiCompetitorAnalysisInput
): AiCompetitorAnalysisResult {
  const now = new Date();
  const verifiedAt = new Date(now.getTime() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');

  const basePrice = Math.max(3000, Math.round(input.expectedPrice || 22900));
  const minEst = Math.max(1000, Math.round((basePrice * 0.78) / 100) * 100);
  const maxEst = Math.round((basePrice * 1.32) / 100) * 100;
  const recommendedPrice = Math.max(1000, Math.round((basePrice * 1.04) / 100) * 100 - 100);

  const featureSummary =
    input.productFeatures.trim() || '실사용 편의성 개선 및 직관적 구성';

  return {
    productName: input.productName.trim(),
    platform: input.platform,
    expectedPrice: basePrice,
    category: input.category,
    productFeatures: featureSummary,
    expectedCompetitorTypes: [
      `${input.platform} 내 최저가 중심 중국 사입·위탁 단품 셀러`,
      '리뷰가 누적된 기존 중소형 생활·리빙 전문 브랜드 스토어',
      '1+1 묶음 또는 사은품 동봉으로 객단가를 높인 기획형 셀러',
      '유사 기능의 보급형 대량 유통 업체',
    ],
    estimatedPriceRange: {
      min: minEst,
      max: maxEst,
      note: '실제 마켓 크롤링으로 조회된 가격이 아닌, 입력하신 예상 판매가와 카테고리 평균 구성을 반영한 데모 예시 가격대입니다.',
    },
    competitorStrengths: [
      '단품 저가 진입으로 초기 클릭 유도가 유리함',
      '무료배송 또는 조건부 빠른 출고 옵션을 기본 제공하는 경우가 많음',
      '장기간 누적된 포토 리뷰를 통해 기본 품질 신뢰도를 확보함',
    ],
    competitorWeaknesses: [
      '상세페이지에 실사용 규격·호환 범위 안내가 부족해 구매 전 망설임 유발',
      '동일 공장 완제품 그대로 판매해 디자인·구성품 차별점이 약함',
      '완충 포장·마감 검수 미흡으로 인한 초기 불만 후기가 반복되는 경향',
    ],
    marketEntryDifficulty: '보통',
    marketEntryReason:
      '기본 수요가 존재하는 카테고리 특성상 단순 최저가 진입은 불리하나, 구성품 보완·상세페이지 개선 여지가 남아 있어 진입 난이도를 보통으로 잠정 평가합니다.',
    differentiationFactors: [
      `입력하신 핵심 강점(${featureSummary.slice(0, 28)})을 첫 화면 썸네일과 상단 3초 영역에 직관적으로 시각화`,
      '단품과 별도로 1+1 또는 보조 액세서리 결합 세트를 구성해 가격 직접 비교 회피',
      '설치·사용 방법 및 주의사항을 요약한 한글 미니 가이드를 패키지 내 동봉',
      '고객 문의가 잦은 사이즈·재질·호환 여부를 비교표 형태로 상세페이지 상단에 배치',
      '파손 및 스크래치 방지용 개별 완충 포장 적용으로 초기 반품·저평점 리스크 축소',
    ],
    recommendedPrice,
    recommendedPriceReason: `${input.platform} 수수료 구조와 번들·패키지 차별화 여지를 반영해 저가 출혈 경쟁을 피하면서 심리적 저항선을 넘지 않는 수준으로 제안했습니다. (실제 마진 검증 필수)`,
    recommendedProductNames: [
      `${input.productName} 실용 패키지 홈에디션`,
      `${input.category} 맞춤 ${input.productName} 업그레이드형`,
      `간편 설치 ${input.productName} 데일리 1+1 세트`,
      `논슬립 마감 ${input.productName} 깔끔 정리용`,
      `프리미엄 검수 ${input.productName} 풀구성`,
    ],
    detailPageKeyPhrases: [
      '복잡한 도구 없이 꺼내자마자 10초 만에 바로 사용하는 간편 설계',
      '작은 디테일 하나까지 검수해 잦은 고장과 마감 불만을 줄였습니다',
      '우리 집·작업 공간 규격에 맞는지 구매 전 표로 한눈에 확인하세요',
      '필요한 구성만 알차게 담아 따로 추가 구매할 번거로움을 덜었습니다',
      '매일 쓰는 물건일수록 튼튼함과 깔끔한 마감이 차이를 만듭니다',
    ],
    competitionRisk: '보통',
    competitionRiskReason:
      '실제 판매량·검색량은 조회되지 않은 데모 데이터 기준이며, 동일 카테고리 내 유사 상품 다수 존재 가능성을 반영해 경쟁 위험도를 보통으로 표시했습니다.',
    dataSource: '샘플 데이터',
    isAiEstimatedAnalysis: true,
    verifiedAt,
  };
}

function formatAnalysisForClipboard(result: AiCompetitorAnalysisResult): string {
  return [
    `[SellMate AI 경쟁 상품 분석 결과]`,
    `구분: ${result.dataSource === '샘플 데이터' ? '데모 데이터 (예시)' : 'AI 추정 분석 (참고용)'} · 생성시각 ${result.verifiedAt}`,
    `※ 실제 마켓 크롤링 데이터가 아니며 검색량·판매량·시장점유율 수치를 포함하지 않습니다.`,
    ``,
    `■ 사용자 입력 정보`,
    `- 상품명: ${result.productName}`,
    `- 판매 플랫폼: ${result.platform}`,
    `- 예상 판매가격: ${formatKRW(result.expectedPrice)}`,
    `- 카테고리: ${result.category}`,
    `- 상품 특징 및 장점: ${result.productFeatures}`,
    ``,
    `1. 예상 주요 경쟁업체 유형`,
    ...result.expectedCompetitorTypes.map((item) => `  - ${item}`),
    ``,
    `2. 경쟁 상품의 가격대 추정 (AI 추정)`,
    `  - ${formatKRW(result.estimatedPriceRange.min)} ~ ${formatKRW(result.estimatedPriceRange.max)}`,
    `  - 참고: ${result.estimatedPriceRange.note}`,
    ``,
    `3. 경쟁 상품의 주요 장점`,
    ...result.competitorStrengths.map((item) => `  - ${item}`),
    ``,
    `4. 경쟁 상품의 약점`,
    ...result.competitorWeaknesses.map((item) => `  - ${item}`),
    ``,
    `5. 시장 진입 난이도: ${result.marketEntryDifficulty}`,
    `  - ${result.marketEntryReason}`,
    ``,
    `6. 차별화할 수 있는 요소 5가지`,
    ...result.differentiationFactors.map((item, idx) => `  ${idx + 1}. ${item}`),
    ``,
    `7. 추천 판매가격: ${formatKRW(result.recommendedPrice)}`,
    `  - ${result.recommendedPriceReason}`,
    ``,
    `8. 추천 상품명 5개`,
    ...result.recommendedProductNames.map((item, idx) => `  ${idx + 1}. ${item}`),
    ``,
    `9. 상세페이지에 활용할 핵심 문구 5개`,
    ...result.detailPageKeyPhrases.map((item, idx) => `  ${idx + 1}. ${item}`),
    ``,
    `10. 경쟁 위험도: ${result.competitionRisk}`,
    `  - ${result.competitionRiskReason}`,
  ].join('\n');
}

export const CompetitorPage: React.FC<CompetitorPageProps> = ({
  products,
  competitors,
  onSaveCompetitors,
  onSaveProduct,
  onSendToCalculator,
  onNavigate,
  usage,
  activePlan,
  onConsumeAiQuota,
  onRecordHistory,
  seed,
}) => {
  const [activeTab, setActiveTab] = useState<'ai-analyze' | 'manual-compare'>('ai-analyze');

  // --- New AI Competitor Product Analysis State ---
  const [aiForm, setAiForm] = useState<AiCompetitorAnalysisInput>({
    productName: seed?.productName || products[0]?.name || '자석 부착형 모니터 상단 멀티 선반',
    platform: seed ? seed.platform : (products[0] ? mapPlatformIdToLabel(products[0].platform) : '쿠팡'),
    expectedPrice: seed?.expectedPrice || products[0]?.sellingPrice || 22900,
    category: seed?.category && PRODUCT_CATEGORIES.includes(seed.category)
      ? seed.category
      : (products[0]?.category || PRODUCT_CATEGORIES[0]),
    productFeatures: seed?.productFeatures || (products[0]?.notes && !products[0].notes.startsWith('샘플 상품') ? products[0].notes : '무타공 자석+클립 이중 고정, 케이블 정리 트레이 기본 포함'),
  });
  const [customCategory, setCustomCategory] = useState('');
  const [useCustomCategory, setUseCustomCategory] = useState(false);

  useEffect(() => {
    if (seed) {
      setAiForm({
        productName: seed.productName,
        platform: seed.platform,
        expectedPrice: seed.expectedPrice,
        category: PRODUCT_CATEGORIES.includes(seed.category) ? seed.category : PRODUCT_CATEGORIES[0],
        productFeatures: seed.productFeatures,
      });
      setActiveTab('ai-analyze');
    }
  }, [seed]);

  const [health, setHealth] = useState<ServerHealthStatus | null>(null);
  const [aiAnalyzeLoading, setAiAnalyzeLoading] = useState(false);
  const [aiAnalyzeError, setAiAnalyzeError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AiCompetitorAnalysisResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedToVault, setSavedToVault] = useState(false);

  // --- Existing Manual Competitor Comparison State (Preserved) ---
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || 'custom');
  const [myProductName, setMyProductName] = useState<string>(
    products[0]?.name || '자석 부착형 모니터 상단 멀티 선반'
  );
  const [myPrice, setMyPrice] = useState<number>(products[0]?.sellingPrice || 22900);
  const [myShippingFee, setMyShippingFee] = useState<number>(3000);

  const [competitorName, setCompetitorName] = useState('');
  const [url, setUrl] = useState('');
  const [price, setPrice] = useState<number>(19900);
  const [shippingFee, setShippingFee] = useState<number>(3000);
  const [reviewCount, setReviewCount] = useState<number>(120);
  const [rating, setRating] = useState<number>(4.7);
  const [strengths, setStrengths] = useState('');
  const [weaknesses, setWeaknesses] = useState('');
  const [features, setFeatures] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<CompetitorStrategyResult | null>(null);

  useEffect(() => {
    apiService
      .checkHealth()
      .then((h) => setHealth(h))
      .catch(() => setHealth(null));
  }, []);

  const remainingQuota = Math.max(0, activePlan.aiMonthlyLimit - usage.aiAnalysisCount);

  const effectiveCategory = useCustomCategory
    ? customCategory.trim() || PRODUCT_CATEGORIES[0]
    : aiForm.category;

  const handlePrefillFromVault = (productId: string) => {
    const found = products.find((p) => p.id === productId);
    if (!found) return;
    setUseCustomCategory(!PRODUCT_CATEGORIES.includes(found.category));
    if (!PRODUCT_CATEGORIES.includes(found.category)) {
      setCustomCategory(found.category);
    }
    setAiForm({
      productName: found.name,
      platform: mapPlatformIdToLabel(found.platform),
      expectedPrice: found.sellingPrice,
      category: PRODUCT_CATEGORIES.includes(found.category)
        ? found.category
        : PRODUCT_CATEGORIES[0],
      productFeatures: found.notes || '',
    });
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Fallback for restricted clipboard environments
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedKey(key);
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 2000);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const runAiCompetitorAnalysis = async () => {
    setAiAnalyzeError(null);
    setSavedToVault(false);

    if (!aiForm.productName.trim()) {
      setAiAnalyzeError('분석할 상품명을 입력해 주세요.');
      return;
    }
    if (!Number.isFinite(aiForm.expectedPrice) || aiForm.expectedPrice <= 0) {
      setAiAnalyzeError('예상 판매가격을 0원보다 큰 금액으로 입력해 주세요.');
      return;
    }
    if (remainingQuota <= 0) {
      setAiAnalyzeError(
        `이번 달 ${activePlan.name} 요금제 AI 분석 한도(${activePlan.aiMonthlyLimit}회)를 모두 사용했습니다. 요금제 페이지에서 한도를 확인하거나 아래 데모 데이터 예시를 확인해 주세요.`
      );
      return;
    }

    const payload: AiCompetitorAnalysisInput = {
      productName: aiForm.productName.trim(),
      platform: aiForm.platform,
      expectedPrice: Math.round(aiForm.expectedPrice),
      category: effectiveCategory,
      productFeatures: aiForm.productFeatures.trim(),
    };

    setAiAnalyzeLoading(true);
    try {
      const res = await apiService.analyzeProductCompetition(payload);
      onConsumeAiQuota(res.usage);
      setAnalysisResult(res.analysis);
      onRecordHistory(
        `AI 경쟁 상품 분석: ${payload.productName}`,
        `${payload.platform} · 예상가 ${formatKRW(payload.expectedPrice)} → 추천가 ${formatKRW(
          res.analysis.recommendedPrice
        )} · 경쟁 위험도 ${res.analysis.competitionRisk}`,
        res.analysis
      );
    } catch (err) {
      if (err instanceof ApiRequestError && err.usage) {
        onConsumeAiQuota(err.usage);
      }
      setAiAnalyzeError(
        err instanceof Error
          ? err.message
          : 'AI 경쟁 상품 분석 요청 처리 중 오류가 발생했습니다.'
      );
    } finally {
      setAiAnalyzeLoading(false);
    }
  };

  const handleLoadDemoAnalysis = () => {
    setAiAnalyzeError(null);
    setSavedToVault(false);
    const payload: AiCompetitorAnalysisInput = {
      productName: aiForm.productName.trim() || '자석 부착형 모니터 상단 멀티 선반',
      platform: aiForm.platform,
      expectedPrice: Math.max(1000, Math.round(aiForm.expectedPrice || 22900)),
      category: effectiveCategory,
      productFeatures: aiForm.productFeatures.trim(),
    };
    const demo = buildDemoCompetitorAnalysis(payload);
    setAnalysisResult(demo);
  };

  const handleSaveAnalysisToVault = () => {
    if (!analysisResult) return;
    const platformId = mapPlatformLabelToId(analysisResult.platform);
    const preset = PLATFORM_FEE_PRESETS[platformId];
    const sellingPrice = analysisResult.recommendedPrice || analysisResult.expectedPrice;
    // Reference estimated cost ratio (~38%) clearly noted so seller edits exact purchase cost later
    const estPurchaseCost = Math.max(1000, Math.round((sellingPrice * 0.38) / 100) * 100);
    const shippingFee = 3000;

    const breakdown = calculateProfitBreakdown({
      productName: analysisResult.productName,
      platform: platformId,
      purchaseCost: estPurchaseCost,
      sellingPrice,
      platformFeeRate: preset.platformFeeRate,
      paymentFeeRate: preset.paymentFeeRate,
      includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
      shippingFee,
      packagingFee: 500,
      adCost: 1500,
      returnCostMode: 'rate',
      returnRate: 2.5,
      returnLossPerUnit: 6000,
      directReturnReserve: 0,
      otherCost: 0,
      vatMode: 'general',
      purchaseVatDeductible: true,
      initialFixedCost: 150000,
      targetNetProfit: 5000,
      targetMarginRate: 25,
    });

    const nowIso = new Date().toISOString();
    const record: ProductRecord = {
      id: `comp-prod-${Date.now().toString(36)}`,
      name: analysisResult.productName,
      category: analysisResult.category,
      platform: platformId,
      purchaseCost: estPurchaseCost,
      sellingPrice,
      platformFeeRate: preset.platformFeeRate,
      paymentFeeRate: preset.paymentFeeRate,
      includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
      shippingFee,
      packagingFee: 500,
      adCost: 1500,
      returnReserve: breakdown.returnCostAmount,
      otherCost: 0,
      vatMode: 'general',
      netProfit: breakdown.netProfit,
      netMarginRate: breakdown.netMarginRate,
      initialStockUnits: 30,
      initialInvestment: estPurchaseCost * 30,
      competitionRisk: analysisResult.competitionRisk,
      shippingBurden: '보통',
      returnRisk: '낮음',
      favorite: false,
      notes: `[경쟁분석 저장 · ${
        analysisResult.dataSource === '샘플 데이터' ? '데모 데이터' : 'AI 추정 분석'
      }] 추정 가격대 ${formatKRW(analysisResult.estimatedPriceRange.min)}~${formatKRW(
        analysisResult.estimatedPriceRange.max
      )} · 추천가 ${formatKRW(
        sellingPrice
      )} (매입가는 참고용 추정치이므로 수익 계산기에서 실제 매입가를 입력해 주세요). 특징: ${
        analysisResult.productFeatures
      }`,
      dataSource: analysisResult.dataSource,
      verifiedAt: analysisResult.verifiedAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onSaveProduct(record);
    setSavedToVault(true);
  };

  const handleMoveAnalysisToCalculator = () => {
    if (!analysisResult) return;
    const platformId = mapPlatformLabelToId(analysisResult.platform);
    const preset = PLATFORM_FEE_PRESETS[platformId];
    onSendToCalculator({
      productName: analysisResult.productName,
      platform: platformId,
      sellingPrice: analysisResult.recommendedPrice || analysisResult.expectedPrice,
      platformFeeRate: preset.platformFeeRate,
      paymentFeeRate: preset.paymentFeeRate,
      includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
    });
  };

  // --- Existing Manual Competitor Comparison Handlers ---
  const handleSelectMyProduct = (id: string) => {
    setSelectedProductId(id);
    const found = products.find((p) => p.id === id);
    if (found) {
      setMyProductName(found.name);
      setMyPrice(found.sellingPrice);
      setMyShippingFee(found.shippingFee);
    }
  };

  const handleAddCompetitor = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!competitorName.trim()) {
      setFormError('경쟁 상품명을 입력해 주세요.');
      return;
    }

    if (url.trim() && !/^https?:\/\//i.test(url.trim())) {
      setFormError('URL은 http:// 또는 https://로 시작해야 합니다.');
      return;
    }

    const now = new Date();
    const verifiedAt = new Date(now.getTime() + 9 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16)
      .replace('T', ' ');

    const newItem: CompetitorItem = {
      id: `comp-${Date.now().toString(36)}`,
      targetProductName: myProductName.trim() || '내 상품',
      competitorName: competitorName.trim(),
      url: url.trim(),
      price: Math.max(0, price),
      shippingFee: Math.max(0, shippingFee),
      reviewCount: Math.max(0, reviewCount),
      rating: Math.min(5, Math.max(0, rating)),
      strengths: strengths.trim() || '미입력',
      weaknesses: weaknesses.trim() || '미입력',
      features: features.trim() || '미입력',
      dataSource: '실제 사용자 입력',
      verifiedAt,
    };

    const next = [newItem, ...competitors];
    onSaveCompetitors(next);
    setCompetitorName('');
    setUrl('');
    setStrengths('');
    setWeaknesses('');
    setFeatures('');
  };

  const handleDelete = (id: string) => {
    onSaveCompetitors(competitors.filter((c) => c.id !== id));
  };

  const myTotalPrice = myPrice + myShippingFee;

  const stats = useMemo(() => {
    if (competitors.length === 0) return null;
    const totalPrices = competitors.map((c) => c.price + c.shippingFee);
    const avgTotalPrice = Math.round(
      totalPrices.reduce((a, b) => a + b, 0) / totalPrices.length
    );
    const avgReviews = Math.round(
      competitors.reduce((a, c) => a + c.reviewCount, 0) / competitors.length
    );
    const avgRating =
      competitors.reduce((a, c) => a + c.rating, 0) / competitors.length;
    return {
      avgTotalPrice,
      priceDiffFromAvg: myTotalPrice - avgTotalPrice,
      avgReviews,
      avgRating,
    };
  }, [competitors, myTotalPrice]);

  const handleRunAiCompetitorStrategy = async () => {
    setAiError(null);
    if (competitors.length === 0) {
      setAiError('먼저 최소 1개 이상의 경쟁 상품을 등록해 주세요.');
      return;
    }
    if (usage.aiAnalysisCount >= activePlan.aiMonthlyLimit) {
      setAiError(
        `이번 달 AI 분석 한도(${activePlan.aiMonthlyLimit}회)를 모두 사용했습니다. 요금제 메뉴를 확인해 주세요.`
      );
      return;
    }

    setAiLoading(true);
    try {
      const res = await apiService.analyzeCompetitors({
        myProductName,
        myPrice,
        myShippingFee,
        competitors,
      });
      onConsumeAiQuota(res.usage);
      setAiResult(res.analysis);
      onRecordHistory(
        `경쟁 상품 차별화 분석: ${myProductName}`,
        `경쟁 상품 ${competitors.length}건 기준 가격 포지셔닝 및 차별화 전략 생성`,
        res.analysis
      );
    } catch (err) {
      if (err instanceof ApiRequestError && err.usage) {
        onConsumeAiQuota(err.usage);
      }
      setAiError(err instanceof Error ? err.message : '경쟁 상품 AI 분석에 실패했습니다.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">경쟁 상품 분석 센터</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            상품 정보 기반 AI 경쟁 구도·차별화·네이밍 분석 또는 직접 조사한 경쟁사 비교표를 활용할 수 있습니다.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('ai-analyze')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'ai-analyze'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AI 경쟁 상품 분석
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual-compare')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'manual-compare'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            직접 경쟁사 비교 ({competitors.length})
          </button>
        </div>
      </div>

      {activeTab === 'ai-analyze' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: AI Competitor Analysis Input Form */}
          <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
            <div className="border-b border-slate-100 pb-3 flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">분석 조건 입력</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  입력하신 조건은 <strong className="text-slate-700">실제 사용자 입력</strong>으로 구분됩니다.
                </p>
              </div>
              <span className="font-mono-num text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-2 py-1 whitespace-nowrap">
                잔여 {remainingQuota}/{activePlan.aiMonthlyLimit}회
              </span>
            </div>

            {/* Optional quick load from Vault */}
            {products.length > 0 ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  보관함 상품 빠른 불러오기 (선택)
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handlePrefillFromVault(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700"
                >
                  <option value="">보관함에서 상품 선택하기...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatKRW(p.sellingPrice)})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAiCompetitorAnalysis();
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="comp-product-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  분석할 상품명 *
                </label>
                <input
                  id="comp-product-name"
                  type="text"
                  required
                  value={aiForm.productName}
                  onChange={(e) =>
                    setAiForm((prev) => ({ ...prev, productName: e.target.value }))
                  }
                  placeholder="예: 자석 부착형 모니터 상단 멀티 선반"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="comp-platform"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    판매 플랫폼 *
                  </label>
                  <select
                    id="comp-platform"
                    value={aiForm.platform}
                    onChange={(e) =>
                      setAiForm((prev) => ({ ...prev, platform: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {AI_PLATFORM_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="comp-expected-price"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    예상 판매가격 (원) *
                  </label>
                  <input
                    id="comp-expected-price"
                    type="number"
                    min={100}
                    step={100}
                    required
                    value={aiForm.expectedPrice}
                    onChange={(e) =>
                      setAiForm((prev) => ({
                        ...prev,
                        expectedPrice: Number(e.target.value),
                      }))
                    }
                    className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="comp-category"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    상품 카테고리 *
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseCustomCategory((v) => !v)}
                    className="text-[11px] font-medium text-blue-700 hover:underline"
                  >
                    {useCustomCategory ? '기본 목록에서 선택' : '직접 입력'}
                  </button>
                </div>
                {useCustomCategory ? (
                  <input
                    id="comp-category"
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="예: 홈카페·커피용품"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                ) : (
                  <select
                    id="comp-category"
                    value={aiForm.category}
                    onChange={(e) =>
                      setAiForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label
                  htmlFor="comp-features"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  내 상품의 특징 및 장점
                </label>
                <textarea
                  id="comp-features"
                  rows={4}
                  value={aiForm.productFeatures}
                  onChange={(e) =>
                    setAiForm((prev) => ({ ...prev, productFeatures: e.target.value }))
                  }
                  placeholder="예: 기존 저가 제품과 달리 미끄럼 방지 패드 기본 동봉, 알루미늄 마감, 10초 무타공 설치 가능"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none resize-y"
                />
              </div>

              {health && !health.geminiConfigured ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      현재 서버에 <strong>GEMINI_API_KEY</strong>가 연결되어 있지 않습니다.
                      Secrets 설정 전에는 아래 데모 데이터로 화면 구성을 체험하실 수 있습니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLoadDemoAnalysis}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>데모 데이터로 예시 보기</span>
                  </button>
                </div>
              ) : null}

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  disabled={aiAnalyzeLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                >
                  {aiAnalyzeLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>AI 경쟁 구도 분석 중...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>AI 경쟁 분석 실행</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={aiAnalyzeLoading}
                  onClick={handleLoadDemoAnalysis}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                >
                  <PlayCircle className="h-3.5 w-3.5 text-slate-500" />
                  <span>데모 데이터로 예시 보기</span>
                </button>
              </div>
            </form>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 leading-relaxed space-y-1">
              <p className="font-semibold text-slate-800">분석 신뢰도 안내</p>
              <p>
                이 기능은 실시간 마켓 크롤링을 수행하지 않으며, 실제 확인되지 않은 검색량·판매량·시장점유율 수치를 생성하지 않습니다. 모든 AI 결과에는{' '}
                <strong>AI 추정 분석</strong> 표시가 적용됩니다.
              </p>
            </div>
          </section>

          {/* Right: Results / Loading / Empty / Error */}
          <section className="lg:col-span-8 space-y-5">
            {aiAnalyzeError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-2.5 text-sm text-red-900">
                  <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold">AI 경쟁 분석 요청 실패</div>
                    <p className="text-xs leading-relaxed text-red-800">{aiAnalyzeError}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-7">
                  <button
                    type="button"
                    onClick={runAiCompetitorAnalysis}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>다시 시도</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadDemoAnalysis}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-900 hover:bg-red-100 whitespace-nowrap"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    <span>데모 데이터로 보기</span>
                  </button>
                </div>
              </div>
            ) : null}

            {aiAnalyzeLoading ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex items-center gap-3">
                  <Loader2 className="h-5 w-5 text-blue-700 animate-spin shrink-0" />
                  <div className="text-xs text-blue-950">
                    <p className="font-bold">Gemini AI가 경쟁 구도 및 차별화 요소를 분석하고 있습니다</p>
                    <p className="text-blue-800 mt-0.5">
                      예상 경쟁업체 유형, 추정 가격대, 차별화 5가지, 추천 상품명·상세페이지 문구 5개를 생성 중입니다.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
                    >
                      <div className="h-4 w-1/2 rounded bg-slate-200" />
                      <div className="h-3 w-full rounded bg-slate-100" />
                      <div className="h-3 w-5/6 rounded bg-slate-100" />
                      <div className="h-3 w-2/3 rounded bg-slate-100" />
                    </div>
                  ))}
                </div>
              </div>
            ) : analysisResult ? (
              <div className="space-y-5">
                {/* Demo Banner if demo */}
                {analysisResult.dataSource === '샘플 데이터' ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-950">
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold">데모 데이터 모드 — 실제 AI 응답이 아닌 예시 분석입니다</p>
                      <p>
                        현재 화면의 경쟁 분석 항목은 기능 체험용 <strong>데모 데이터(샘플)</strong>입니다.
                        실제 상품 맞춤 분석은 <strong>AI 경쟁 분석 실행</strong> 버튼을 눌러 실행해 주세요.
                      </p>
                    </div>
                  </div>
                ) : null}

                {/* Reliability & Input vs AI Estimate Comparison Header Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                          <Sparkles className="h-3.5 w-3.5" />
                          AI 추정 분석
                        </span>
                        <DataTrustTag
                          source={analysisResult.dataSource}
                          verifiedAt={analysisResult.verifiedAt}
                        />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {analysisResult.productName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        실제 마켓 크롤링으로 확인된 데이터가 아니며, 검증되지 않은 검색량·판매량·시장점유율을 포함하지 않습니다.
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            formatAnalysisForClipboard(analysisResult),
                            'copy-all'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        {copiedKey === 'copy-all' ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="text-emerald-700">전체 복사됨</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>결과 전체 복사</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveAnalysisToVault}
                        disabled={savedToVault}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-emerald-700 whitespace-nowrap"
                      >
                        {savedToVault ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>보관함 저장됨</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3.5 w-3.5" />
                            <span>상품 보관함에 저장</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleMoveAnalysisToCalculator}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                      >
                        <Calculator className="h-3.5 w-3.5" />
                        <span>수익 계산기로 이동</span>
                      </button>
                    </div>
                  </div>

                  {savedToVault ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
                      <span>상품 보관함에 저장되었습니다. (초기 매입가는 참고 추정치이므로 필요 시 수정하세요)</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('vault')}
                        className="font-bold text-emerald-800 underline whitespace-nowrap"
                      >
                        상품 보관함에서 보기
                      </button>
                    </div>
                  ) : null}

                  {/* Distinction Strip: User Input vs AI Estimate */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 space-y-1">
                      <div className="font-bold text-emerald-900">
                        실제 사용자 입력 데이터
                      </div>
                      <div className="text-slate-700 leading-relaxed">
                        {analysisResult.platform} · {analysisResult.category} · 예상 판매가{' '}
                        <span className="font-mono-num font-bold text-slate-900">
                          {formatKRW(analysisResult.expectedPrice)}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-1">
                      <div className="font-bold text-blue-900">
                        AI 추정 분석 결과 (참고용)
                      </div>
                      <div className="text-slate-700 leading-relaxed">
                        추정 경쟁 가격대·진입 난이도·위험도·차별화 5요소·네이밍·상세페이지 문구
                      </div>
                    </div>
                  </div>
                </div>

                {/* Top KPI Cards: Price Range, Recommended Price, Market Difficulty, Competition Risk */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* 2. 경쟁 상품의 가격대 추정 */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <TrendingUp className="h-4 w-4 text-blue-600" />
                        <span>2. 경쟁 상품의 가격대 추정</span>
                      </div>
                      <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5">
                        AI 추정치
                      </span>
                    </div>
                    <div className="font-mono-num text-xl font-bold text-slate-900 pt-1">
                      {formatKRW(analysisResult.estimatedPriceRange.min)} ~{' '}
                      {formatKRW(analysisResult.estimatedPriceRange.max)}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {analysisResult.estimatedPriceRange.note}
                    </p>
                  </div>

                  {/* 7. 추천 판매가격 */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <Tag className="h-4 w-4 text-blue-600" />
                        <span>7. 추천 판매가격</span>
                      </div>
                      <span className="font-mono-num text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
                        예상가 대비{' '}
                        {analysisResult.recommendedPrice - analysisResult.expectedPrice >= 0
                          ? `+${formatKRW(
                              analysisResult.recommendedPrice - analysisResult.expectedPrice
                            )}`
                          : formatKRW(
                              analysisResult.recommendedPrice - analysisResult.expectedPrice
                            )}
                      </span>
                    </div>
                    <div className="font-mono-num text-xl font-bold text-blue-700 pt-1">
                      {formatKRW(analysisResult.recommendedPrice)}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {analysisResult.recommendedPriceReason}
                    </p>
                  </div>

                  {/* 5. 시장 진입 난이도 */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <Gauge className="h-4 w-4 text-slate-700" />
                        <span>5. 시장 진입 난이도</span>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-bold ${getRiskTone(
                          analysisResult.marketEntryDifficulty
                        )}`}
                      >
                        {analysisResult.marketEntryDifficulty} (AI 잠정)
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed pt-1">
                      {analysisResult.marketEntryReason}
                    </p>
                  </div>

                  {/* 10. 경쟁 위험도 */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <ShieldAlert className="h-4 w-4 text-slate-700" />
                        <span>10. 경쟁 위험도</span>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-bold ${getRiskTone(
                          analysisResult.competitionRisk
                        )}`}
                      >
                        {analysisResult.competitionRisk} (AI 잠정)
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed pt-1">
                      {analysisResult.competitionRiskReason}
                    </p>
                  </div>
                </div>

                {/* 1. 예상 주요 경쟁업체 유형 */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-blue-600" />
                      <h4 className="text-sm font-bold text-slate-900">
                        1. 예상 주요 경쟁업체 유형
                      </h4>
                    </div>
                    <span className="text-[11px] text-slate-500">AI 추정 분석</span>
                  </div>
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {analysisResult.expectedCompetitorTypes.map((item, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 leading-relaxed flex items-start gap-2"
                      >
                        <span className="font-mono-num font-bold text-blue-700 shrink-0">
                          0{idx + 1}
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 3. 경쟁 상품의 주요 장점 & 4. 경쟁 상품의 약점 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                      <ThumbsUp className="h-4 w-4 text-emerald-700" />
                      <h4 className="text-sm font-bold text-slate-900">
                        3. 경쟁 상품의 주요 장점
                      </h4>
                    </div>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {analysisResult.competitorStrengths.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-relaxed">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                      <ThumbsDown className="h-4 w-4 text-red-600" />
                      <h4 className="text-sm font-bold text-slate-900">
                        4. 경쟁 상품의 약점 (공략 포인트)
                      </h4>
                    </div>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {analysisResult.competitorWeaknesses.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-relaxed">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-red-500 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 6. 차별화할 수 있는 요소 5가지 */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-blue-600" />
                      <h4 className="text-sm font-bold text-slate-900">
                        6. 차별화할 수 있는 요소 5가지
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          analysisResult.differentiationFactors
                            .map((v, i) => `${i + 1}. ${v}`)
                            .join('\n'),
                          'copy-diff'
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-700 whitespace-nowrap"
                    >
                      {copiedKey === 'copy-diff' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="text-emerald-700">복사됨</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>5가지 복사</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {analysisResult.differentiationFactors.map((factor, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-800 flex items-start gap-2.5 leading-relaxed"
                      >
                        <span className="font-mono-num inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-white text-[11px] font-bold shrink-0">
                          {idx + 1}
                        </span>
                        <span>{factor}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 8. 추천 상품명 5개 & 9. 상세페이지 핵심 문구 5개 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* 8. 추천 상품명 5개 */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Tag className="h-4 w-4 text-blue-600" />
                        <h4 className="text-sm font-bold text-slate-900">
                          8. 추천 상품명 5개
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            analysisResult.recommendedProductNames
                              .map((v, i) => `${i + 1}. ${v}`)
                              .join('\n'),
                            'copy-names'
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-700 whitespace-nowrap"
                      >
                        {copiedKey === 'copy-names' ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="text-emerald-700">복사됨</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>전체 복사</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="space-y-2">
                      {analysisResult.recommendedProductNames.map((name, idx) => {
                        const key = `name-${idx}`;
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0 flex items-start gap-2 text-slate-800">
                              <span className="font-mono-num font-bold text-blue-700 shrink-0">
                                {idx + 1}.
                              </span>
                              <span className="leading-snug break-words">{name}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText(name, key)}
                              aria-label={`추천 상품명 ${idx + 1} 복사`}
                              className="rounded p-1 text-slate-400 hover:bg-white hover:text-blue-700 shrink-0"
                            >
                              {copiedKey === key ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 9. 상세페이지에 활용할 핵심 문구 5개 */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <MessageSquareQuote className="h-4 w-4 text-blue-600" />
                        <h4 className="text-sm font-bold text-slate-900">
                          9. 상세페이지 핵심 문구 5개
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            analysisResult.detailPageKeyPhrases
                              .map((v, i) => `${i + 1}. ${v}`)
                              .join('\n'),
                            'copy-phrases'
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-700 whitespace-nowrap"
                      >
                        {copiedKey === 'copy-phrases' ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="text-emerald-700">복사됨</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>전체 복사</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="space-y-2">
                      {analysisResult.detailPageKeyPhrases.map((phrase, idx) => {
                        const key = `phrase-${idx}`;
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0 flex items-start gap-2 text-slate-800">
                              <span className="font-mono-num font-bold text-blue-700 shrink-0">
                                {idx + 1}.
                              </span>
                              <span className="leading-snug break-words">{phrase}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText(phrase, key)}
                              aria-label={`상세페이지 문구 ${idx + 1} 복사`}
                              className="rounded p-1 text-slate-400 hover:bg-white hover:text-blue-700 shrink-0"
                            >
                              {copiedKey === key ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Empty Ready State */
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 sm:p-12 text-center space-y-4">
                <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h3 className="text-base font-bold text-slate-900">
                    상품 경쟁 구도와 차별화 전략을 AI로 분석해 보세요
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    왼쪽 폼에 <strong>분석할 상품명, 판매 플랫폼, 예상 판매가격, 카테고리, 내 상품의 특징</strong>을 입력하고 실행하면 예상 경쟁업체 유형, 추정 가격대, 차별화 5요소, 추천 상품명·상세페이지 문구 5개까지 한 번에 정리됩니다.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={runAiCompetitorAnalysis}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>입력값으로 바로 분석하기</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadDemoAnalysis}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <PlayCircle className="h-3.5 w-3.5 text-slate-500" />
                    <span>데모 데이터 먼저 보기</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Preserved Existing Manual Competitor Comparison Tab */
        <div className="space-y-6">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex items-start gap-3 text-xs text-blue-950">
            <Info className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
            <div className="space-y-1 leading-relaxed">
              <p className="font-semibold">외부 쇼핑몰 URL 자동 수집 안내 및 수동 입력 가이드</p>
              <p>
                스마트스토어·쿠팡 등 외부 커머스 URL은 보안·크롤링 차단 정책상 자동 스크래핑이 지원되지 않습니다.
                확인하신 <strong>실제 판매가, 배송비, 리뷰 수, 평점, 장단점</strong>을 아래 폼에 직접 입력해 주세요. 등록된 데이터는 <strong>실제 사용자 입력</strong>으로 구분 저장됩니다.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">1. 내 기준 상품 설정</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  보관함 상품을 불러오거나 비교 기준 가격을 입력하세요.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    보관함 상품 불러오기
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => handleSelectMyProduct(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="custom">직접 입력</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatKRW(p.sellingPrice)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">내 상품명</label>
                  <input
                    type="text"
                    value={myProductName}
                    onChange={(e) => setMyProductName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      내 판매가 (원)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={myPrice}
                      onChange={(e) => setMyPrice(Number(e.target.value))}
                      className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      고객 청구 배송비 (원)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={myShippingFee}
                      onChange={(e) => setMyShippingFee(Number(e.target.value))}
                      className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-slate-600">고객 실구매가 (판매가+배송비)</span>
                  <span className="font-mono-num font-bold text-slate-900">
                    {formatKRW(myTotalPrice)}
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">2. 경쟁 상품 등록 (수동 입력)</h3>
                <form onSubmit={handleAddCompetitor} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      경쟁 상품명 *
                    </label>
                    <input
                      type="text"
                      required
                      value={competitorName}
                      onChange={(e) => setCompetitorName(e.target.value)}
                      placeholder="예: C스토어 메탈 모니터 선반 40cm"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      상품 URL (참고 링크 저장용)
                    </label>
                    <input
                      type="url"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://smartstore.naver.com/..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">판매가(원)</label>
                      <input
                        type="number"
                        min={0}
                        value={price}
                        onChange={(e) => setPrice(Number(e.target.value))}
                        className="font-mono-num w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">배송비(원)</label>
                      <input
                        type="number"
                        min={0}
                        value={shippingFee}
                        onChange={(e) => setShippingFee(Number(e.target.value))}
                        className="font-mono-num w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">리뷰 수</label>
                      <input
                        type="number"
                        min={0}
                        value={reviewCount}
                        onChange={(e) => setReviewCount(Number(e.target.value))}
                        className="font-mono-num w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">평점(0~5)</label>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        step={0.1}
                        value={rating}
                        onChange={(e) => setRating(Number(e.target.value))}
                        className="font-mono-num w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      상품 특징·스펙 요약
                    </label>
                    <input
                      type="text"
                      value={features}
                      onChange={(e) => setFeatures(e.target.value)}
                      placeholder="예: 알루미늄 소재, 2단 구조, 블랙/화이트"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">강점</label>
                      <input
                        type="text"
                        value={strengths}
                        onChange={(e) => setStrengths(e.target.value)}
                        placeholder="예: 무료배송, 빠른 출고"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        리뷰 불만·약점
                      </label>
                      <input
                        type="text"
                        value={weaknesses}
                        onChange={(e) => setWeaknesses(e.target.value)}
                        placeholder="예: 미끄러짐, 마감 날카로움"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {formError ? (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {formError}
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                    <span>경쟁 상품 추가</span>
                  </button>
                </form>
              </div>
            </section>

            <section className="xl:col-span-7 space-y-6">
              {stats ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-xs text-slate-500">경쟁사 평균 실구매가</div>
                    <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">
                      {formatKRW(stats.avgTotalPrice)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-xs text-slate-500">평균 대비 내 가격 차</div>
                    <div
                      className={`font-mono-num text-lg font-bold mt-1 ${
                        stats.priceDiffFromAvg <= 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {stats.priceDiffFromAvg > 0 ? '+' : ''}
                      {formatKRW(stats.priceDiffFromAvg)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-xs text-slate-500">평균 리뷰 수</div>
                    <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">
                      {stats.avgReviews.toLocaleString('ko-KR')}개
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-xs text-slate-500">평균 평점</div>
                    <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">
                      {stats.avgRating.toFixed(2)} / 5.0
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      등록된 경쟁 상품 목록 ({competitors.length}건)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      실구매가(판매가+배송비) 기준으로 내 상품과의 가격 차이를 자동 계산합니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={aiLoading || competitors.length === 0}
                    onClick={handleRunAiCompetitorStrategy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>차별화 분석 중...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>AI 차별화 전략 제안</span>
                      </>
                    )}
                  </button>
                </div>

                {aiError ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{aiError}</span>
                  </div>
                ) : null}

                {competitors.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                    등록된 경쟁 상품이 없습니다. 왼쪽 폼에서 경쟁 상품을 추가해 보세요.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {competitors.map((comp) => {
                      const compTotal = comp.price + comp.shippingFee;
                      const diff = myTotalPrice - compTotal;
                      return (
                        <div key={comp.id} className="py-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-bold text-slate-900 truncate">
                                  {comp.competitorName}
                                </h4>
                                {comp.url ? (
                                  <a
                                    href={comp.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-slate-400 hover:text-blue-600 shrink-0"
                                    title="외부 참고 링크 열기"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                ) : null}
                              </div>
                              <DataTrustTag source={comp.dataSource} verifiedAt={comp.verifiedAt} />
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDelete(comp.id)}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 shrink-0"
                              aria-label={`${comp.competitorName} 삭제`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs">
                            <div>
                              <div className="text-slate-500">실구매가(가격+배송)</div>
                              <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                                {formatKRW(compTotal)}
                              </div>
                              <div className="font-mono-num text-[11px] text-slate-400">
                                ({formatKRW(comp.price)} + {formatKRW(comp.shippingFee)})
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">내 상품 대비 차이</div>
                              <div
                                className={`font-mono-num font-bold mt-0.5 ${
                                  diff <= 0 ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {diff > 0
                                  ? `+${formatKRW(diff)} 비쌈`
                                  : diff < 0
                                  ? `${formatKRW(Math.abs(diff))} 저렴`
                                  : '동일'}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">리뷰 수</div>
                              <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                                {comp.reviewCount.toLocaleString('ko-KR')}개
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">평점</div>
                              <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                                {comp.rating.toFixed(1)} / 5.0
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
                            <div>
                              <span className="font-semibold text-slate-800">특징: </span>
                              {comp.features}
                            </div>
                            <div>
                              <span className="font-semibold text-emerald-800">강점: </span>
                              {comp.strengths}
                            </div>
                            <div>
                              <span className="font-semibold text-red-700">약점: </span>
                              {comp.weaknesses}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {aiResult ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <h3 className="text-base font-bold text-slate-900">
                      AI 경쟁력 비교 및 차별화 제안
                    </h3>
                    <DataTrustTag source={aiResult.dataSource} verifiedAt={aiResult.verifiedAt} />
                  </div>
                  <div className="space-y-3 text-sm text-slate-700">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 mb-1">경쟁 구도 요약</h4>
                      <p className="leading-relaxed">{aiResult.summary}</p>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 mb-1">가격 포지셔닝 제안</h4>
                      <p className="leading-relaxed">{aiResult.pricePositioning}</p>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 mb-1">실행 가능한 차별화 전략</h4>
                      <ul className="list-disc pl-5 space-y-1">
                        {aiResult.differentiationStrategies.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 mb-1">주의사항</h4>
                      <ul className="list-disc pl-5 space-y-1 text-slate-600">
                        {aiResult.cautions.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : null}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
