import React, { useMemo, useState } from 'react';
import { BookmarkPlus, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import { CostBreakdownStackedBar, ProfitProjectionSvgChart } from '../components/Charts';
import { DataTrustTag } from '../components/DataTrustTag';
import { DEFAULT_PROFIT_INPUTS, PRODUCT_CATEGORIES } from '../data/sampleData';
import type { PlatformId, ProductRecord, ProfitInputs, VatMode } from '../types';
import {
  calculateProfitBreakdown,
  formatKRW,
  PLATFORM_FEE_PRESETS,
} from '../utils/profitEngine';

interface CalculatorPageProps {
  inputs: ProfitInputs;
  onChangeInputs: (next: ProfitInputs) => void;
  onSaveProduct: (product: ProductRecord) => void;
  onRecordHistory: (title: string, summary: string, payload: unknown) => void;
}

export const CalculatorPage: React.FC<CalculatorPageProps> = ({
  inputs,
  onChangeInputs,
  onSaveProduct,
  onRecordHistory,
}) => {
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);
  const [initialStockUnits, setInitialStockUnits] = useState(50);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const result = useMemo(() => calculateProfitBreakdown(inputs), [inputs]);
  const preset = PLATFORM_FEE_PRESETS[inputs.platform];

  const updateField = <K extends keyof ProfitInputs>(key: K, value: ProfitInputs[K]) => {
    onChangeInputs({ ...inputs, [key]: value });
  };

  const handlePlatformSelect = (platform: PlatformId) => {
    const p = PLATFORM_FEE_PRESETS[platform];
    onChangeInputs({
      ...inputs,
      platform,
      platformFeeRate: p.platformFeeRate,
      paymentFeeRate: p.paymentFeeRate,
      includePaymentFeeInPlatform: p.includePaymentFeeInPlatform,
    });
  };

  const handleSaveToVault = () => {
    const now = new Date();
    const verifiedAt = new Date(now.getTime() + 9 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16)
      .replace('T', ' ');

    const productName = inputs.productName.trim() || '이름 없는 수익 계산 상품';

    const record: ProductRecord = {
      id: `calc-prod-${Date.now().toString(36)}`,
      name: productName,
      category,
      platform: inputs.platform,
      purchaseCost: inputs.purchaseCost,
      sellingPrice: inputs.sellingPrice,
      platformFeeRate: inputs.platformFeeRate,
      paymentFeeRate: inputs.paymentFeeRate,
      includePaymentFeeInPlatform: inputs.includePaymentFeeInPlatform,
      shippingFee: inputs.shippingFee,
      packagingFee: inputs.packagingFee,
      adCost: inputs.adCost,
      returnReserve: result.returnCostAmount,
      otherCost: inputs.otherCost,
      vatMode: inputs.vatMode,
      netProfit: result.netProfit,
      netMarginRate: Number(result.netMarginRate.toFixed(1)),
      initialStockUnits: Math.max(1, initialStockUnits),
      initialInvestment: inputs.purchaseCost * Math.max(1, initialStockUnits),
      competitionRisk: '보통',
      shippingBurden: inputs.shippingFee > 4500 ? '높음' : '낮음',
      returnRisk: inputs.returnRate > 5 ? '높음' : '낮음',
      favorite: false,
      notes: `수익 계산기 저장 (BEP ${result.breakEvenUnits ?? '-'}개)`,
      dataSource: '실제 사용자 입력',
      verifiedAt,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    onSaveProduct(record);
    onRecordHistory(
      `수익 계산 저장: ${productName}`,
      `판매가 ${formatKRW(result.revenue)} · 순이익 ${formatKRW(result.netProfit)} (${result.netMarginRate.toFixed(1)}%)`,
      { inputs, result }
    );
    setSavedNotice('상품 보관함과 분석 기록에 저장되었습니다.');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">정밀 수익 계산 엔진</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            입력값 변경 즉시 모든 수익 지표, 손익분기점(BEP), 목표 달성 적정 판매가가 실시간 계산됩니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onChangeInputs(DEFAULT_PROFIT_INPUTS)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>기본값 초기화</span>
          </button>
          <button
            type="button"
            onClick={handleSaveToVault}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span>보관함에 저장</span>
          </button>
        </div>
      </div>

      {savedNotice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{savedNotice}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Input Form */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">비용 및 과세 조건 입력</h3>
            <DataTrustTag source="실제 사용자 입력" />
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">상품명</label>
              <input
                type="text"
                value={inputs.productName}
                onChange={(e) => updateField('productName', e.target.value)}
                placeholder="분석할 상품명을 입력하세요"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  판매 플랫폼 (참고 프리셋)
                </label>
                <select
                  value={inputs.platform}
                  onChange={(e) => handlePlatformSelect(e.target.value as PlatformId)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {Object.values(PLATFORM_FEE_PRESETS).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  저장용 카테고리
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">{preset.note}</p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">매입가 (원)</label>
                <input
                  type="number"
                  min={0}
                  value={inputs.purchaseCost}
                  onChange={(e) => updateField('purchaseCost', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">판매가 (원)</label>
                <input
                  type="number"
                  min={0}
                  value={inputs.sellingPrice}
                  onChange={(e) => updateField('sellingPrice', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-blue-700"
                />
              </div>
            </div>

            {/* Fee Deduplication Guard */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    플랫폼 판매 수수료 (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    step={0.01}
                    value={inputs.platformFeeRate}
                    onChange={(e) => updateField('platformFeeRate', Number(e.target.value))}
                    className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                    disabled={inputs.includePaymentFeeInPlatform}
                    value={inputs.paymentFeeRate}
                    onChange={(e) => updateField('paymentFeeRate', Number(e.target.value))}
                    className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-200 disabled:text-slate-400"
                  />
                </div>
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inputs.includePaymentFeeInPlatform}
                  onChange={(e) =>
                    updateField('includePaymentFeeInPlatform', e.target.checked)
                  }
                  className="mt-0.5"
                />
                <span>
                  <strong>결제 수수료 중복 차감 방지:</strong> 플랫폼 판매 수수료에 결제 수수료가 이미 포함되어 있음 (체크 시 결제 수수료 0원 적용)
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">배송비(원)</label>
                <input
                  type="number"
                  min={0}
                  value={inputs.shippingFee}
                  onChange={(e) => updateField('shippingFee', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">포장비(원)</label>
                <input
                  type="number"
                  min={0}
                  value={inputs.packagingFee}
                  onChange={(e) => updateField('packagingFee', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">광고비(원)</label>
                <input
                  type="number"
                  min={0}
                  value={inputs.adCost}
                  onChange={(e) => updateField('adCost', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">기타비용(원)</label>
                <input
                  type="number"
                  min={0}
                  value={inputs.otherCost}
                  onChange={(e) => updateField('otherCost', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Return Cost Mode */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">반품 예상 비용 계산 방식</span>
                <div className="flex rounded-md bg-slate-200 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => updateField('returnCostMode', 'rate')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      inputs.returnCostMode === 'rate'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    반품률 기준
                  </button>
                  <button
                    type="button"
                    onClick={() => updateField('returnCostMode', 'fixed')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      inputs.returnCostMode === 'fixed'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    개당 금액 직접 입력
                  </button>
                </div>
              </div>

              {inputs.returnCostMode === 'rate' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">예상 반품률 (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      value={inputs.returnRate}
                      onChange={(e) => updateField('returnRate', Number(e.target.value))}
                      className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">
                      반품 1건당 손실액 (원)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={inputs.returnLossPerUnit}
                      onChange={(e) => updateField('returnLossPerUnit', Number(e.target.value))}
                      className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    개당 반품 예상 비용 (원)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={inputs.directReturnReserve}
                    onChange={(e) => updateField('directReturnReserve', Number(e.target.value))}
                    className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>

            {/* VAT Mode */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">부가세 처리 방식</label>
              <select
                value={inputs.vatMode}
                onChange={(e) => updateField('vatMode', e.target.value as VatMode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="general">일반과세자 (매출세액 10% - 매입세액 공제)</option>
                <option value="simplified">간이과세자 (소매업 기준 매출의 1.5%)</option>
                <option value="none">면세 / 부가세 미반영</option>
              </select>
              {inputs.vatMode === 'general' ? (
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={inputs.purchaseVatDeductible}
                    onChange={(e) => updateField('purchaseVatDeductible', e.target.checked)}
                  />
                  매입 세금계산서 수취 가능 (매입가 ÷ 11 매입세액 공제 적용)
                </label>
              ) : null}
            </div>

            {/* BEP & Target Pricing */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <div className="col-span-2 sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  초기 고정비 (샘플·촬영비, 원)
                </label>
                <input
                  type="number"
                  min={0}
                  value={inputs.initialFixedCost}
                  onChange={(e) => updateField('initialFixedCost', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  목표 순이익(원)
                </label>
                <input
                  type="number"
                  min={0}
                  value={inputs.targetNetProfit}
                  onChange={(e) => updateField('targetNetProfit', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  목표 마진율(%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={inputs.targetMarginRate}
                  onChange={(e) => updateField('targetMarginRate', Number(e.target.value))}
                  className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                보관함 저장 시 초도 사입 수량 (개)
              </label>
              <input
                type="number"
                min={1}
                value={initialStockUnits}
                onChange={(e) => setInitialStockUnits(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Right: Real-Time Calculation Outputs */}
        <section className="xl:col-span-7 space-y-6">
          {/* Primary Metric Grid */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-xs text-slate-500">매출 (판매가)</div>
                <div className="font-mono-num text-xl font-bold text-slate-900 mt-1">
                  {formatKRW(result.revenue)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">총비용 (부가세 포함)</div>
                <div className="font-mono-num text-xl font-bold text-slate-900 mt-1">
                  {formatKRW(result.totalCost)}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-xs text-slate-500">상품당 순이익</div>
                <div
                  className={`font-mono-num text-2xl font-bold mt-1 ${
                    result.netProfit >= 0 ? 'text-blue-700' : 'text-red-600'
                  }`}
                >
                  {formatKRW(result.netProfit)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-100 pt-4">
              <div>
                <div className="text-xs text-slate-500">순이익률</div>
                <div
                  className={`font-mono-num text-lg font-bold mt-0.5 ${
                    result.netMarginRate >= 20
                      ? 'text-emerald-700'
                      : result.netMarginRate >= 0
                      ? 'text-slate-900'
                      : 'text-red-600'
                  }`}
                >
                  {result.netMarginRate.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">매출 대비 1차 마진율</div>
                <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5">
                  {result.contributionMarginRate.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">손익분기점 (BEP)</div>
                <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5">
                  {result.breakEvenUnits !== null ? `${result.breakEvenUnits}개` : '적자 구조'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">손익분기 최소 판매가</div>
                <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5">
                  {result.breakEvenPrice !== null ? formatKRW(result.breakEvenPrice) : '-'}
                </div>
              </div>
            </div>

            <CostBreakdownStackedBar
              revenue={result.revenue}
              purchaseCost={result.purchaseCost}
              fees={result.platformFeeAmount + result.paymentFeeAmount}
              logistics={result.shippingFee + result.packagingFee}
              adsAndOther={result.adCost + result.returnCostAmount + result.otherCost}
              vat={result.vatAmount}
              netProfit={result.netProfit}
            />
          </div>

          {/* Target Reverse Pricing & Sales Volume Projection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">목표 달성 역산 적정 판매가</h3>
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs text-slate-500">
                    목표 순이익 ({formatKRW(inputs.targetNetProfit)}) 달성 적정 판매가
                  </div>
                  <div className="font-mono-num text-xl font-bold text-blue-700 mt-1">
                    {result.recommendedPriceForTargetProfit !== null
                      ? formatKRW(result.recommendedPriceForTargetProfit)
                      : '계산 불가'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs text-slate-500">
                    목표 마진율 ({inputs.targetMarginRate}%) 달성 최소 판매가
                  </div>
                  <div className="font-mono-num text-xl font-bold text-slate-900 mt-1">
                    {result.minPriceForTargetMargin !== null
                      ? formatKRW(result.minPriceForTargetMargin)
                      : '목표 마진율 초과'}
                  </div>
                  {result.targetPriceNote ? (
                    <p className="text-xs text-amber-700 mt-1.5">{result.targetPriceNote}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">판매 수량별 예상 누적 이익</h3>
                <span className="text-xs text-slate-400">10 · 50 · 100 · 300개</span>
              </div>
              <ProfitProjectionSvgChart
                unitProfit={result.netProfit}
                initialFixedCost={inputs.initialFixedCost}
              />
            </div>
          </div>

          {/* Itemized Cost Ledger */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">항목별 비용 상세 내역</h3>
            <div className="divide-y divide-slate-100 text-sm">
              {[
                { label: '매입 원가', val: result.purchaseCost },
                {
                  label: `플랫폼 판매 수수료 (${inputs.platformFeeRate}%)`,
                  val: result.platformFeeAmount,
                },
                {
                  label: inputs.includePaymentFeeInPlatform
                    ? '결제 수수료 (판매 수수료에 포함 · 중복 차감 제외)'
                    : `결제 수수료 (${inputs.paymentFeeRate}%)`,
                  val: result.paymentFeeAmount,
                },
                { label: '배송비 부담', val: result.shippingFee },
                { label: '포장비', val: result.packagingFee },
                { label: '개당 광고비', val: result.adCost },
                { label: '반품 예상 충당금', val: result.returnCostAmount },
                { label: '기타 비용', val: result.otherCost },
                {
                  label:
                    inputs.vatMode === 'general'
                      ? `순 납부 부가세 (매출세액 ${formatKRW(result.vatOutputAmount)} - 매입공제 ${formatKRW(result.vatInputCreditAmount)})`
                      : inputs.vatMode === 'simplified'
                      ? '간이과세 부가세 (매출 1.5%)'
                      : '부가세 (미반영)',
                  val: result.vatAmount,
                },
              ].map((row) => (
                <div key={row.label} className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">{row.label}</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatKRW(row.val)}
                  </span>
                </div>
              ))}
              <div className="py-3 flex items-center justify-between gap-4 font-bold text-slate-900">
                <span>총비용 합계</span>
                <span className="font-mono-num">{formatKRW(result.totalCost)}</span>
              </div>
            </div>
          </div>

          {/* Transparent Formulas & Assumptions */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">계산 공식 및 적용 가정</h3>
            </div>
            <div className="space-y-2 text-xs text-slate-700">
              {result.formulas.map((f) => (
                <div key={f.label} className="flex flex-col sm:flex-row sm:gap-2">
                  <span className="font-semibold text-slate-900 shrink-0">{f.label}:</span>
                  <span className="text-slate-600">{f.expression}</span>
                </div>
              ))}
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-3 list-disc pl-4">
              {result.assumptions.map((a, idx) => (
                <li key={idx}>{a}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};
