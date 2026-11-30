import React, { useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
  Copy,
  Check,
  Loader2,
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  Calculator,
  RefreshCw,
  PlayCircle,
  ShieldAlert,
  Sparkles,
  Hash,
  FileText,
  Share2,
  Target,
  TrendingUp,
  Tag,
  CheckCircle2,
} from 'lucide-react';
import { DataTrustTag } from '../components/DataTrustTag';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import {
  ApiRequestError,
  apiService,
  type ServerHealthStatus,
} from '../services/apiService';
import type {
  MenuId,
  PlatformId,
  ProductRecord,
  ProfitInputs,
  SalesStrategyResult,
  SubscriptionPlan,
  UsageState,
} from '../types';
import {
  calculateProfitBreakdown,
  formatKRW,
  PLATFORM_FEE_PRESETS,
} from '../utils/profitEngine';

export interface StrategyDraftSeed {
  productName: string;
  category: string;
  platform: PlatformId;
  purchaseCost: number;
  sellingPrice: number;
  notes: string;
}

interface StrategyPageProps {
  products: ProductRecord[];
  seed: StrategyDraftSeed | null;
  usage: UsageState;
  activePlan: SubscriptionPlan;
  onConsumeAiQuota: (serverUsage?: UsageState) => boolean;
  onAttachStrategyToProduct: (productId: string, strategy: SalesStrategyResult) => void;
  onSaveProduct: (product: ProductRecord) => void;
  onSendToCalculator: (inputs: Partial<ProfitInputs>) => void;
  onNavigate: (menu: MenuId) => void;
  onRecordHistory: (title: string, summary: string, payload: unknown) => void;
}

const PLATFORM_OPTIONS = ['쿠팡', '네이버 스마트스토어', '기타'] as const;

function mapPlatformIdToLabel(platformId: PlatformId): string {
  if (platformId === 'coupang') return '쿠팡';
  if (platformId === 'smartstore') return '네이버 스마트스토어';
  return '기타';
}

function mapPlatformLabelToId(label: string): PlatformId {
  if (label.includes('쿠팡')) return 'coupang';
  if (label.includes('스마트스토어')) return 'smartstore';
  return 'custom';
}

function detectClientComplianceRisks(text: string): string[] {
  const warnings: string[] = [];
  if (/(최고|최상|1위|유일|압도적|완벽|100%|무조건|기적)/.test(text)) {
    warnings.push(
      "절대적·최상급 표현('최고', '1위', '100%', '완벽', '무조건' 등)이 포함되어 있을 경우 객관적 증빙 없이는 부당·과장 광고에 해당할 수 있으니 표현을 완화해 주세요."
    );
  }
  if (/(인증|KC|특허|식약처|친환경|항균|살균|무독성)/i.test(text)) {
    warnings.push(
      "인증·특허·항균·친환경 관련 표현은 실제 인증서·시험성적서를 보유한 경우에만 게시 가능하며, 미확인 시 반드시 삭제해야 합니다."
    );
  }
  if (/(치료|예방|개선|의학적|질병|통증 완화)/.test(text)) {
    warnings.push(
      '질병 치료·예방·의학적 효능 표현은 일반 상품 상세페이지에서 허위·과대 광고 제재 대상이 될 수 있으니 사용을 피하세요.'
    );
  }
  return warnings;
}

function buildDemoStrategy(input: {
  productName: string;
  category: string;
  platform: string;
  targetAudienceInput: string;
  purchaseCost: number;
  sellingPrice: number;
  productFeatures: string;
}): SalesStrategyResult {
  const now = new Date();
  const verifiedAt = new Date(now.getTime() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');

  const name = input.productName.trim() || '자석 부착형 모니터 상단 멀티 선반';
  const target =
    input.targetAudienceInput.trim() || '좁은 책상을 깔끔하게 정리하고 싶은 직장인·재택근무자·1인가구';
  const features =
    input.productFeatures.trim() || '설치가 간편하고 실생활 수납·정리 효율을 높이는 실용적인 구조';

  const productNames = [
    `${name} 실용 데스크 정리용 간편 설치 에디션`,
    `${input.category} 맞춤 ${name} 생활 수납 활용형`,
    `깔끔한 공간 정리 ${name} 데일리 패키지`,
    `${target.split(',')[0].slice(0, 10)} 추천 ${name} 올인원 구성`,
    `미니멀 디자인 ${name} 실속형 세트`,
  ];

  const detailPageTitles = [
    `복잡한 준비 없이 바로 쓰는 ${name}, 일상의 번거로움을 줄여보세요`,
    `왜 많은 분들이 일반 제품 대신 ${name} 구성을 선택할까요?`,
    `사용 환경에 맞춘 디테일 설계 — ${name} 구매 전 핵심 체크포인트`,
  ];

  const productDescription = [
    `매일 사용하는 공간이 어수선하거나 작은 소품 정리가 번거로우셨나요?`,
    `${name}은(는) 사용자가 입력하신 강점(${features})을 중심으로 실사용 편의성을 높여 제작된 ${input.category} 아이템입니다.`,
    `복잡한 설치 과정 없이 일상에 자연스럽게 어우러지며, 필요한 순간 손쉽게 꺼내 활용할 수 있도록 실용적인 디테일을 담았습니다.`,
    `※ 실제 판매 전 소재·규격·호환 사이즈와 주의사항을 공급처 실물 기준으로 한 번 더 확인해 상세페이지에 표기해 주세요.`,
  ].join('\n\n');

  const coreAdvantages = [
    `실사용 불편을 줄이는 핵심 강점 반영 (${features.slice(0, 45)})`,
    '별도 복잡한 도구 없이 직관적으로 활용 가능한 사용 방식',
    '일상 공간과 자연스럽게 어울리는 단정하고 깔끔한 디자인',
    `${target}의 실제 사용 동선을 고려한 합리적 크기와 구성`,
    `${formatKRW(input.sellingPrice)} 가격대에서 부담 없이 시도할 수 있는 실속 포지션`,
  ];

  const adCopies = [
    {
      channel: '네이버 검색광고',
      headline: `${name} 간편 사용 실용 구성`,
      body: `${features.slice(0, 42)} — ${input.platform}에서 부담 없는 가격으로 만나보세요.`,
    },
    {
      channel: '메타(인스타·페이스북) 피드',
      headline: `어지러운 공간 정리, ${name} 하나로 가볍게 시작`,
      body: `${target}을 위해 준비한 실용적인 생활 아이템. 구매 전 규격 안내까지 꼼꼼하게 확인하세요.`,
    },
    {
      channel: '쿠팡 스폰서 광고',
      headline: `실속 있는 선택 ${name} 데일리 에디션`,
      body: `매일 손이 가는 편리한 사용감과 깔끔한 마감을 직접 경험해 보세요.`,
    },
    {
      channel: '카카오 모먼트 배너',
      headline: `작은 정리 습관이 바꾸는 공간의 여유`,
      body: `복잡한 설치 없이 바로 활용 가능한 ${name}, 오늘의 공간 정리에 추천합니다.`,
    },
    {
      channel: '리타게팅 카드 광고',
      headline: `장바구니에 담아두신 ${name}, 구성 확인하셨나요?`,
      body: `단품부터 실속 세트까지 필요한 옵션만 골라 합리적으로 준비해 보세요.`,
    },
  ];

  const snsPosts = [
    {
      channel: '인스타그램 피드',
      text: `책상 위나 집 안이 자꾸 어수선해진다면 작은 수납 동선부터 바꿔보세요.\n이번에 소개하는 '${name}'은 ${features.slice(0, 50)} 점이 특징이에요.\n억지스러운 꾸밈 없이 깔끔하게 정돈되는 느낌을 원하신다면 프로필 링크에서 규격을 확인해 보세요.`,
    },
    {
      channel: '유튜브 쇼츠 / 릴스 대본',
      text: `[0~3초] 매일 쓰는데 자꾸 굴러다니던 소품, 이렇게 정리해 봤습니다.\n[3~10초] '${name}'을(를) 간단히 거치하고 실제로 자주 쓰는 물건을 올려두는 모습.\n[10~20초] 복잡한 과정 없이 바로 쓸 수 있어 ${target}에게 실용적인 아이템입니다.`,
    },
    {
      channel: '스레드 / X 짧은 공유글',
      text: `요즘 정리 아이템 고를 때 가장 먼저 보는 건 '실제로 매일 손이 가느냐'인데, ${name}은(는) 구조가 단순해서 부담 없이 쓰기 좋네요. 필요하신 분들은 사이즈 체크 후 참고해 보세요.`,
    },
  ];

  const blogDraft = {
    title: `${name} 구매 전 꼭 살펴볼 선택 기준과 실사용 활용 팁`,
    body: [
      `1. 왜 ${name}이(가) 필요할까요?`,
      `${target}이라면 한 번쯤 생활 공간이나 작업 공간을 더 깔끔하게 정리하고 싶다는 생각을 해보셨을 겁니다. 시중에 비슷한 제품이 많지만, 실제로 오래 쓰려면 내 환경에 맞는 크기와 사용 편의성을 먼저 확인하는 것이 중요합니다.`,
      ``,
      `2. 주목할 실용 포인트`,
      `이번 구성의 핵심은 '${features}'입니다. 화려한 기능보다 매일 사용하는 과정에서 느끼는 작은 불편을 줄이는 데 초점을 맞췄기 때문에 처음 사용하시는 분들도 부담 없이 적용할 수 있습니다.`,
      ``,
      `3. 구매 전 체크리스트`,
      `설치할 위치의 가로·세로 규격과 하중 조건, 배송 및 교환 안내를 먼저 확인하시면 만족스러운 선택에 도움이 됩니다. (본 글은 AI 데모 초안이므로 실제 실물 사진과 측정 치수를 추가해 발행하세요.)`,
    ].join('\n'),
  };

  const cleanKeyword = name.replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 12) || '생활용품';
  const cleanCat = input.category.replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 10) || '홈리빙';
  const hashtags = [
    `#${cleanKeyword}`,
    `#${cleanCat}`,
    '#생활꿀템',
    '#정리수납',
    '#실용템추천',
    '#가성비아이템',
    '#집꾸미기소품',
    '#일상정리',
    '#스마트스토어',
    '#데스크셋업',
  ];

  const recommendedSalesStrategies = [
    {
      title: '1+1 · 세트 옵션으로 배송비 부담 희석 및 객단가 상승',
      action: `${formatKRW(input.sellingPrice)} 단품 외에 2개 묶음 또는 소형 보조품 결합 옵션을 함께 구성해 배송비 비중을 낮추세요.`,
      expectedFocus: '평균 주문금액(AOV) 개선 및 저가 단품과의 단순 가격 비교 회피',
    },
    {
      title: '상세페이지 상단 3초 영역에 규격·호환 표 배치',
      action: '고객이 가장 많이 망설이는 사이즈·호환 여부·설치 조건을 첫 화면 요약 이미지로 명확히 안내해 반품 문의를 줄이세요.',
      expectedFocus: '구매 망설임 감소 및 단순 변심/사이즈 오차 반품률 관리',
    },
    {
      title: '초기 소량 테스트 후 실사용 포토 리뷰 확보 집중',
      action: '초도 물량 소량 입고 후 사용 팁 미니 안내서를 동봉해 자연스러운 실사용 후기 사진을 확보하고, 반응이 좋은 키워드에 광고를 집중하세요.',
      expectedFocus: '초기 재고 리스크 최소화 및 전환율 데이터 실측 검증',
    },
  ];

  const complianceWarnings = [
    ...detectClientComplianceRisks(`${features} ${name}`),
    '현재 화면은 데모 모드 예시 문구이며, 실제 판매 시에는 공급처에서 확인된 재질·규격·인증 정보만 상세페이지에 기재해야 합니다.',
    "'최고', '1위', '100% 만족', '완벽 해결' 등 객관적 근거가 없는 최상급·단정적 표현은 표시광고법상 과장 광고로 간주될 수 있으니 주의하세요.",
  ];

  return {
    productName: name,
    category: input.category,
    platform: input.platform,
    purchaseCost: input.purchaseCost,
    sellingPrice: input.sellingPrice,
    targetAudienceInput: target,
    productFeatures: features,
    positioning: `${input.platform} 내 ${target}을 겨냥한 실용 중심 가성비 포지션`,
    targetAudience: `핵심 구매층은 '${target}'입니다. 복잡한 기능보다 즉시 체감되는 편리함과 깔끔한 사용감을 중요하게 여기며, 구매 전 내 공간·기기에 호환되는지 꼼꼼히 확인하는 성향이 강합니다.`,
    productNames,
    detailPageTitles,
    productDescription,
    coreAdvantages,
    adCopies,
    snsPosts,
    blogDraft,
    hashtags,
    recommendedSalesStrategies,
    complianceWarnings: Array.from(new Set(complianceWarnings)),
    dataSource: '샘플 데이터',
    verifiedAt,
  };
}

function formatFullStrategyForClipboard(s: SalesStrategyResult): string {
  return [
    `[SellMate AI 판매 전략 리포트]`,
    `구분: ${s.dataSource === '샘플 데이터' ? '데모 데이터 (예시)' : 'AI 생성 마케팅 초안 (참고용)'} · 생성시각 ${s.verifiedAt}`,
    ``,
    `■ 입력 기준 정보`,
    `- 상품명: ${s.productName}`,
    `- 카테고리: ${s.category || '-'} / 플랫폼: ${s.platform || '-'}`,
    `- 매입가: ${formatKRW(s.purchaseCost || 0)} / 희망 판매가: ${formatKRW(s.sellingPrice || 0)}`,
    ``,
    `1. 검색 최적화 상품명 5개`,
    ...(s.productNames ?? []).map((v, i) => `  ${i + 1}. ${v}`),
    ``,
    `2. 상품 상세페이지 제목 3개`,
    ...(s.detailPageTitles ?? []).map((v, i) => `  ${i + 1}. ${v}`),
    ``,
    `3. 상세페이지 소개 문구`,
    s.productDescription,
    ``,
    `4. 상품의 핵심 장점 5개`,
    ...(s.coreAdvantages ?? []).map((v, i) => `  ${i + 1}. ${v}`),
    ``,
    `5. 구매를 유도하는 광고 문구 5개`,
    ...(s.adCopies ?? []).map((ad, i) => `  ${i + 1}. [${ad.channel}] ${ad.headline} - ${ad.body}`),
    ``,
    `6. SNS 홍보 문구 3개`,
    ...(s.snsPosts ?? []).map((post, i) => `  ${i + 1}. [${post.channel}]\n  ${post.text}`),
    ``,
    `7. 블로그 홍보 글 초안`,
    `제목: ${s.blogDraft?.title || ''}`,
    s.blogDraft?.body || '',
    ``,
    `8. 추천 해시태그 10개`,
    (s.hashtags ?? []).join(' '),
    ``,
    `9. 타깃 고객층 분석`,
    s.targetAudience,
    ``,
    `10. 추천 판매 전략 3가지`,
    ...(s.recommendedSalesStrategies ?? []).map(
      (st, i) => `  ${i + 1}. ${st.title}\n     실행: ${st.action}\n     기대효과/초점: ${st.expectedFocus}`
    ),
    ``,
    `※ 과장·허위·오인 광고 주의사항`,
    ...(s.complianceWarnings ?? []).map((w) => `  - ${w}`),
  ].join('\n');
}

export const StrategyPage: React.FC<StrategyPageProps> = ({
  products,
  seed,
  usage,
  activePlan,
  onConsumeAiQuota,
  onAttachStrategyToProduct,
  onSaveProduct,
  onSendToCalculator,
  onNavigate,
  onRecordHistory,
}) => {
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || 'custom');
  const [productName, setProductName] = useState(
    seed?.productName || products[0]?.name || '자석 부착형 모니터 상단 멀티 선반'
  );
  const [category, setCategory] = useState(
    seed?.category || products[0]?.category || PRODUCT_CATEGORIES[0]
  );
  const [useCustomCategory, setUseCustomCategory] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [platform, setPlatform] = useState<string>(
    seed ? mapPlatformIdToLabel(seed.platform) : products[0] ? mapPlatformIdToLabel(products[0].platform) : '쿠팡'
  );
  const [targetAudienceInput, setTargetAudienceInput] = useState(
    '재택근무 직장인, 1인가구 데스크테리어 입문자'
  );
  const [purchaseCost, setPurchaseCost] = useState<number>(
    seed?.purchaseCost ?? products[0]?.purchaseCost ?? 7800
  );
  const [sellingPrice, setSellingPrice] = useState<number>(
    seed?.sellingPrice ?? products[0]?.sellingPrice ?? 22900
  );
  const [productFeatures, setProductFeatures] = useState(
    seed?.notes ||
      (products[0]?.notes && !products[0].notes.startsWith('샘플 상품')
        ? products[0].notes
        : '무타공 자석+클립 이중 고정, 케이블 정리 트레이 기본 포함, 미끄럼 방지 실리콘 패드 마감')
  );

  const [health, setHealth] = useState<ServerHealthStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<SalesStrategyResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    apiService
      .checkHealth()
      .then((h) => setHealth(h))
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    if (seed) {
      setSelectedProductId('custom');
      setProductName(seed.productName);
      if (PRODUCT_CATEGORIES.includes(seed.category)) {
        setUseCustomCategory(false);
        setCategory(seed.category);
      } else {
        setUseCustomCategory(true);
        setCustomCategory(seed.category);
      }
      setPlatform(mapPlatformIdToLabel(seed.platform));
      setPurchaseCost(seed.purchaseCost);
      setSellingPrice(seed.sellingPrice);
      setProductFeatures(seed.notes);
    }
  }, [seed]);

  const effectiveCategory = useCustomCategory
    ? customCategory.trim() || PRODUCT_CATEGORIES[0]
    : category;

  const remainingQuota = Math.max(0, activePlan.aiMonthlyLimit - usage.aiAnalysisCount);

  const handleSelectVaultProduct = (id: string) => {
    setSelectedProductId(id);
    setSavedNotice(null);
    const found = products.find((p) => p.id === id);
    if (found) {
      setProductName(found.name);
      if (PRODUCT_CATEGORIES.includes(found.category)) {
        setUseCustomCategory(false);
        setCategory(found.category);
      } else {
        setUseCustomCategory(true);
        setCustomCategory(found.category);
      }
      setPlatform(mapPlatformIdToLabel(found.platform));
      setPurchaseCost(found.purchaseCost);
      setSellingPrice(found.sellingPrice);
      setProductFeatures(found.notes || '');
      if (found.savedStrategy) {
        setStrategy(found.savedStrategy);
      }
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedKey(key);
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 2000);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const runGeneration = async () => {
    setError(null);
    setSavedNotice(null);

    if (!productName.trim()) {
      setError('전략을 생성할 상품명을 입력해 주세요.');
      return;
    }
    if (remainingQuota <= 0) {
      setError(
        `이번 달 ${activePlan.name} 요금제 AI 분석 한도(${activePlan.aiMonthlyLimit}회)를 모두 사용했습니다. 요금제 페이지에서 한도를 확인하거나 아래 데모 모드를 이용해 주세요.`
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiService.generateStrategy({
        productName: productName.trim(),
        category: effectiveCategory,
        platform,
        targetAudienceInput: targetAudienceInput.trim(),
        purchaseCost: Math.max(0, Math.round(purchaseCost)),
        sellingPrice: Math.max(0, Math.round(sellingPrice)),
        productFeatures: productFeatures.trim(),
      });

      onConsumeAiQuota(res.usage);
      setStrategy(res.strategy);
      onRecordHistory(
        `AI 판매 전략: ${productName.trim()}`,
        `${platform} · 상품명 5종 / 상세페이지 / 광고·SNS·블로그 / 판매 전략 3종 생성`,
        res.strategy
      );

      if (selectedProductId !== 'custom') {
        onAttachStrategyToProduct(selectedProductId, res.strategy);
        setSavedNotice('선택한 상품 보관함 항목에 생성된 판매 전략이 자동 저장되었습니다.');
      }
    } catch (err) {
      if (err instanceof ApiRequestError && err.usage) {
        onConsumeAiQuota(err.usage);
      }
      setError(err instanceof Error ? err.message : 'AI 판매 전략 생성 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadDemoStrategy = () => {
    setError(null);
    setSavedNotice(null);
    const demo = buildDemoStrategy({
      productName,
      category: effectiveCategory,
      platform,
      targetAudienceInput,
      purchaseCost,
      sellingPrice,
      productFeatures,
    });
    setStrategy(demo);
  };

  const handleSaveStrategyAndLinkVault = () => {
    if (!strategy) return;

    if (selectedProductId !== 'custom' && products.some((p) => p.id === selectedProductId)) {
      onAttachStrategyToProduct(selectedProductId, strategy);
      setSavedNotice('기존 상품 보관함 항목에 최신 AI 판매 전략을 저장했습니다.');
      return;
    }

    const platformId = mapPlatformLabelToId(strategy.platform || platform);
    const preset = PLATFORM_FEE_PRESETS[platformId];
    const cost = Math.max(0, Math.round(strategy.purchaseCost ?? purchaseCost));
    const price = Math.max(0, Math.round(strategy.sellingPrice ?? sellingPrice));
    const breakdown = calculateProfitBreakdown({
      productName: strategy.productName,
      platform: platformId,
      purchaseCost: cost,
      sellingPrice: price,
      platformFeeRate: preset.platformFeeRate,
      paymentFeeRate: preset.paymentFeeRate,
      includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
      shippingFee: 3000,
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

    const newId = `strat-prod-${Date.now().toString(36)}`;
    const nowIso = new Date().toISOString();
    const record: ProductRecord = {
      id: newId,
      name: strategy.productName,
      category: strategy.category || effectiveCategory,
      platform: platformId,
      purchaseCost: cost,
      sellingPrice: price,
      platformFeeRate: preset.platformFeeRate,
      paymentFeeRate: preset.paymentFeeRate,
      includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
      shippingFee: 3000,
      packagingFee: 500,
      adCost: 1500,
      returnReserve: breakdown.returnCostAmount,
      otherCost: 0,
      vatMode: 'general',
      netProfit: breakdown.netProfit,
      netMarginRate: breakdown.netMarginRate,
      initialStockUnits: 30,
      initialInvestment: cost * 30,
      competitionRisk: '보통',
      shippingBurden: '보통',
      returnRisk: '낮음',
      favorite: false,
      notes: strategy.productFeatures || productFeatures || 'AI 판매 전략에서 저장됨',
      dataSource: strategy.dataSource === '샘플 데이터' ? '샘플 데이터' : '실제 사용자 입력',
      verifiedAt: strategy.verifiedAt,
      createdAt: nowIso,
      updatedAt: nowIso,
      savedStrategy: strategy,
    };

    onSaveProduct(record);
    setSelectedProductId(newId);
    setSavedNotice('상품과 AI 판매 전략을 상품 보관함에 함께 저장했습니다.');
  };

  const handleMoveToCalculator = () => {
    const platformId = mapPlatformLabelToId(strategy?.platform || platform);
    const preset = PLATFORM_FEE_PRESETS[platformId];
    onSendToCalculator({
      productName: strategy?.productName || productName,
      platform: platformId,
      purchaseCost: strategy?.purchaseCost ?? purchaseCost,
      sellingPrice: strategy?.sellingPrice ?? sellingPrice,
      platformFeeRate: preset.platformFeeRate,
      paymentFeeRate: preset.paymentFeeRate,
      includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
    });
  };

  const mergedWarnings = useMemo(() => {
    if (!strategy) return [];
    const clientDetected = detectClientComplianceRisks(
      [
        productFeatures,
        ...(strategy.productNames ?? []),
        ...(strategy.detailPageTitles ?? []),
        strategy.productDescription,
        ...(strategy.coreAdvantages ?? []),
        ...(strategy.adCopies ?? []).map((a) => `${a.headline} ${a.body}`),
        ...(strategy.snsPosts ?? []).map((s) => s.text),
        strategy.blogDraft?.title || '',
        strategy.blogDraft?.body || '',
      ].join(' ')
    );
    return Array.from(
      new Set([
        ...(strategy.complianceWarnings ?? []),
        ...clientDetected,
        'AI가 생성한 모든 문구는 초안이므로 확인되지 않은 인증·시험성적·원산지·성능 수치는 임의로 추가하거나 그대로 게시하지 마세요.',
      ])
    );
  }, [strategy, productFeatures]);

  return (
    <div className="space-y-6">
      {/* Input Form Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">AI 판매 전략 생성기</h2>
              <span className="text-xs text-slate-300">|</span>
              <span
                className={`text-xs font-semibold ${
                  health?.geminiConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {health === null
                  ? 'API 상태 확인 중'
                  : health.geminiConfigured
                  ? `Gemini API 연결됨 (${health.model})`
                  : 'Gemini API 미연결 (데모 모드 지원)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              상품 정보 7가지를 입력하면 검색 상품명·상세페이지·광고·SNS·블로그·해시태그·타깃 분석·판매 전략 3가지를 한 번에 생성합니다.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
            <span>
              남은 AI 횟수{' '}
              <strong className="font-mono-num text-blue-700">
                {remainingQuota}/{activePlan.aiMonthlyLimit}회
              </strong>
            </span>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runGeneration();
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-4"
        >
          {/* Vault Quick Link */}
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              상품 보관함 연동 선택
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => handleSelectVaultProduct(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
            >
              <option value="custom">직접 새 상품 입력</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatKRW(p.sellingPrice)})
                </option>
              ))}
            </select>
          </div>

          {/* 상품명 */}
          <div className="md:col-span-5">
            <label htmlFor="strat-product-name" className="block text-xs font-semibold text-slate-700 mb-1">
              상품명 *
            </label>
            <input
              id="strat-product-name"
              type="text"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="전략을 생성할 상품명"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* 판매 플랫폼 */}
          <div className="md:col-span-3">
            <label htmlFor="strat-platform" className="block text-xs font-semibold text-slate-700 mb-1">
              판매 플랫폼 *
            </label>
            <select
              id="strat-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {PLATFORM_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {/* 상품 카테고리 */}
          <div className="md:col-span-3">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="strat-category" className="block text-xs font-semibold text-slate-700">
                상품 카테고리 *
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
                id="strat-category"
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="예: 홈카페용품"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            ) : (
              <select
                id="strat-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 목표 고객층 */}
          <div className="md:col-span-5">
            <label htmlFor="strat-target" className="block text-xs font-semibold text-slate-700 mb-1">
              목표 고객층
            </label>
            <input
              id="strat-target"
              type="text"
              value={targetAudienceInput}
              onChange={(e) => setTargetAudienceInput(e.target.value)}
              placeholder="예: 2030 1인가구, 재택근무 직장인, 반려견 보호자"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          {/* 상품 매입가 */}
          <div className="md:col-span-2">
            <label htmlFor="strat-cost" className="block text-xs font-semibold text-slate-700 mb-1">
              상품 매입가 (원)
            </label>
            <input
              id="strat-cost"
              type="number"
              min={0}
              step={100}
              value={purchaseCost}
              onChange={(e) => setPurchaseCost(Number(e.target.value))}
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          {/* 희망 판매가격 */}
          <div className="md:col-span-2">
            <label htmlFor="strat-price" className="block text-xs font-semibold text-slate-700 mb-1">
              희망 판매가격 (원)
            </label>
            <input
              id="strat-price"
              type="number"
              min={0}
              step={100}
              value={sellingPrice}
              onChange={(e) => setSellingPrice(Number(e.target.value))}
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          {/* 상품의 특징 및 장점 */}
          <div className="md:col-span-12">
            <label htmlFor="strat-features" className="block text-xs font-semibold text-slate-700 mb-1">
              상품의 특징 및 장점 (실제 확인된 스펙 위주 입력)
            </label>
            <textarea
              id="strat-features"
              rows={3}
              value={productFeatures}
              onChange={(e) => setProductFeatures(e.target.value)}
              placeholder="예: 무타공 자석 고정 방식, 케이블 정리 트레이 기본 포함, 미끄럼 방지 패드 적용 (확인되지 않은 인증·효능은 입력하지 마세요)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm resize-y"
            />
          </div>

          {/* Submit Row */}
          <div className="md:col-span-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <DataTrustTag source="실제 사용자 입력" />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={handleLoadDemoStrategy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
              >
                <PlayCircle className="h-4 w-4 text-slate-500" />
                <span>데모 모드로 예시 보기</span>
              </button>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>판매 전략 생성 중...</span>
                  </>
                ) : (
                  <>
                    <Megaphone className="h-4 w-4" />
                    <span>AI 판매 전략 생성</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Error Box */}
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-2.5 text-xs text-red-900">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">AI 판매 전략 생성 오류</p>
                <p className="leading-relaxed text-red-800">{error}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <button
                type="button"
                onClick={runGeneration}
                className="inline-flex items-center gap-1.5 rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>다시 시도</span>
              </button>
              <button
                type="button"
                onClick={handleLoadDemoStrategy}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-100 whitespace-nowrap"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span>데모 데이터로 예시 보기</span>
              </button>
            </div>
          </div>
        ) : null}

        {/* Saved Notice */}
        {savedNotice ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <BookmarkCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{savedNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('vault')}
              className="font-bold text-emerald-800 underline whitespace-nowrap"
            >
              상품 보관함에서 보기
            </button>
          </div>
        ) : null}
      </section>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex items-center gap-3">
            <Loader2 className="h-5 w-5 text-blue-700 animate-spin shrink-0" />
            <div className="text-xs text-blue-950">
              <p className="font-bold">Gemini AI가 10가지 판매 전략과 채널별 카피를 작성 중입니다</p>
              <p className="text-blue-800 mt-0.5">
                과장·허위 광고 표현을 점검하며 상품명, 상세페이지, 광고·SNS·블로그 초안을 생성하고 있습니다.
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
      ) : null}

      {/* Generated Strategy Output */}
      {!loading && strategy ? (
        <div className="space-y-6">
          {/* Demo Mode Banner */}
          {strategy.dataSource === '샘플 데이터' ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">데모 모드 결과 표시 중 — 실제 Gemini AI 호출 결과가 아닙니다</p>
                  <p className="mt-0.5">
                    아래 문구는 기능 체험용 샘플 예시입니다. 실제 상품 맞춤 전략은 <strong>AI 판매 전략 생성</strong> 버튼을 눌러 실행해 주세요.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={runGeneration}
                className="font-bold text-amber-900 underline whitespace-nowrap"
              >
                실제 AI로 생성하기
              </button>
            </div>
          ) : null}

          {/* Header Action Toolbar & User Data vs AI Output Distinction */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI 생성 마케팅 문구 (초안)
                  </span>
                  <DataTrustTag source={strategy.dataSource} verifiedAt={strategy.verifiedAt} />
                </div>
                <h3 className="text-lg font-bold text-slate-900">{strategy.productName}</h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(formatFullStrategyForClipboard(strategy), 'copy-all')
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
                      <span>전체 결과 복사</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleSaveStrategyAndLinkVault}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>결과 저장 (보관함 연동)</span>
                </button>

                <button
                  type="button"
                  onClick={handleMoveToCalculator}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>수익 계산기로 이동</span>
                </button>

                <button
                  type="button"
                  onClick={runGeneration}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>다시 생성하기</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 space-y-1">
                <div className="font-bold text-emerald-900">실제 사용자 입력 데이터</div>
                <p className="text-slate-700 leading-relaxed">
                  {strategy.platform || platform} · {strategy.category || effectiveCategory} · 매입가{' '}
                  <span className="font-mono-num font-bold text-slate-900">
                    {formatKRW(strategy.purchaseCost ?? purchaseCost)}
                  </span>{' '}
                  / 희망가{' '}
                  <span className="font-mono-num font-bold text-slate-900">
                    {formatKRW(strategy.sellingPrice ?? sellingPrice)}
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-1">
                <div className="font-bold text-blue-900">AI 생성 문구 (참고 초안)</div>
                <p className="text-slate-700 leading-relaxed">
                  검색 상품명·상세페이지 제목·소개문·광고/SNS/블로그 카피는 AI 초안이며, 실제 인증·효능·수치는 포함되지 않습니다.
                </p>
              </div>
            </div>
          </section>

          {/* Exaggerated / False Advertising Warning Card */}
          <section className="rounded-xl border border-amber-300 bg-amber-50/70 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
              <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0" />
              <span>과장·허위·오인 광고 주의 및 사실 확인 체크리스트</span>
            </div>
            <ul className="space-y-1.5 text-xs text-amber-950 leading-relaxed">
              {mergedWarnings.map((warn, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono-num font-bold text-amber-700 shrink-0">•</span>
                  <span>{warn}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* 1. 검색 최적화 상품명 5개 & 2. 상품 상세페이지 제목 3개 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-blue-600" />
                  <h4 className="text-sm font-bold text-slate-900">1. 검색 최적화 상품명 5개</h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      (strategy.productNames ?? []).map((v, i) => `${i + 1}. ${v}`).join('\n'),
                      'sec-names'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedKey === 'sec-names' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>5개 복사</span>
                    </>
                  )}
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {(strategy.productNames ?? []).map((name, idx) => (
                  <li key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <span className="text-slate-800 leading-snug">
                      <span className="font-mono-num text-xs font-bold text-blue-700 mr-2">
                        0{idx + 1}.
                      </span>
                      {name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(name, `name-${idx}`)}
                      aria-label={`상품명 ${idx + 1} 복사`}
                      className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 shrink-0"
                    >
                      {copiedKey === `name-${idx}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-blue-600" />
                  <h4 className="text-sm font-bold text-slate-900">2. 상품 상세페이지 제목 3개</h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      (strategy.detailPageTitles ?? [])
                        .map((v, i) => `${i + 1}. ${v}`)
                        .join('\n'),
                      'sec-titles'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedKey === 'sec-titles' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>3개 복사</span>
                    </>
                  )}
                </button>
              </div>
              <div className="space-y-2.5">
                {(strategy.detailPageTitles ?? []).map((title, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="text-slate-800 leading-snug">
                      <span className="font-mono-num text-xs font-bold text-blue-700 mr-2">
                        0{idx + 1}.
                      </span>
                      {title}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(title, `title-${idx}`)}
                      aria-label={`상세페이지 제목 ${idx + 1} 복사`}
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100 shrink-0"
                    >
                      {copiedKey === `title-${idx}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 3. 상세페이지 소개 문구 & 4. 상품의 핵심 장점 5개 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <h4 className="text-sm font-bold text-slate-900">3. 상세페이지 소개 문구</h4>
                <button
                  type="button"
                  onClick={() => handleCopy(strategy.productDescription, 'sec-desc')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedKey === 'sec-desc' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>문구 복사</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {strategy.productDescription}
              </p>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  <h4 className="text-sm font-bold text-slate-900">4. 상품의 핵심 장점 5개</h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      (strategy.coreAdvantages ?? []).map((v, i) => `${i + 1}. ${v}`).join('\n'),
                      'sec-adv'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedKey === 'sec-adv' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>5개 복사</span>
                    </>
                  )}
                </button>
              </div>
              <div className="space-y-2">
                {(strategy.coreAdvantages ?? []).map((adv, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 flex items-start gap-2.5 leading-relaxed"
                  >
                    <span className="font-mono-num inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-white text-[11px] font-bold shrink-0">
                      {idx + 1}
                    </span>
                    <span>{adv}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 5. 구매를 유도하는 광고 문구 5개 */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-blue-600" />
                <h4 className="text-sm font-bold text-slate-900">5. 구매를 유도하는 광고 문구 5개</h4>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    (strategy.adCopies ?? [])
                      .map((ad, i) => `${i + 1}. [${ad.channel}] ${ad.headline}\n${ad.body}`)
                      .join('\n\n'),
                    'sec-ads'
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedKey === 'sec-ads' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>5개 복사</span>
                  </>
                )}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(strategy.adCopies ?? []).map((ad, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-1.5 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-700">{ad.channel}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(`${ad.headline}\n${ad.body}`, `ad-${idx}`)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
                      >
                        {copiedKey === `ad-${idx}` ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="text-emerald-700">복사됨</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>복사</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{ad.headline}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{ad.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 6. SNS 홍보 문구 3개 & 7. 블로그 홍보 글 초안 1개 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Share2 className="h-4 w-4 text-blue-600" />
                  <h4 className="text-sm font-bold text-slate-900">6. SNS 홍보 문구 3개</h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      (strategy.snsPosts ?? [])
                        .map((p, i) => `${i + 1}. [${p.channel}]\n${p.text}`)
                        .join('\n\n'),
                      'sec-sns'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedKey === 'sec-sns' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>3개 복사</span>
                    </>
                  )}
                </button>
              </div>
              <div className="space-y-3">
                {(strategy.snsPosts ?? []).map((post, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-700">{post.channel}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(post.text, `sns-${idx}`)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
                      >
                        {copiedKey === `sns-${idx}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {post.text}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-blue-600" />
                  <h4 className="text-sm font-bold text-slate-900">7. 블로그 홍보 글 초안 1개</h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      `${strategy.blogDraft?.title || ''}\n\n${strategy.blogDraft?.body || ''}`,
                      'sec-blog'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedKey === 'sec-blog' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>블로그 초안 복사</span>
                    </>
                  )}
                </button>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="text-sm font-bold text-slate-900">
                  {strategy.blogDraft?.title || `${strategy.productName} 리뷰 및 활용 가이드`}
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {strategy.blogDraft?.body || ''}
                </p>
              </div>
            </section>
          </div>

          {/* 8. 추천 해시태그 10개 & 9. 타깃 고객층 분석 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-blue-600" />
                  <h4 className="text-sm font-bold text-slate-900">8. 추천 해시태그 10개</h4>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy((strategy.hashtags ?? []).join(' '), 'sec-tags')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedKey === 'sec-tags' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>해시태그 복사</span>
                    </>
                  )}
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {(strategy.hashtags ?? []).map((tag, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleCopy(tag, `tag-${idx}`)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50"
                  >
                    {copiedKey === `tag-${idx}` ? `${tag} ✓` : tag}
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-blue-600" />
                  <h4 className="text-sm font-bold text-slate-900">9. 타깃 고객층 분석</h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      `포지셔닝: ${strategy.positioning}\n\n타깃 고객층 분석: ${strategy.targetAudience}`,
                      'sec-target'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  {copiedKey === 'sec-target' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>분석 복사</span>
                    </>
                  )}
                </button>
              </div>
              <div className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
                {strategy.positioning ? (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs">
                    <span className="font-bold text-slate-900">핵심 포지셔닝: </span>
                    {strategy.positioning}
                  </div>
                ) : null}
                <p>{strategy.targetAudience}</p>
              </div>
            </section>
          </div>

          {/* 10. 추천 판매 전략 3가지 */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-600" />
                <h4 className="text-sm font-bold text-slate-900">10. 추천 판매 전략 3가지</h4>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    (strategy.recommendedSalesStrategies ?? [])
                      .map((st, i) => `${i + 1}. ${st.title}\n- 실행: ${st.action}\n- 초점: ${st.expectedFocus}`)
                      .join('\n\n'),
                    'sec-strat'
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedKey === 'sec-strat' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>전략 3가지 복사</span>
                  </>
                )}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(strategy.recommendedSalesStrategies ?? []).map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2"
                >
                  <div className="text-xs font-bold text-blue-700">
                    전략 0{idx + 1} · {item.title}
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed">{item.action}</p>
                  <div className="pt-1 border-t border-slate-200 text-[11px] text-slate-600">
                    <strong className="text-slate-900">핵심 초점:</strong> {item.expectedFocus}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
};
