import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Sparkles, Archive, AlertCircle, CreditCard } from 'lucide-react';
import { HorizontalBarChart } from '../components/Charts';
import { DataTrustTag } from '../components/DataTrustTag';
import type {
  AnalysisHistoryItem,
  MenuId,
  PlatformId,
  ProductRecord,
  ProfitInputs,
  SubscriptionPlan,
  UsageState,
} from '../types';
import {
  calculateProfitBreakdown,
  formatKRW,
  PLATFORM_FEE_PRESETS,
} from '../utils/profitEngine';

interface DashboardPageProps {
  products: ProductRecord[];
  history: AnalysisHistoryItem[];
  usage: UsageState;
  activePlan: SubscriptionPlan;
  onNavigate: (menu: MenuId) => void;
  onSendToCalculator: (inputs: Partial<ProfitInputs>) => void;
  onClearSampleProducts: () => void;
  onRestoreSampleProducts: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  products,
  history,
  usage,
  activePlan,
  onNavigate,
  onSendToCalculator,
  onClearSampleProducts,
  onRestoreSampleProducts,
}) => {
  const [quickPlatform, setQuickPlatform] = useState<PlatformId>('smartstore');
  const [quickPurchase, setQuickPurchase] = useState<number>(6500);
  const [quickSelling, setQuickSelling] = useState<number>(19900);
  const [quickShipping, setQuickShipping] = useState<number>(3000);
  const [quickAdCost, setQuickAdCost] = useState<number>(1500);

  const preset = PLATFORM_FEE_PRESETS[quickPlatform];

  const quickResult = useMemo(
    () =>
      calculateProfitBreakdown({
        productName: '빠른 수익 계산',
        platform: quickPlatform,
        purchaseCost: quickPurchase,
        sellingPrice: quickSelling,
        platformFeeRate: preset.platformFeeRate,
        paymentFeeRate: preset.paymentFeeRate,
        includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
        shippingFee: quickShipping,
        packagingFee: 500,
        adCost: quickAdCost,
        returnCostMode: 'fixed',
        returnRate: 0,
        returnLossPerUnit: 0,
        directReturnReserve: 200,
        otherCost: 0,
        vatMode: 'general',
        purchaseVatDeductible: true,
        initialFixedCost: 0,
        targetNetProfit: 5000,
        targetMarginRate: 25,
      }),
    [quickPlatform, quickPurchase, quickSelling, quickShipping, quickAdCost, preset]
  );

  const sampleCount = products.filter((p) => p.dataSource === '샘플 데이터').length;
  const totalAnalyzedCount = products.length + history.length;

  const avgMarginRate = useMemo(() => {
    if (products.length === 0) return 0;
    const sum = products.reduce((acc, p) => acc + p.netMarginRate, 0);
    return sum / products.length;
  }, [products]);

  const categoryStats = useMemo(() => {
    const map = new Map<string, { count: number; marginSum: number }>();
    products.forEach((p) => {
      const cur = map.get(p.category) ?? { count: 0, marginSum: 0 };
      map.set(p.category, {
        count: cur.count + 1,
        marginSum: cur.marginSum + p.netMarginRate,
      });
    });
    return Array.from(map.entries())
      .map(([label, stat]) => ({
        label,
        value: stat.count,
        sublabel: `평균 마진 ${(stat.marginSum / stat.count).toFixed(1)}%`,
        accent: 'blue' as const,
      }))
      .sort((a, b) => b.value - a.value);
  }, [products]);

  const recommendedList = useMemo(() => {
    return [...products]
      .sort((a, b) => b.netMarginRate - a.netMarginRate)
      .slice(0, 4);
  }, [products]);

  const hasSampleData = sampleCount > 0;

  return (
    <div className="space-y-6">
      {/* Hero Workspace Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-blue-700">
            SellMate AI · Find Products. Calculate Profits. Sell Smarter.
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight text-balance">
            상품 발굴부터 정밀 순이익 검증까지 한 화면에서 의사결정하세요
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            모든 수치에는 데이터 출처(실제 사용자 입력, 공식 자료, AI 추정치, 샘플 데이터)가 명시되며, 수수료·부가세 중복 차감 없이 실제 예상 순이익을 계산합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('discovery')}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" />
            <span>AI 상품 발굴 시작</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('calculator')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Calculator className="h-4 w-4" />
            <span>수익 계산기</span>
          </button>
        </div>
      </section>

      {/* Sample Data Transparency Notice */}
      {hasSampleData ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-amber-900">
            <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              현재 보관함에는 체험용 <strong>샘플 데이터 {sampleCount}건</strong>이 포함되어 있습니다. 실제 판매 데이터가 아니며, 직접 상품을 등록하거나 비울 수 있습니다.
            </span>
          </div>
          <button
            type="button"
            onClick={onClearSampleProducts}
            className="self-start sm:self-auto rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
          >
            샘플 데이터 비우기
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-xs text-slate-600">
            샘플 데이터가 비워져 있습니다. 실제 등록/발굴한 상품 데이터만 표시 중입니다.
          </span>
          <button
            type="button"
            onClick={onRestoreSampleProducts}
            className="self-start sm:self-auto rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            샘플 데이터 다시 불러오기
          </button>
        </div>
      )}

      {/* Monthly AI Usage & Remaining Quota Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">월간 AI 분석 사용량</span>
            <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
              {activePlan.name} 요금제
            </span>
            <span className="text-[11px] text-slate-500">
              매월 1일 초기화 ({usage.nextResetDate || '다음 달 1일'})
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-mono-num text-lg font-bold text-slate-900">
              {usage.aiAnalysisCount} / {usage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit}회 사용
            </span>
            <span
              className={`font-mono-num text-sm font-bold ${
                Math.max(0, (usage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit) - usage.aiAnalysisCount) === 0
                  ? 'text-red-600'
                  : 'text-blue-700'
              }`}
            >
              남은 횟수{' '}
              {Math.max(
                0,
                (usage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit) - usage.aiAnalysisCount
              )}
              회
            </span>
          </div>
          <p className="text-xs text-slate-500">
            집계 대상: 상품 발굴({usage.breakdown?.discovery ?? 0}) · 경쟁 분석(
            {usage.breakdown?.competitor ?? 0}) · 판매 전략({usage.breakdown?.strategy ?? 0}) ·{' '}
            <span className="text-emerald-700 font-medium">수익 계산기는 무제한</span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0 lg:w-[320px]">
          <div className="flex-1 space-y-1.5">
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  Math.max(
                    0,
                    (usage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit) - usage.aiAnalysisCount
                  ) === 0
                    ? 'bg-red-600'
                    : 'bg-blue-600'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      (usage.aiAnalysisCount /
                        Math.max(1, usage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit)) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>요금제 확인</span>
          </button>
        </div>
      </section>

      {/* 4-column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">총 분석 상품·기록</div>
          <div className="font-mono-num text-2xl font-bold text-slate-900">
            {totalAnalyzedCount}건
          </div>
          <div className="text-xs text-slate-500">
            상품 {products.length}건 · 기록 {history.length}건
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">저장된 상품</div>
          <div className="font-mono-num text-2xl font-bold text-slate-900">
            {products.length}개
          </div>
          <div className="text-xs text-slate-500">
            즐겨찾기 {products.filter((p) => p.favorite).length}개 · 샘플 {sampleCount}개
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">평균 예상 순이익률</div>
          <div className="font-mono-num text-2xl font-bold text-blue-700">
            {avgMarginRate.toFixed(1)}%
          </div>
          <DataTrustTag
            source={
              sampleCount === products.length && products.length > 0
                ? '샘플 데이터'
                : '실제 사용자 입력'
            }
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">최근 수익성 최고 상품</div>
          <div className="text-sm font-bold text-slate-900 truncate">
            {recommendedList[0]?.name ?? '등록된 상품 없음'}
          </div>
          <div className="font-mono-num text-xs text-emerald-700 font-semibold">
            {recommendedList[0]
              ? `개당 ${formatKRW(recommendedList[0].netProfit)} (${recommendedList[0].netMarginRate.toFixed(1)}%)`
              : '상품을 등록해 수익성을 확인하세요'}
          </div>
        </div>
      </section>

      {/* Main Split: Quick Calculator + Category Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Quick Profit Calculator */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">빠른 수익 계산</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                일반과세자·포장비 500원·반품충당금 200원 기준 즉시 시뮬레이션
              </p>
            </div>
            <DataTrustTag source="실제 사용자 입력" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">플랫폼</label>
              <select
                value={quickPlatform}
                onChange={(e) => setQuickPlatform(e.target.value as PlatformId)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
              >
                {Object.values(PLATFORM_FEE_PRESETS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label.split(' ')[0]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">매입가(원)</label>
              <input
                type="number"
                min={0}
                value={quickPurchase}
                onChange={(e) => setQuickPurchase(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">판매가(원)</label>
              <input
                type="number"
                min={0}
                value={quickSelling}
                onChange={(e) => setQuickSelling(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">배송비(원)</label>
              <input
                type="number"
                min={0}
                value={quickShipping}
                onChange={(e) => setQuickShipping(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">광고비(원)</label>
              <input
                type="number"
                min={0}
                value={quickAdCost}
                onChange={(e) => setQuickAdCost(Number(e.target.value))}
                className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-lg bg-slate-50 border border-slate-200 p-4">
            <div>
              <div className="text-xs text-slate-500">상품당 순이익</div>
              <div
                className={`font-mono-num text-lg font-bold mt-0.5 ${
                  quickResult.netProfit >= 0 ? 'text-blue-700' : 'text-red-600'
                }`}
              >
                {formatKRW(quickResult.netProfit)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">순이익률</div>
              <div className="font-mono-num text-lg font-bold text-slate-900 mt-0.5">
                {quickResult.netMarginRate.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">수수료 합계</div>
              <div className="font-mono-num text-base font-semibold text-slate-800 mt-0.5">
                {formatKRW(quickResult.platformFeeAmount + quickResult.paymentFeeAmount)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">100개 판매 이익</div>
              <div className="font-mono-num text-base font-semibold text-slate-800 mt-0.5">
                {formatKRW(quickResult.profit100)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>{preset.sourceLabel}</span>
            <button
              type="button"
              onClick={() =>
                onSendToCalculator({
                  platform: quickPlatform,
                  purchaseCost: quickPurchase,
                  sellingPrice: quickSelling,
                  platformFeeRate: preset.platformFeeRate,
                  paymentFeeRate: preset.paymentFeeRate,
                  includePaymentFeeInPlatform: preset.includePaymentFeeInPlatform,
                  shippingFee: quickShipping,
                  adCost: quickAdCost,
                })
              }
              className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              <span>전체 수익 계산기에서 세부 조정</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* Category Analysis Breakdown */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">카테고리별 분석 현황</h3>
              <p className="text-xs text-slate-500 mt-0.5">보관함 기준 카테고리 분포</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('vault')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              보관함 전체 보기
            </button>
          </div>

          <div className="flex-1">
            <HorizontalBarChart
              data={categoryStats}
              valueFormatter={(v) => `${v}개`}
              emptyText="저장된 상품이 없어 카테고리 분포를 표시할 수 없습니다."
            />
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>최대 10개 상품 다차원 비교 가능</span>
            <button
              type="button"
              onClick={() => onNavigate('compare')}
              className="font-semibold text-slate-800 hover:text-blue-700"
            >
              상품 비교로 이동 →
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Split: Recommended Products + Recent History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">검토 중인 추천·보유 상품</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                순이익률 상위 상품 목록 (출처 구분 표시)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('vault')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>관리하기</span>
            </button>
          </div>

          {recommendedList.length === 0 ? (
            <div className="py-10 text-center space-y-3 border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm text-slate-500">
                아직 저장된 상품이 없습니다. AI 상품 발굴이나 수익 계산기에서 첫 상품을 추가해 보세요.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('discovery')}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                AI 상품 발굴 시작
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recommendedList.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="font-semibold text-sm text-slate-900 truncate">
                      {item.name}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{PLATFORM_FEE_PRESETS[item.platform].label}</span>
                      <span aria-hidden="true">·</span>
                      <DataTrustTag source={item.dataSource} verifiedAt={item.verifiedAt} />
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="font-mono-num text-sm font-bold text-slate-900">
                        {formatKRW(item.netProfit)}
                      </div>
                      <div className="font-mono-num text-xs text-blue-700 font-medium">
                        마진 {item.netMarginRate.toFixed(1)}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSendToCalculator({
                          productName: item.name,
                          platform: item.platform,
                          purchaseCost: item.purchaseCost,
                          sellingPrice: item.sellingPrice,
                          platformFeeRate: item.platformFeeRate,
                          paymentFeeRate: item.paymentFeeRate,
                          includePaymentFeeInPlatform: item.includePaymentFeeInPlatform,
                          shippingFee: item.shippingFee,
                          packagingFee: item.packagingFee,
                          adCost: item.adCost,
                          returnCostMode: 'fixed',
                          directReturnReserve: item.returnReserve,
                          otherCost: item.otherCost,
                          vatMode: item.vatMode,
                        })
                      }
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      계산기 열기
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">최근 분석 기록</h3>
              <p className="text-xs text-slate-500 mt-0.5">발굴·계산·경쟁·전략 이력</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              전체 기록 →
            </button>
          </div>

          {history.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              최근 분석 기록이 없습니다.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {history.slice(0, 5).map((h) => (
                <div key={h.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {h.title}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                      {h.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{h.summary}</p>
                  <DataTrustTag source={h.dataSource} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
