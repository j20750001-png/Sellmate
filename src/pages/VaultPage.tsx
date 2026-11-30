import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Star,
  Pencil,
  Trash2,
  Download,
  Calculator,
  Megaphone,
  LayoutTemplate,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { DataTrustTag } from '../components/DataTrustTag';
import { ProductFormModal } from '../components/ProductFormModal';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import { storageService } from '../services/storageService';
import type {
  DataSourceType,
  DetailPageDraftSeed,
  PlatformId,
  ProductRecord,
  ProfitInputs,
  SubscriptionPlan,
} from '../types';
import { formatKRW, PLATFORM_FEE_PRESETS } from '../utils/profitEngine';

interface VaultPageProps {
  products: ProductRecord[];
  activePlan: SubscriptionPlan;
  onSaveProduct: (product: ProductRecord) => void;
  onDeleteProduct: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onSendToCalculator: (inputs: Partial<ProfitInputs>) => void;
  onSendToStrategy: (payload: {
    productName: string;
    category: string;
    platform: PlatformId;
    purchaseCost: number;
    sellingPrice: number;
    notes: string;
  }) => void;
  onSendToDetailPage?: (seed: DetailPageDraftSeed) => void;
}

export const VaultPage: React.FC<VaultPageProps> = ({
  products,
  activePlan,
  onSaveProduct,
  onDeleteProduct,
  onToggleFavorite,
  onSendToCalculator,
  onSendToStrategy,
  onSendToDetailPage,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('전체');
  const [sourceFilter, setSourceFilter] = useState<'전체' | '즐겨찾기' | DataSourceType>('전체');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'profit'>('newest');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);
  const [expandedStrategyId, setExpandedStrategyId] = useState<string | null>(null);
  const [limitAlert, setLimitAlert] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (categoryFilter !== '전체' && p.category !== categoryFilter) return false;
      if (sourceFilter === '즐겨찾기' && !p.favorite) return false;
      if (
        sourceFilter !== '전체' &&
        sourceFilter !== '즐겨찾기' &&
        p.dataSource !== sourceFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.category} ${p.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'profit') return b.netProfit - a.netProfit;
      const tA = new Date(a.updatedAt || a.createdAt).getTime();
      const tB = new Date(b.updatedAt || b.createdAt).getTime();
      return sortOrder === 'newest' ? tB - tA : tA - tB;
    });
  }, [products, searchQuery, categoryFilter, sourceFilter, sortOrder]);

  const handleOpenAdd = () => {
    setLimitAlert(null);
    if (products.length >= activePlan.maxSavedProducts) {
      setLimitAlert(
        `현재 ${activePlan.name} 플랜의 상품 저장 한도(${activePlan.maxSavedProducts}개)에 도달했습니다. 요금제 메뉴에서 플랜을 전환하거나 기존 상품을 정리해 주세요.`
      );
      return;
    }
    setEditingProduct(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (product: ProductRecord) => {
    setLimitAlert(null);
    setEditingProduct(product);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            상품 보관함 ({products.length} / {activePlan.maxSavedProducts}개)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            등록·발굴한 상품 데이터는 브라우저에 자동 저장되어 새로고침 후에도 유지됩니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={products.length === 0}
            onClick={() => storageService.exportProductsToCSV(filteredProducts)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV 내보내기</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>새 상품 등록</span>
          </button>
        </div>
      </div>

      {limitAlert ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {limitAlert}
        </div>
      ) : null}

      {/* Search & Filters */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="상품명, 메모, 카테고리 검색..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="전체">모든 카테고리</option>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'profit')}
              aria-label="상품 정렬 기준"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="newest">최신 저장순</option>
              <option value="oldest">오래된 저장순</option>
              <option value="profit">예상 순이익 높은순</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto w-fit max-w-full">
            {(
              ['전체', '즐겨찾기', '실제 사용자 입력', 'AI 추정치', '샘플 데이터'] as const
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSourceFilter(tab)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  sourceFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === '실제 사용자 입력' ? '직접입력' : tab}
              </button>
            ))}
        </div>
      </section>

      {/* Product List */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 px-6 text-center space-y-3">
          <p className="text-sm text-slate-600">
            조건에 맞는 상품이 없습니다. 새 상품을 등록하거나 필터를 변경해 보세요.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            첫 상품 등록하기
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredProducts.map((p) => {
            const strategyOpen = expandedStrategyId === p.id;
            return (
              <article
                key={p.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(p.id)}
                        className="text-slate-400 hover:text-amber-500 shrink-0"
                        aria-label="즐겨찾기 전환"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            p.favorite ? 'fill-amber-400 text-amber-500' : ''
                          }`}
                        />
                      </button>
                      <h3 className="text-base font-bold text-slate-900 truncate">{p.name}</h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{p.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{PLATFORM_FEE_PRESETS[p.platform].label}</span>
                      <span aria-hidden="true">·</span>
                      <DataTrustTag source={p.dataSource} verifiedAt={p.verifiedAt} />
                    </div>

                    {p.notes ? (
                      <p className="text-xs text-slate-600 leading-relaxed">{p.notes}</p>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 lg:gap-6 shrink-0 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-xs">
                    <div>
                      <div className="text-slate-500">매입가</div>
                      <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                        {formatKRW(p.purchaseCost)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">판매가</div>
                      <div className="font-mono-num font-semibold text-slate-900 mt-0.5">
                        {formatKRW(p.sellingPrice)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">예상 순이익</div>
                      <div
                        className={`font-mono-num font-bold mt-0.5 ${
                          p.netProfit >= 0 ? 'text-blue-700' : 'text-red-600'
                        }`}
                      >
                        {formatKRW(p.netProfit)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">순이익률</div>
                      <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                        {p.netMarginRate.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>
                      초기투자금:{' '}
                      <strong className="font-mono-num text-slate-800">
                        {formatKRW(p.initialInvestment)}
                      </strong>
                      ({p.initialStockUnits}개)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>경쟁 {p.competitionRisk}</span>
                    <span aria-hidden="true">·</span>
                    <span>배송 {p.shippingBurden}</span>
                    <span aria-hidden="true">·</span>
                    <span>반품 {p.returnRisk}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onSendToCalculator({
                          productName: p.name,
                          platform: p.platform,
                          purchaseCost: p.purchaseCost,
                          sellingPrice: p.sellingPrice,
                          platformFeeRate: p.platformFeeRate,
                          paymentFeeRate: p.paymentFeeRate,
                          includePaymentFeeInPlatform: p.includePaymentFeeInPlatform,
                          shippingFee: p.shippingFee,
                          packagingFee: p.packagingFee,
                          adCost: p.adCost,
                          returnCostMode: 'fixed',
                          directReturnReserve: p.returnReserve,
                          otherCost: p.otherCost,
                          vatMode: p.vatMode,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      <span>계산기</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSendToStrategy({
                          productName: p.name,
                          category: p.category,
                          platform: p.platform,
                          purchaseCost: p.purchaseCost,
                          sellingPrice: p.sellingPrice,
                          notes: p.notes,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      <span>판매 전략</span>
                    </button>

                    {onSendToDetailPage ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSendToDetailPage({
                            productName: p.name,
                            category: p.category,
                            sellingPrice: p.sellingPrice,
                            features: p.notes || '',
                            targetAudience: '일반 소비자',
                            platform: p.platform === 'coupang' ? 'coupang' : 'smartstore',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                      >
                        <LayoutTemplate className="h-3.5 w-3.5" />
                        <span>상세페이지</span>
                      </button>
                    ) : null}

                    {p.savedStrategy ? (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedStrategyId(strategyOpen ? null : p.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                      >
                        <span>저장된 전략</span>
                        {strategyOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>수정</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteProduct(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>삭제</span>
                    </button>
                  </div>
                </div>

                {strategyOpen && p.savedStrategy ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">저장된 AI 판매 전략 요약</span>
                      <DataTrustTag
                        source={p.savedStrategy.dataSource}
                        verifiedAt={p.savedStrategy.verifiedAt}
                      />
                    </div>
                    <p>
                      <strong>포지셔닝:</strong> {p.savedStrategy.positioning}
                    </p>
                    <p>
                      <strong>추천 상품명:</strong> {p.savedStrategy.productNames.join(' / ')}
                    </p>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <ProductFormModal
        open={modalOpen}
        editingProduct={editingProduct}
        onClose={() => setModalOpen(false)}
        onSave={onSaveProduct}
      />
    </div>
  );
};
