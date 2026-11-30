import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/sampleData';
import type { DataSourceType, PlatformId, ProductRecord, RiskLevel, VatMode } from '../types';
import { calculateProfitBreakdown, formatKRW, PLATFORM_FEE_PRESETS } from '../utils/profitEngine';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: ProductRecord | null;
  onClose: () => void;
  onSave: (product: ProductRecord) => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  editingProduct,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);
  const [platform, setPlatform] = useState<PlatformId>('smartstore');
  const [purchaseCost, setPurchaseCost] = useState(6000);
  const [sellingPrice, setSellingPrice] = useState(18900);
  const [platformFeeRate, setPlatformFeeRate] = useState(3.63);
  const [paymentFeeRate, setPaymentFeeRate] = useState(1.98);
  const [includePaymentFeeInPlatform, setIncludePaymentFeeInPlatform] = useState(false);
  const [shippingFee, setShippingFee] = useState(3000);
  const [packagingFee, setPackagingFee] = useState(500);
  const [adCost, setAdCost] = useState(1500);
  const [returnReserve, setReturnReserve] = useState(200);
  const [otherCost, setOtherCost] = useState(200);
  const [vatMode, setVatMode] = useState<VatMode>('general');
  const [initialStockUnits, setInitialStockUnits] = useState(50);
  const [competitionRisk, setCompetitionRisk] = useState<RiskLevel>('보통');
  const [shippingBurden, setShippingBurden] = useState<RiskLevel>('낮음');
  const [returnRisk, setReturnRisk] = useState<RiskLevel>('낮음');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setPlatform(editingProduct.platform);
      setPurchaseCost(editingProduct.purchaseCost);
      setSellingPrice(editingProduct.sellingPrice);
      setPlatformFeeRate(editingProduct.platformFeeRate);
      setPaymentFeeRate(editingProduct.paymentFeeRate);
      setIncludePaymentFeeInPlatform(editingProduct.includePaymentFeeInPlatform);
      setShippingFee(editingProduct.shippingFee);
      setPackagingFee(editingProduct.packagingFee);
      setAdCost(editingProduct.adCost);
      setReturnReserve(editingProduct.returnReserve);
      setOtherCost(editingProduct.otherCost);
      setVatMode(editingProduct.vatMode);
      setInitialStockUnits(editingProduct.initialStockUnits);
      setCompetitionRisk(editingProduct.competitionRisk);
      setShippingBurden(editingProduct.shippingBurden);
      setReturnRisk(editingProduct.returnRisk);
      setNotes(editingProduct.notes);
    } else {
      setName('');
      setCategory(PRODUCT_CATEGORIES[0]);
      setPlatform('smartstore');
      setPurchaseCost(6000);
      setSellingPrice(18900);
      setPlatformFeeRate(3.63);
      setPaymentFeeRate(1.98);
      setIncludePaymentFeeInPlatform(false);
      setShippingFee(3000);
      setPackagingFee(500);
      setAdCost(1500);
      setReturnReserve(200);
      setOtherCost(200);
      setVatMode('general');
      setInitialStockUnits(50);
      setCompetitionRisk('보통');
      setShippingBurden('낮음');
      setReturnRisk('낮음');
      setNotes('');
    }
    setError(null);
  }, [open, editingProduct]);

  if (!open) return null;

  const preview = calculateProfitBreakdown({
    productName: name,
    platform,
    purchaseCost,
    sellingPrice,
    platformFeeRate,
    paymentFeeRate,
    includePaymentFeeInPlatform,
    shippingFee,
    packagingFee,
    adCost,
    returnCostMode: 'fixed',
    returnRate: 0,
    returnLossPerUnit: 0,
    directReturnReserve: returnReserve,
    otherCost,
    vatMode,
    purchaseVatDeductible: true,
    initialFixedCost: 0,
    targetNetProfit: 5000,
    targetMarginRate: 25,
  });

  const handlePlatformChange = (next: PlatformId) => {
    setPlatform(next);
    const preset = PLATFORM_FEE_PRESETS[next];
    setPlatformFeeRate(preset.platformFeeRate);
    setPaymentFeeRate(preset.paymentFeeRate);
    setIncludePaymentFeeInPlatform(preset.includePaymentFeeInPlatform);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('상품명을 입력해 주세요.');
      return;
    }
    if (sellingPrice <= 0) {
      setError('판매가는 0원보다 커야 합니다.');
      return;
    }

    const now = new Date();
    const verifiedAt = new Date(now.getTime() + 9 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16)
      .replace('T', ' ');

    const dataSource: DataSourceType = '실제 사용자 입력';

    const record: ProductRecord = {
      id: editingProduct ? editingProduct.id : `prod-${Date.now().toString(36)}`,
      name: name.trim(),
      category,
      platform,
      purchaseCost: Math.max(0, purchaseCost),
      sellingPrice: Math.max(0, sellingPrice),
      platformFeeRate: Math.max(0, platformFeeRate),
      paymentFeeRate: Math.max(0, paymentFeeRate),
      includePaymentFeeInPlatform,
      shippingFee: Math.max(0, shippingFee),
      packagingFee: Math.max(0, packagingFee),
      adCost: Math.max(0, adCost),
      returnReserve: Math.max(0, returnReserve),
      otherCost: Math.max(0, otherCost),
      vatMode,
      netProfit: preview.netProfit,
      netMarginRate: Number(preview.netMarginRate.toFixed(1)),
      initialStockUnits: Math.max(1, initialStockUnits),
      initialInvestment: Math.max(0, purchaseCost) * Math.max(1, initialStockUnits),
      competitionRisk,
      shippingBurden,
      returnRisk,
      favorite: editingProduct ? editingProduct.favorite : false,
      notes: notes.trim(),
      dataSource,
      verifiedAt,
      createdAt: editingProduct ? editingProduct.createdAt : now.toISOString(),
      updatedAt: now.toISOString(),
      savedStrategy: editingProduct?.savedStrategy ?? null,
    };

    onSave(record);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="my-8 w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="product-modal-title" className="text-base font-bold text-slate-900">
            {editingProduct ? '상품 정보 수정' : '새 상품 등록'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">상품명 *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="예: 자석 부착형 모니터 상단 멀티 선반"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">카테고리</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-600 focus:outline-none"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">판매 플랫폼</label>
              <select
                value={platform}
                onChange={(e) => handlePlatformChange(e.target.value as PlatformId)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-600 focus:outline-none"
              >
                {Object.values(PLATFORM_FEE_PRESETS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">매입가 (원)</label>
              <input
                type="number"
                min={0}
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">판매가 (원)</label>
              <input
                type="number"
                min={0}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                플랫폼 판매 수수료 (%)
              </label>
              <input
                type="number"
                min={0}
                max={99}
                step={0.01}
                value={platformFeeRate}
                onChange={(e) => setPlatformFeeRate(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                결제 수수료 (%)
              </label>
              <input
                type="number"
                min={0}
                max={99}
                step={0.01}
                disabled={includePaymentFeeInPlatform}
                value={paymentFeeRate}
                onChange={(e) => setPaymentFeeRate(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 focus:border-blue-600 focus:outline-none"
              />
              <label className="mt-1.5 flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={includePaymentFeeInPlatform}
                  onChange={(e) => setIncludePaymentFeeInPlatform(e.target.checked)}
                />
                판매 수수료에 결제 수수료 포함 (중복 차감 방지)
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">배송비 부담 (원)</label>
              <input
                type="number"
                min={0}
                value={shippingFee}
                onChange={(e) => setShippingFee(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">포장비 + 기타 (원)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  value={packagingFee}
                  onChange={(e) => setPackagingFee(Number(e.target.value))}
                  aria-label="포장비"
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="number"
                  min={0}
                  value={otherCost}
                  onChange={(e) => setOtherCost(Number(e.target.value))}
                  aria-label="기타비용"
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">개당 광고비 (원)</label>
              <input
                type="number"
                min={0}
                value={adCost}
                onChange={(e) => setAdCost(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">반품 충당금 (원)</label>
              <input
                type="number"
                min={0}
                value={returnReserve}
                onChange={(e) => setReturnReserve(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">부가세 처리 방식</label>
              <select
                value={vatMode}
                onChange={(e) => setVatMode(e.target.value as VatMode)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-600 focus:outline-none"
              >
                <option value="general">일반과세자 (매출-매입 공제)</option>
                <option value="simplified">간이과세자 (매출 1.5%)</option>
                <option value="none">면세 / 부가세 미반영</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                초도 사입 수량 (개)
              </label>
              <input
                type="number"
                min={1}
                value={initialStockUnits}
                onChange={(e) => setInitialStockUnits(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">경쟁 위험</label>
              <select
                value={competitionRisk}
                onChange={(e) => setCompetitionRisk(e.target.value as RiskLevel)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="낮음">낮음</option>
                <option value="보통">보통</option>
                <option value="높음">높음</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">배송 부담</label>
                <select
                  value={shippingBurden}
                  onChange={(e) => setShippingBurden(e.target.value as RiskLevel)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="낮음">낮음</option>
                  <option value="보통">보통</option>
                  <option value="높음">높음</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">반품 위험</label>
                <select
                  value={returnRisk}
                  onChange={(e) => setReturnRisk(e.target.value as RiskLevel)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="낮음">낮음</option>
                  <option value="보통">보통</option>
                  <option value="높음">높음</option>
                </select>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">소싱 메모</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="공급처 조건, 차별화 아이디어, 확인 사항 등을 기록하세요."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <div>
              <span className="text-slate-500">예상 개당 순이익 </span>
              <span
                className={`font-mono-num font-bold ${
                  preview.netProfit >= 0 ? 'text-blue-700' : 'text-red-600'
                }`}
              >
                {formatKRW(preview.netProfit)}
              </span>
              <span className="mx-2 text-slate-300">·</span>
              <span className="text-slate-500">순이익률 </span>
              <span className="font-mono-num font-bold text-slate-900">
                {preview.netMarginRate.toFixed(1)}%
              </span>
            </div>
            <div className="text-xs text-slate-500">
              초기 투자금{' '}
              <span className="font-mono-num font-semibold text-slate-800">
                {formatKRW(Math.max(0, purchaseCost) * Math.max(1, initialStockUnits))}
              </span>
            </div>
          </div>

          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {editingProduct ? '수정 저장' : '보관함에 저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
