/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  Calculator,
  Check,
  Code,
  Copy,
  Edit3,
  ExternalLink,
  FileDown,
  Globe,
  HelpCircle,
  ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Maximize2,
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
  usage: UsageState;
  activePlan: SubscriptionPlan;
  onConsumeAiQuota: (serverUsage?: UsageState) => boolean;
  onSaveProduct: (product: ProductRecord) => void;
  onSendToCalculator: (inputs: Partial<ProfitInputs>) => void;
  onSendToCompetitor: (seed: CompetitorDraftSeed) => void;
  onSendToStrategy: (seed: StrategyDraftSeed) => void;
  onNavigate: (menu: MenuId) => void;
}

const SAMPLE_IMAGE_POOL = [
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&auto=format&fit=crop&q=80',
];

export function DetailPage({
  products,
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
    features: '무선 충전 가능, 저소음 설계, LED 무드등 기능, 400ml 대용량 수조',
    targetAudience: '사무실 직장인 및 원룸 자취생',
    imageUrl: SAMPLE_IMAGE_POOL[0],
    platform: 'coupang',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DetailPageResult | null>(null);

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

  // Custom added images list
  const [pageImages, setPageImages] = useState<string[]>([SAMPLE_IMAGE_POOL[0]]);

  // Preview tab: mobile coupang vs naver vs general
  const [previewTab, setPreviewTab] = useState<'coupang' | 'smartstore' | 'html'>('coupang');
  const [copied, setCopied] = useState(false);
  const [savedToVault, setSavedToVault] = useState(false);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setInputs((prev) => ({ ...prev, imageUrl: dataUrl }));
        setPageImages((prev) => [dataUrl, ...prev]);
      }
    };
    reader.readAsDataURL(file);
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
${editableCta}`;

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
  <title>${editableTitle}</title>
  <style>
    body { font-family: 'Pretendard', sans-serif; max-width: 750px; margin: 0 auto; padding: 20px; color: #111; line-height: 1.6; }
    h1 { font-size: 24px; color: #1e3a8a; text-align: center; margin-bottom: 12px; }
    .hook { font-size: 16px; color: #475569; text-align: center; margin-bottom: 30px; font-weight: 500; }
    .img-box { text-align: center; margin: 24px 0; }
    .img-box img { max-width: 100%; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
    .card { background: #f8fafc; border-radius: 12px; padding: 20px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
    h3 { font-size: 18px; color: #0f172a; margin-top: 0; border-bottom: 2px solid #cbd5e1; padding-bottom: 8px; }
    ul { padding-left: 20px; }
    li { margin-bottom: 8px; }
    .cta { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: white; text-align: center; padding: 24px; border-radius: 12px; font-size: 20px; font-weight: bold; margin-top: 30px; }
  </style>
</head>
<body>
  <h1>${editableTitle}</h1>
  <div class="hook">${editableHook}</div>
  ${inputs.imageUrl ? `<div class="img-box"><img src="${inputs.imageUrl}" alt="${inputs.productName}" /></div>` : ''}
  <div class="card">
    <h3>✨ 핵심 특징</h3>
    <ul>
      ${editableKeyFeatures.map((f) => `<li>${f}</li>`).join('')}
    </ul>
  </div>
  <div class="card">
    <h3>💡 고객이 얻는 가치</h3>
    <p>${editableCustomerValue}</p>
  </div>
  <div class="card">
    <h3>📝 상세 본문</h3>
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
    ${editableFaqs.map((f, i) => `<p><strong>Q${i + 1}. ${f.q}</strong><br>A. ${f.a}</p>`).join('')}
  </div>
  <div class="cta">
    ${editableCta}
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
      notes: `[AI 상세페이지] ${editableTitle}`,
      dataSource: '실제 사용자 입력',
      verifiedAt: result.generatedAt,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSaveProduct(newRecord);
    setSavedToVault(true);
  };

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
              상품 정보와 사진만 입력하면 쿠팡 및 네이버 스마트스토어에 즉시 활용 가능한 고품격 세로형 상세페이지 카피, 특징, FAQ, 썸네일·광고 배너 문구를 순식간에 완성합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('calculator')}
              className="bg-white/15 hover:bg-white/25 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition flex items-center gap-2 backdrop-blur-md border border-white/20"
            >
              <Calculator className="w-4 h-4 text-blue-200" />
              수익 계산기로 이동
            </button>
            <button
              onClick={() => onNavigate('strategy')}
              className="bg-white/15 hover:bg-white/25 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition flex items-center gap-2 backdrop-blur-md border border-white/20"
            >
              <LayoutTemplate className="w-4 h-4 text-purple-200" />
              판매 전략 연동
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Input Form & Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-blue-600" />
            상품 기본 정보 입력
          </h2>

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
                  { id: 'coupang', label: '쿠팡' },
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">주요 특징 및 소재 (핵심 장점)</label>
              <textarea
                value={inputs.features}
                onChange={(e) => setInputs((prev) => ({ ...prev, features: e.target.value }))}
                placeholder="예: 저소음 설계, 대용량 수조, LED 무드등, 무선 사용 등"
                rows={3}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">주요 고객층</label>
              <input
                type="text"
                value={inputs.targetAudience}
                onChange={(e) => setInputs((prev) => ({ ...prev, targetAudience: e.target.value }))}
                placeholder="예: 사무실 직장인, 원룸 자취생"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Image Upload & Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">상품 대표 사진 및 샘플 선택</label>
              <div className="flex items-center gap-2 mb-2">
                <label className="flex-1 cursor-pointer bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 flex items-center justify-center gap-2 transition">
                  <Upload className="w-4 h-4 text-blue-600" />
                  <span>내 사진 업로드</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {SAMPLE_IMAGE_POOL.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setInputs((prev) => ({ ...prev, imageUrl: imgUrl }));
                      setPageImages((prev) => [imgUrl, ...prev]);
                    }}
                    className={`relative rounded-lg overflow-hidden border-2 aspect-square transition ${
                      inputs.imageUrl === imgUrl ? 'border-blue-600 ring-2 ring-blue-200' : 'border-slate-200 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={imgUrl} alt={`Sample ${idx}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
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
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center flex flex-col items-center justify-center min-h-[500px]">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4 shadow-inner">
                <Sparkles className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">생성된 상세페이지가 없습니다</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto mb-6">
                왼쪽 양식에 상품명과 특징을 입력하고 <strong>[AI 상세페이지 자동 생성하기]</strong> 버튼을 누르면 쿠팡·스마트스토어 맞춤형 상세페이지가 완성됩니다.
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
                  <span className="text-xs text-slate-500">생성 시각: {result.generatedAt}</span>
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
                    <span>HTML 내보내기</span>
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
                    <span>{savedToVault ? '보관함 저장됨' : '상품 보관함 저장'}</span>
                  </button>
                </div>
              </div>

              {/* View Mode Tabs: Editor vs Coupang Preview vs SmartStore Preview */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2">
                    <LayoutTemplate className="w-5 h-5 text-blue-600" />
                    <h3 className="font-bold text-slate-900">상세페이지 편집 및 미리보기</h3>
                  </div>
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    <button
                      onClick={() => setPreviewTab('coupang')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        previewTab === 'coupang' ? 'bg-white text-blue-700 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      쿠팡 스타일 미리보기
                    </button>
                    <button
                      onClick={() => setPreviewTab('smartstore')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        previewTab === 'smartstore' ? 'bg-white text-emerald-700 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      스마트스토어 미리보기
                    </button>
                    <button
                      onClick={() => setPreviewTab('html')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        previewTab === 'html' ? 'bg-white text-purple-700 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      직접 편집 모드
                    </button>
                  </div>
                </div>

                {/* Direct Editor Mode */}
                {previewTab === 'html' && (
                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">상세페이지 메인 제목</label>
                      <input
                        type="text"
                        value={editableTitle}
                        onChange={(e) => setEditableTitle(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">첫 도입부 후크 문구</label>
                      <textarea
                        value={editableHook}
                        onChange={(e) => setEditableHook(e.target.value)}
                        rows={2}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">핵심 특징 5가지</label>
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
                      <label className="block text-xs font-semibold text-slate-700 mb-1">고객이 얻는 가치</label>
                      <input
                        type="text"
                        value={editableCustomerValue}
                        onChange={(e) => setEditableCustomerValue(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">상세 본문 HTML / 내용</label>
                      <textarea
                        value={editableBody}
                        onChange={(e) => setEditableBody(e.target.value)}
                        rows={5}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">구매 유도 CTA 문구</label>
                      <input
                        type="text"
                        value={editableCta}
                        onChange={(e) => setEditableCta(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 font-bold text-blue-600"
                      />
                    </div>
                  </div>
                )}

                {/* Coupang or SmartStore Mobile Vertical Preview */}
                {(previewTab === 'coupang' || previewTab === 'smartstore') && (
                  <div className="flex justify-center bg-slate-900 p-4 sm:p-8 rounded-2xl overflow-hidden">
                    {/* Phone Frame */}
                    <div className="w-full max-w-[420px] bg-white rounded-[40px] shadow-2xl border-[8px] border-slate-800 overflow-hidden flex flex-col max-h-[750px]">
                      {/* Phone Header */}
                      <div className={`px-6 py-3 flex items-center justify-between text-white text-xs ${previewTab === 'coupang' ? 'bg-red-600' : 'bg-emerald-600'}`}>
                        <span className="font-bold flex items-center gap-1">
                          {previewTab === 'coupang' ? '🚀 쿠팡 로켓쇼핑' : '🟢 네이버 스마트스토어'}
                        </span>
                        <span className="text-[10px] opacity-80">{inputs.platform.toUpperCase()}</span>
                      </div>

                      {/* Scrollable Detail Page Content */}
                      <div className="flex-1 overflow-y-auto p-4 space-y-6 text-slate-800 bg-white">
                        {/* Main Title & Price */}
                        <div className="text-center space-y-2 border-b border-slate-100 pb-4">
                          <span className="inline-block bg-slate-100 text-slate-600 text-[10px] font-semibold px-2.5 py-1 rounded-md">
                            {inputs.category}
                          </span>
                          <h2 className="text-lg font-bold leading-snug">{editableTitle}</h2>
                          <div className="text-xl font-black text-rose-600">
                            {inputs.sellingPrice.toLocaleString('ko-KR')}원
                            <span className="text-xs font-normal text-slate-500 ml-1">({inputs.platform === 'coupang' ? '무료배송' : '택배배송'})</span>
                          </div>
                        </div>

                        {/* Product Image */}
                        {inputs.imageUrl && (
                          <div className="rounded-2xl overflow-hidden shadow-md aspect-square bg-slate-100">
                            <img src={inputs.imageUrl} alt={inputs.productName} className="w-full h-full object-cover" />
                          </div>
                        )}

                        {/* Hook */}
                        <div className={`p-4 rounded-xl text-xs leading-relaxed font-medium ${previewTab === 'coupang' ? 'bg-red-50 text-red-900 border border-red-100' : 'bg-emerald-50 text-emerald-900 border border-emerald-100'}`}>
                          💬 {editableHook}
                        </div>

                        {/* Key Features */}
                        <div className="space-y-3">
                          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">🌟 핵심 포인트 5가지</h4>
                          <div className="space-y-2">
                            {editableKeyFeatures.map((feat, idx) => (
                              <div key={idx} className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl text-xs">
                                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${previewTab === 'coupang' ? 'bg-red-600' : 'bg-emerald-600'}`}>
                                  {idx + 1}
                                </span>
                                <span className="font-medium text-slate-700 leading-relaxed">{feat}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Customer Value */}
                        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-xs text-blue-900">
                          <h4 className="font-bold mb-1 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-blue-600" /> 고객이 얻는 가치
                          </h4>
                          <p className="leading-relaxed">{editableCustomerValue}</p>
                        </div>

                        {/* Body Content */}
                        <div className="space-y-2 text-xs leading-relaxed text-slate-700 border-t border-slate-100 pt-4">
                          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">📖 상품 상세 설명</h4>
                          <div dangerouslySetInnerHTML={{ __html: editableBody }} className="space-y-2" />
                        </div>

                        {/* How To Use */}
                        <div className="space-y-2 border-t border-slate-100 pt-4">
                          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">🛠️ 사용 방법</h4>
                          <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700">
                            {editableHowTo.map((h, i) => (
                              <li key={i}>{h}</li>
                            ))}
                          </ol>
                        </div>

                        {/* FAQs */}
                        <div className="space-y-3 border-t border-slate-100 pt-4">
                          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">❓ 자주 묻는 질문 (FAQ)</h4>
                          <div className="space-y-2">
                            {editableFaqs.map((faq, i) => (
                              <div key={i} className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
                                <div className="font-bold text-slate-900">Q. {faq.q}</div>
                                <div className="text-slate-600">A. {faq.a}</div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* CTA Button */}
                        <div className={`p-4 rounded-xl text-center text-white font-bold text-sm shadow-lg ${previewTab === 'coupang' ? 'bg-red-600' : 'bg-emerald-600'}`}>
                          {editableCta}
                        </div>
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
                      <div key={i} className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl text-xs">
                        <span className="font-medium text-slate-800">{copy}</span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(copy);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          className="text-blue-600 hover:text-blue-700 text-[11px] font-semibold"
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
                      <div key={i} className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl text-xs">
                        <span className="font-medium text-slate-800">{copy}</span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(copy);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          className="text-purple-600 hover:text-purple-700 text-[11px] font-semibold"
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
