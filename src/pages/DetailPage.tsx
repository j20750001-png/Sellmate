/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkCheck,
  BookmarkPlus,
  Calculator,
  Check,
  ClipboardCheck,
  Code,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileDown,
  HelpCircle,
  ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PRODUCT_CATEGORIES, SAMPLE_PRODUCTS } from '../data/sampleData';
import { apiService } from '../services/apiService';
import type {
  CompetitorDraftSeed,
  DetailPageDraftSeed,
  DetailPageInputs,
  DetailPageResult,
  MenuId,
  PlatformId,
  ProductRecord,
  ProfitInputs,
  SubscriptionPlan,
  UsageState,
} from '../types';
import type { StrategyDraftSeed } from './StrategyPage';

interface DetailPageProps {
  products: ProductRecord[];
  seed?: DetailPageDraftSeed | null;
  usage: UsageState;
  activePlan: SubscriptionPlan;
  onConsumeAiQuota: (serverUsage?: UsageState) => boolean;
  onSaveProduct: (product: ProductRecord) => void;
  onSendToCalculator: (inputs: Partial<ProfitInputs>) => void;
  onSendToCompetitor: (seed: CompetitorDraftSeed) => void;
  onSendToStrategy: (seed: StrategyDraftSeed) => void;
  onNavigate: (menu: MenuId) => void;
}

const DEFAULT_IMAGES = [
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&auto=format&fit=crop&q=80',
];

export type SectionKey =
  | 'header'
  | 'image'
  | 'hook'
  | 'features'
  | 'value'
  | 'body'
  | 'howTo'
  | 'faqs'
  | 'cta';

const SECTION_LABELS: Record<SectionKey, string> = {
  header: '1. 메인 타이틀 및 가격',
  image: '2. 대표 상품 이미지',
  hook: '3. 첫 도입부 공감 후크',
  features: '4. 핵심 특징 5가지',
  value: '5. 고객이 얻는 가치',
  body: '6. 상세 본문 스토리',
  howTo: '7. 상품 사용 방법',
  faqs: '8. 자주 묻는 질문 5선',
  cta: '9. 최종 구매 유도 (CTA)',
};

export function DetailPage({
  products,
  seed,
  usage,
  activePlan,
  onConsumeAiQuota,
  onSaveProduct,
  onSendToCalculator,
  onSendToCompetitor,
  onSendToStrategy,
  onNavigate,
}: DetailPageProps) {
  const [inputs, setInputs] = useState<DetailPageInputs>({
    productName: '미니 휴대용 초음파 가습기',
    category: '생활용품',
    sellingPrice: 24900,
    features: '무선 배터리 내장, 저소음 초음파 분무, 3단계 무드등, 400ml 세척 용이 수조',
    targetAudience: '사무실 직장인, 원룸 1인가구',
    imageUrl: DEFAULT_IMAGES[0],
    platform: 'coupang',
  });

  const [images, setImages] = useState<string[]>(DEFAULT_IMAGES);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DetailPageResult | null>(null);

  // Section Ordering State
  const [sectionOrder, setSectionOrder] = useState<SectionKey[]>([
    'header',
    'image',
    'hook',
    'features',
    'value',
    'body',
    'howTo',
    'faqs',
    'cta',
  ]);

  // Editable fields mirror
  const [editableTitle, setEditableTitle] = useState('');
  const [editableHook, setEditableHook] = useState('');
  const [editableKeyFeatures, setEditableKeyFeatures] = useState<string[]>([]);
  const [editableCustomerValue, setEditableCustomerValue] = useState('');
  const [editableBody, setEditableBody] = useState('');
  const [editableHowTo, setEditableHowTo] = useState<string[]>([]);
  const [editableFaqs, setEditableFaqs] = useState<{ q: string; a: string }[]>([]);
  const [editableCta, setEditableCta] = useState('');
  const [editableThumbnails, setEditableThumbnails] = useState<string[]>([]);
  const [editableAdBanners, setEditableAdBanners] = useState<string[]>([]);

  // Preview Mode
  const [previewTab, setPreviewTab] = useState<'coupang' | 'smartstore' | 'editor'>('coupang');
  const [copied, setCopied] = useState(false);
  const [savedToVault, setSavedToVault] = useState(false);

  // Seed injection
  useEffect(() => {
    if (seed) {
      setInputs((prev) => ({
        ...prev,
        productName: seed.productName || prev.productName,
        category: seed.category || prev.category,
        sellingPrice: seed.sellingPrice || prev.sellingPrice,
        features: seed.features || prev.features,
        targetAudience: seed.targetAudience || prev.targetAudience,
        imageUrl: seed.imageUrl || prev.imageUrl,
        platform: seed.platform || prev.platform,
      }));
      if (seed.imageUrl && !images.includes(seed.imageUrl)) {
        setImages((prev) => [seed.imageUrl!, ...prev]);
      }
    }
  }, [seed]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setInputs((prev) => ({ ...prev, imageUrl: dataUrl }));
        setImages((prev) => [dataUrl, ...prev]);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddImageUrl = () => {
    if (!newImageUrl.trim()) return;
    setImages((prev) => [newImageUrl.trim(), ...prev]);
    setInputs((prev) => ({ ...prev, imageUrl: newImageUrl.trim() }));
    setNewImageUrl('');
  };

  const handleDeleteImage = (indexToDelete: number) => {
    if (images.length <= 1) return;
    const nextImages = images.filter((_, i) => i !== indexToDelete);
    setImages(nextImages);
    if (inputs.imageUrl === images[indexToDelete]) {
      setInputs((prev) => ({ ...prev, imageUrl: nextImages[0] }));
    }
  };

  const moveSection = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sectionOrder.length) return;
    const nextOrder = [...sectionOrder];
    const temp = nextOrder[index];
    nextOrder[index] = nextOrder[targetIndex];
    nextOrder[targetIndex] = temp;
    setSectionOrder(nextOrder);
  };

  const syncEditableState = (res: DetailPageResult) => {
    setEditableTitle(res.mainTitle);
    setEditableHook(res.hookText);
    setEditableKeyFeatures([...res.keyFeatures]);
    setEditableCustomerValue(res.customerValue);
    setEditableBody(res.bodyContent);
    setEditableHowTo([...res.howToUse]);
    setEditableFaqs(res.faqs.map((f) => ({ ...f })));
    setEditableCta(res.ctaText);
    setEditableThumbnails([...res.thumbnailCopies]);
    setEditableAdBanners([...res.adBannerCopies]);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputs.productName.trim()) {
      setError('상품명을 입력해 주세요.');
      return;
    }

    setLoading(true);
    setError(null);
    setSavedToVault(false);

    try {
      const res = await apiService.generateDetailPage({
        productName: inputs.productName.trim(),
        category: inputs.category,
        sellingPrice: Number(inputs.sellingPrice) || 20000,
        features: inputs.features.trim(),
        targetAudience: inputs.targetAudience.trim(),
        imageUrl: inputs.imageUrl,
        platform: inputs.platform,
      });

      if (res.detailPage) {
        setResult(res.detailPage);
        syncEditableState(res.detailPage);
        if (res.usage) {
          onConsumeAiQuota(res.usage);
        }
      }
    } catch (err: any) {
      if (err?.status === 429 || err?.code === 'QUOTA_EXCEEDED') {
        setError(err.message || '이번 달 AI 분석 한도를 모두 사용했습니다. 요금제를 확인해 주세요.');
      } else {
        setError(err?.message || '상세페이지 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAll = () => {
    if (!result) return;
    const textToCopy = `[상세페이지 메인 제목]
${editableTitle}

[첫 도입부 문구]
${editableHook}

[주요 특징]
${editableKeyFeatures.map((f, i) => `${i + 1}. ${f}`).join('\n')}

[고객 가치]
${editableCustomerValue}

[상세 본문]
${editableBody.replace(/<[^>]*>?/gm, '')}

[사용 방법]
${editableHowTo.map((h, i) => `${i + 1}. ${h}`).join('\n')}

[자주 묻는 질문]
${editableFaqs.map((f, i) => `Q${i + 1}. ${f.q}\nA${i + 1}. ${f.a}`).join('\n\n')}

[구매 유도 문구]
${editableCta}

[썸네일 문구 5선]
${editableThumbnails.map((t, i) => `${i + 1}. ${t}`).join('\n')}

[광고 배너 문구 5선]
${editableAdBanners.map((a, i) => `${i + 1}. ${a}`).join('\n')}`;

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleExportHtml = () => {
    if (!result) return;
    const htmlSnippet = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${editableTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", Roboto, sans-serif; max-width: 780px; margin: 0 auto; padding: 24px 16px; color: #1e293b; line-height: 1.6; background-color: #f8fafc; }
    .container { background: #ffffff; border-radius: 16px; padding: 32px 24px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
    h1 { font-size: 24px; color: #0f172a; text-align: center; margin-bottom: 8px; line-height: 1.35; font-weight: 800; }
    .price-box { text-align: center; font-size: 26px; color: #e11d48; font-weight: 900; margin-bottom: 24px; }
    .hook { font-size: 16px; color: #334155; text-align: center; margin-bottom: 28px; font-weight: 500; background: #f1f5f9; padding: 16px; border-radius: 12px; }
    .img-box { text-align: center; margin: 24px 0; }
    .img-box img { max-width: 100%; border-radius: 14px; box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .card { background: #f8fafc; border-radius: 14px; padding: 20px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
    h3 { font-size: 18px; color: #0f172a; margin-top: 0; margin-bottom: 12px; border-bottom: 2px solid #cbd5e1; padding-bottom: 8px; font-weight: 700; }
    ul, ol { padding-left: 22px; margin: 0; }
    li { margin-bottom: 8px; font-size: 15px; }
    .faq-item { margin-bottom: 14px; }
    .faq-q { font-weight: bold; color: #1e293b; font-size: 15px; }
    .faq-a { color: #475569; font-size: 14px; margin-top: 4px; }
    .cta { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: white; text-align: center; padding: 24px 20px; border-radius: 14px; font-size: 20px; font-weight: bold; margin-top: 36px; box-shadow: 0 8px 20px rgba(37,99,235,0.3); }
    .trust-notice { text-align: center; font-size: 12px; color: #94a3b8; margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${editableTitle}</h1>
    <div class="price-box">${inputs.sellingPrice.toLocaleString('ko-KR')}원</div>
    <div class="hook">💬 ${editableHook}</div>
    ${inputs.imageUrl ? `<div class="img-box"><img src="${inputs.imageUrl}" alt="${inputs.productName}" /></div>` : ''}
    <div class="card">
      <h3>✨ 핵심 특징 5가지</h3>
      <ul>
        ${editableKeyFeatures.map((f) => `<li>${f}</li>`).join('')}
      </ul>
    </div>
    <div class="card">
      <h3>💡 고객이 얻는 가치</h3>
      <p style="margin:0; font-size:15px; color:#334155;">${editableCustomerValue}</p>
    </div>
    <div class="card">
      <h3>📖 상품 상세 스토리</h3>
      <div>${editableBody}</div>
    </div>
    <div class="card">
      <h3>🛠️ 사용 방법</h3>
      <ol>
        ${editableHowTo.map((h) => `<li>${h}</li>`).join('')}
      </ol>
    </div>
    <div class="card">
      <h3>❓ 자주 묻는 질문 (FAQ)</h3>
      ${editableFaqs.map((f, i) => `<div class="faq-item"><div class="faq-q">Q${i + 1}. ${f.q}</div><div class="faq-a">A. ${f.a}</div></div>`).join('')}
    </div>
    <div class="cta">
      ${editableCta}
    </div>
    <div class="trust-notice">
      본 상세페이지는 SellMate AI를 통해 실무 이커머스 표준 카피라이팅 규정에 맞게 작성되었습니다.<br>
      실제 제품 스펙, 규격, 공급사 인증서류 대조 후 사용하시기 바랍니다.
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlSnippet], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${inputs.productName.replace(/\s+/g, '_')}_상세페이지.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleSaveToVault = () => {
    if (!result) return;
    const newRecord: ProductRecord = {
      id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: inputs.productName,
      category: inputs.category,
      platform: inputs.platform === 'coupang' ? 'coupang' : inputs.platform === 'smartstore' ? 'smartstore' : 'custom',
      purchaseCost: Math.round(inputs.sellingPrice * 0.5),
      sellingPrice: inputs.sellingPrice,
      platformFeeRate: inputs.platform === 'coupang' ? 10.8 : 5.61,
      paymentFeeRate: 3.0,
      includePaymentFeeInPlatform: true,
      shippingFee: 3000,
      packagingFee: 500,
      adCost: Math.round(inputs.sellingPrice * 0.1),
      returnReserve: Math.round(inputs.sellingPrice * 0.03),
      otherCost: 500,
      vatMode: 'general',
      netProfit: Math.round(inputs.sellingPrice * 0.35),
      netMarginRate: 35.0,
      initialStockUnits: 50,
      initialInvestment: inputs.sellingPrice * 50,
      competitionRisk: '보통',
      shippingBurden: '낮음',
      returnRisk: '낮음',
      favorite: true,
      notes: `[AI 상세페이지 완료] 메인헤드: ${editableTitle}`,
      dataSource: '실제 사용자 입력',
      verifiedAt: result.generatedAt,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSaveProduct(newRecord);
    setSavedToVault(true);
  };

  const handleSendToFeasibilityPage = () => {
    onNavigate('feasibility');
  };

  const handleCrossSendToStrategy = () => {
    onSendToStrategy({
      productName: inputs.productName,
      category: inputs.category,
      platform: inputs.platform === 'coupang' ? 'coupang' : inputs.platform === 'smartstore' ? 'smartstore' : 'custom',
      purchaseCost: Math.round(inputs.sellingPrice * 0.5),
      sellingPrice: inputs.sellingPrice,
      notes: `상세페이지 메인 카피: ${editableTitle || inputs.productName}`,
    });
  };

  const isFeaturesShort = inputs.features.trim().length < 15;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto px-4 sm:px-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-xs font-medium tracking-wide mb-3 backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              SellMate AI Core Engine · 오픈마켓 전환율 최적화
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI 상세페이지 자동 제작</h1>
            <p className="text-blue-100 mt-2 text-sm sm:text-base leading-relaxed">
              상품 정보와 사진만 입력하면 쿠팡 및 네이버 스마트스토어 규격에 맞는 고전환율 세로형 상세페이지와 썸네일·광고 배너 문구를 완성합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => onNavigate('feasibility')}
              className="bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition flex items-center gap-1.5 backdrop-blur-md border border-white/20"
            >
              <ClipboardCheck className="w-4 h-4 text-emerald-300" />
              사업성 진단 연동
            </button>
            <button
              onClick={() => onNavigate('calculator')}
              className="bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition flex items-center gap-1.5 backdrop-blur-md border border-white/20"
            >
              <Calculator className="w-4 h-4 text-blue-200" />
              수익 계산기
            </button>
            <button
              onClick={handleCrossSendToStrategy}
              className="bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition flex items-center gap-1.5 backdrop-blur-md border border-white/20"
            >
              <Megaphone className="w-4 h-4 text-purple-200" />
              판매 전략 연동
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Input Form & Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <LayoutTemplate className="w-5 h-5 text-blue-600" />
              상품 정보 입력
            </h2>
            <span className="text-[11px] text-slate-500 font-medium">실시간 AI 생성</span>
          </div>

          <form onSubmit={handleGenerate} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">상품명 *</label>
              <input
                type="text"
                value={inputs.productName}
                onChange={(e) => setInputs((prev) => ({ ...prev, productName: e.target.value }))}
                placeholder="예: 무선 초음파 미니 가습기"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">카테고리</label>
                <select
                  value={inputs.category}
                  onChange={(e) => setInputs((prev) => ({ ...prev, category: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">판매가격 (원)</label>
                <input
                  type="number"
                  value={inputs.sellingPrice}
                  onChange={(e) => setInputs((prev) => ({ ...prev, sellingPrice: Number(e.target.value) || 0 }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  step={100}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">판매 플랫폼</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'coupang', label: '쿠팡 로켓' },
                  { id: 'smartstore', label: '스마트스토어' },
                  { id: 'other', label: '기타/자사몰' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setInputs((prev) => ({ ...prev, platform: p.id as any }))}
                    className={`py-2 px-2 text-xs font-medium rounded-xl border transition ${
                      inputs.platform === p.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold shadow-xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">상품 주요 특징 및 스펙</label>
                <span className="text-[10px] text-slate-400">사실 위주 입력 권장</span>
              </div>
              <textarea
                value={inputs.features}
                onChange={(e) => setInputs((prev) => ({ ...prev, features: e.target.value }))}
                placeholder="예: 무선 배터리 내장, 저소음 초음파 분무, 3단계 무드등, 400ml 세척 용이 수조"
                rows={3}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
              {isFeaturesShort && (
                <p className="text-[11px] text-amber-700 mt-1 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  스펙 정보가 적으면 일반적 특징 중심으로 생성됩니다. 세부 소재·용량을 추가하면 더욱 정밀해집니다.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">주요 고객층</label>
              <input
                type="text"
                value={inputs.targetAudience}
                onChange={(e) => setInputs((prev) => ({ ...prev, targetAudience: e.target.value }))}
                placeholder="예: 사무실 직장인, 원룸 1인가구"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Image Gallery Management */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  상품 사진 관리 ({images.length}장)
                </label>
                <span className="text-[10px] text-slate-400">클릭 시 대표 이미지 지정</span>
              </div>

              <div className="flex gap-2">
                <label className="flex-1 cursor-pointer bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 flex items-center justify-center gap-1.5 transition">
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  <span>사진 파일 추가</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>

              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="이미지 URL 직접 입력 (https://...)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-xl transition"
                >
                  추가
                </button>
              </div>

              {/* Image Thumbnail Grid */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                {images.map((imgUrl, idx) => (
                  <div key={idx} className="relative group rounded-lg overflow-hidden border aspect-square">
                    <img
                      src={imgUrl}
                      alt={`Product ${idx}`}
                      onClick={() => setInputs((prev) => ({ ...prev, imageUrl: imgUrl }))}
                      className={`w-full h-full object-cover cursor-pointer transition ${
                        inputs.imageUrl === imgUrl
                          ? 'border-2 border-blue-600 ring-2 ring-blue-200'
                          : 'opacity-70 group-hover:opacity-100'
                      }`}
                    />
                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteImage(idx);
                        }}
                        className="absolute top-1 right-1 p-1 bg-black/60 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition"
                        title="이미지 삭제"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Compliance Safety Notice */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1">
              <div className="font-semibold text-slate-800 flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                광고 표시·공정위 가이드라인 준수
              </div>
              <p className="leading-relaxed">
                미인증 특허·KC 표기 금지, 질병 치료/의학적 효능 등 과장 표현을 원천 차단하며, 판매자가 입력한 사실 데이터에 기반하여 정직하게 작성됩니다.
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>{error}</div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-md shadow-blue-500/20"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI 상세페이지 생성 중...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-yellow-300" />
                  <span>AI 상세페이지 자동 생성하기</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Editor & Preview (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {!result ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center flex flex-col items-center justify-center min-h-[520px]">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4 shadow-inner">
                <LayoutTemplate className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">상세페이지가 아직 생성되지 않았습니다</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto mb-6 leading-relaxed">
                왼쪽 양식에 상품명과 특징을 입력하고 <strong>[AI 상세페이지 자동 생성하기]</strong> 버튼을 누르면 쿠팡·스마트스토어 맞춤형 세로형 상세페이지와 썸네일·광고 배너 문구가 순식간에 완성됩니다.
              </p>
              <button
                onClick={handleGenerate}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-6 rounded-xl text-sm transition flex items-center gap-2 shadow-sm"
              >
                <Sparkles className="w-4 h-4 text-yellow-300" />
                <span>샘플 상품으로 바로 생성해보기</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Action Toolbar */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-xs font-semibold px-3 py-1.5 rounded-lg border border-emerald-200">
                    <Check className="w-3.5 h-3.5" /> 생성 완료
                  </span>
                  <span className="text-xs text-slate-500 font-mono-num">{result.generatedAt}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleCopyAll}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{copied ? '복사 완료!' : '전체 복사'}</span>
                  </button>
                  <button
                    onClick={handleExportHtml}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5"
                  >
                    <Code className="w-3.5 h-3.5 text-slate-500" />
                    <span>HTML 다운로드</span>
                  </button>
                  <button
                    onClick={handlePrintPdf}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5"
                  >
                    <FileDown className="w-3.5 h-3.5 text-slate-500" />
                    <span>PDF / 인쇄</span>
                  </button>
                  <button
                    onClick={handleSaveToVault}
                    disabled={savedToVault}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                      savedToVault
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                    }`}
                  >
                    {savedToVault ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                    <span>{savedToVault ? '보관함 저장됨' : '보관함에 저장'}</span>
                  </button>
                </div>
              </div>

              {/* View Mode Tabs: Editor vs Coupang Preview vs SmartStore Preview */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2">
                    <LayoutTemplate className="w-5 h-5 text-blue-600" />
                    <h3 className="font-bold text-slate-900">상세페이지 편집 및 미리보기</h3>
                  </div>
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    <button
                      onClick={() => setPreviewTab('coupang')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        previewTab === 'coupang'
                          ? 'bg-white text-rose-700 shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      쿠팡 세로형
                    </button>
                    <button
                      onClick={() => setPreviewTab('smartstore')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        previewTab === 'smartstore'
                          ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      스마트스토어
                    </button>
                    <button
                      onClick={() => setPreviewTab('editor')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        previewTab === 'editor'
                          ? 'bg-white text-blue-700 shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      문구 및 순서 편집
                    </button>
                  </div>
                </div>

                {/* Section Re-ordering and Direct Editing Mode */}
                {previewTab === 'editor' && (
                  <div className="space-y-6">
                    {/* Section Order Re-ordering Panel */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-blue-600" />
                          섹션 순서 변경 (위/아래 이동)
                        </span>
                        <span className="text-[11px] text-slate-500">순서를 바꾸면 미리보기에 즉시 반영됩니다</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {sectionOrder.map((key, index) => (
                          <div
                            key={key}
                            className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 shadow-2xs"
                          >
                            <span className="truncate font-medium">{SECTION_LABELS[key]}</span>
                            <div className="flex items-center gap-1 shrink-0 ml-1">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => moveSection(index, 'up')}
                                className="p-1 hover:bg-slate-100 disabled:opacity-30 rounded text-slate-500"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={index === sectionOrder.length - 1}
                                onClick={() => moveSection(index, 'down')}
                                className="p-1 hover:bg-slate-100 disabled:opacity-30 rounded text-slate-500"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Direct Text Fields */}
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          1. 상세페이지 메인 제목
                        </label>
                        <input
                          type="text"
                          value={editableTitle}
                          onChange={(e) => setEditableTitle(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          2. 첫 도입부 공감 후크 문구
                        </label>
                        <textarea
                          value={editableHook}
                          onChange={(e) => setEditableHook(e.target.value)}
                          rows={2}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          3. 상품의 주요 특징 5가지
                        </label>
                        <div className="space-y-2">
                          {editableKeyFeatures.map((feat, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-400 w-6">0{idx + 1}</span>
                              <input
                                type="text"
                                value={feat}
                                onChange={(e) => {
                                  const next = [...editableKeyFeatures];
                                  next[idx] = e.target.value;
                                  setEditableKeyFeatures(next);
                                }}
                                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          4. 고객이 얻는 가치
                        </label>
                        <input
                          type="text"
                          value={editableCustomerValue}
                          onChange={(e) => setEditableCustomerValue(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          5. 상세페이지 본문 (HTML / 단락 편집)
                        </label>
                        <textarea
                          value={editableBody}
                          onChange={(e) => setEditableBody(e.target.value)}
                          rows={6}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          6. 상품 사용 방법 (단계별 안내)
                        </label>
                        <div className="space-y-2">
                          {editableHowTo.map((step, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-400 w-6">단계 {idx + 1}</span>
                              <input
                                type="text"
                                value={step}
                                onChange={(e) => {
                                  const next = [...editableHowTo];
                                  next[idx] = e.target.value;
                                  setEditableHowTo(next);
                                }}
                                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          7. 자주 묻는 질문 5개 (Q&A)
                        </label>
                        <div className="space-y-3">
                          {editableFaqs.map((faq, idx) => (
                            <div key={idx} className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-blue-600">Q{idx + 1}</span>
                                <input
                                  type="text"
                                  value={faq.q}
                                  onChange={(e) => {
                                    const next = [...editableFaqs];
                                    next[idx].q = e.target.value;
                                    setEditableFaqs(next);
                                  }}
                                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-500">A{idx + 1}</span>
                                <input
                                  type="text"
                                  value={faq.a}
                                  onChange={(e) => {
                                    const next = [...editableFaqs];
                                    next[idx].a = e.target.value;
                                    setEditableFaqs(next);
                                  }}
                                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          8. 최종 구매 유도 문구 (CTA)
                        </label>
                        <input
                          type="text"
                          value={editableCta}
                          onChange={(e) => setEditableCta(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 font-bold text-blue-600"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Coupang or SmartStore Mobile Vertical Preview */}
                {(previewTab === 'coupang' || previewTab === 'smartstore') && (
                  <div className="flex justify-center bg-slate-900 p-4 sm:p-8 rounded-2xl overflow-hidden">
                    {/* Phone Frame */}
                    <div className="w-full max-w-[420px] bg-white rounded-[40px] shadow-2xl border-[8px] border-slate-800 overflow-hidden flex flex-col max-h-[800px]">
                      {/* Phone Notch Header */}
                      <div
                        className={`px-6 py-3.5 flex items-center justify-between text-white text-xs ${
                          previewTab === 'coupang' ? 'bg-rose-600' : 'bg-emerald-600'
                        }`}
                      >
                        <span className="font-bold flex items-center gap-1.5">
                          {previewTab === 'coupang' ? '🚀 쿠팡 로켓쇼핑' : '🟢 네이버 스마트스토어'}
                        </span>
                        <span className="text-[10px] opacity-80 uppercase">{inputs.platform}</span>
                      </div>

                      {/* Scrollable Detail Page Content Ordered by sectionOrder */}
                      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-slate-800 bg-white">
                        {sectionOrder.map((sectionKey) => {
                          if (sectionKey === 'header') {
                            return (
                              <div key="header" className="text-center space-y-2 border-b border-slate-100 pb-4">
                                <span className="inline-block bg-slate-100 text-slate-600 text-[10px] font-semibold px-2.5 py-1 rounded-md">
                                  {inputs.category}
                                </span>
                                <h2 className="text-lg font-bold leading-snug">{editableTitle}</h2>
                                <div className="text-xl font-black text-rose-600">
                                  {inputs.sellingPrice.toLocaleString('ko-KR')}원
                                  <span className="text-xs font-normal text-slate-500 ml-1">
                                    ({inputs.platform === 'coupang' ? '로켓배송 무료' : '택배배송'})
                                  </span>
                                </div>
                              </div>
                            );
                          }

                          if (sectionKey === 'image') {
                            return inputs.imageUrl ? (
                              <div key="image" className="rounded-2xl overflow-hidden shadow-sm aspect-square bg-slate-100">
                                <img
                                  src={inputs.imageUrl}
                                  alt={inputs.productName}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ) : null;
                          }

                          if (sectionKey === 'hook') {
                            return (
                              <div
                                key="hook"
                                className={`p-4 rounded-xl text-xs leading-relaxed font-medium ${
                                  previewTab === 'coupang'
                                    ? 'bg-rose-50 text-rose-900 border border-rose-100'
                                    : 'bg-emerald-50 text-emerald-900 border border-emerald-100'
                                }`}
                              >
                                💬 {editableHook}
                              </div>
                            );
                          }

                          if (sectionKey === 'features') {
                            return (
                              <div key="features" className="space-y-2.5">
                                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                  🌟 핵심 특징 5가지
                                </h4>
                                <div className="space-y-2">
                                  {editableKeyFeatures.map((feat, idx) => (
                                    <div
                                      key={idx}
                                      className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl text-xs"
                                    >
                                      <span
                                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${
                                          previewTab === 'coupang' ? 'bg-rose-600' : 'bg-emerald-600'
                                        }`}
                                      >
                                        {idx + 1}
                                      </span>
                                      <span className="font-medium text-slate-700 leading-relaxed">{feat}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          }

                          if (sectionKey === 'value') {
                            return (
                              <div
                                key="value"
                                className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-xs text-blue-900 space-y-1"
                              >
                                <h4 className="font-bold flex items-center gap-1.5 text-blue-800">
                                  <Sparkles className="w-3.5 h-3.5 text-blue-600" /> 고객이 얻는 가치
                                </h4>
                                <p className="leading-relaxed">{editableCustomerValue}</p>
                              </div>
                            );
                          }

                          if (sectionKey === 'body') {
                            return (
                              <div
                                key="body"
                                className="space-y-2 text-xs leading-relaxed text-slate-700 border-t border-slate-100 pt-4"
                              >
                                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                                  📖 상품 상세 설명
                                </h4>
                                <div dangerouslySetInnerHTML={{ __html: editableBody }} className="space-y-2" />
                              </div>
                            );
                          }

                          if (sectionKey === 'howTo') {
                            return (
                              <div key="howTo" className="space-y-2 border-t border-slate-100 pt-4">
                                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                  🛠️ 사용 방법
                                </h4>
                                <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700">
                                  {editableHowTo.map((h, i) => (
                                    <li key={i}>{h}</li>
                                  ))}
                                </ol>
                              </div>
                            );
                          }

                          if (sectionKey === 'faqs') {
                            return (
                              <div key="faqs" className="space-y-2.5 border-t border-slate-100 pt-4">
                                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                  ❓ 자주 묻는 질문 5선 (FAQ)
                                </h4>
                                <div className="space-y-2">
                                  {editableFaqs.map((faq, i) => (
                                    <div key={i} className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
                                      <div className="font-bold text-slate-900">Q. {faq.q}</div>
                                      <div className="text-slate-600">A. {faq.a}</div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          }

                          if (sectionKey === 'cta') {
                            return (
                              <div
                                key="cta"
                                className={`p-4 rounded-xl text-center text-white font-bold text-sm shadow-md mt-6 ${
                                  previewTab === 'coupang' ? 'bg-rose-600' : 'bg-emerald-600'
                                }`}
                              >
                                {editableCta}
                              </div>
                            );
                          }

                          return null;
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Marketing Copies Grid (Thumbnails & Ad Banners) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Thumbnails */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                  <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2 text-sm">
                    <ImageIcon className="w-4 h-4 text-blue-600" />
                    썸네일 후크 문구 (5선)
                  </h4>
                  <div className="space-y-2">
                    {editableThumbnails.map((copy, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl text-xs"
                      >
                        <span className="font-medium text-slate-800">{copy}</span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(copy);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          className="text-blue-600 hover:text-blue-700 text-[11px] font-semibold ml-2 shrink-0"
                        >
                          복사
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Ad Banners */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                  <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2 text-sm">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    광고 배너 / 검색광고 문구 (5선)
                  </h4>
                  <div className="space-y-2">
                    {editableAdBanners.map((copy, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between bg-slate-50 px-3.5 py-2.5 rounded-xl text-xs"
                      >
                        <span className="font-medium text-slate-800">{copy}</span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(copy);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          className="text-purple-600 hover:text-purple-700 text-[11px] font-semibold ml-2 shrink-0"
                        >
                          복사
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
