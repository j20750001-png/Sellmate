import React, { useState } from 'react';
import {
  Check,
  Info,
  Lock,
  ShieldAlert,
  X,
  CalendarClock,
  Sparkles,
  Calculator,
  Loader2,
} from 'lucide-react';
import { SUBSCRIPTION_PLANS } from '../data/sampleData';
import { apiService } from '../services/apiService';
import type { SubscriptionPlan, UsageState, UserAccount } from '../types';

interface PricingPageProps {
  user: UserAccount;
  usage: UsageState;
  savedCount: number;
  onSyncUsage: (nextUsage: UsageState) => void;
  onOpenAuth: () => void;
}

export const PricingPage: React.FC<PricingPageProps> = ({
  user,
  usage,
  savedCount,
  onSyncUsage,
  onOpenAuth,
}) => {
  const [upgradingPlanId, setUpgradingPlanId] = useState<string | null>(null);
  const [paymentModal, setPaymentModal] = useState<{
    plan: SubscriptionPlan;
    message: string;
  } | null>(null);

  const activePlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === usage.planId) ?? SUBSCRIPTION_PLANS[0];
  const monthlyLimit = usage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit;
  const remainingQuota = Math.max(0, monthlyLimit - usage.aiAnalysisCount);
  const usagePercent = Math.min(
    100,
    Math.round((usage.aiAnalysisCount / Math.max(1, monthlyLimit)) * 100)
  );
  const nextResetDate = usage.nextResetDate || '매월 1일';
  const breakdown = usage.breakdown ?? { discovery: 0, competitor: 0, strategy: 0 };

  const handleUpgradeClick = async (plan: SubscriptionPlan) => {
    setUpgradingPlanId(plan.id);
    try {
      const res = await apiService.requestUpgrade(plan.id);
      if (res.usage) {
        onSyncUsage(res.usage);
      }
      setPaymentModal({
        plan,
        message: res.message,
      });
    } catch {
      setPaymentModal({
        plan,
        message: `${plan.name} 요금제 결제 연동이 현재 준비 중입니다. 결제 완료 전까지 기존 ${activePlan.name} 요금제가 유지됩니다.`,
      });
    } finally {
      setUpgradingPlanId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Test Hypothesis & Payment Status Banner */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex items-start gap-3 text-xs text-blue-950">
        <Info className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <p className="font-semibold">
            SellMate AI 요금제 안내 (초기 테스트용 가설 가격 · 실제 결제 미연결)
          </p>
          <p>
            아래 요금제 가격은 초기 서비스 검증용 가설 가격이며, 현재 실제 카드·간편결제는 연결되어 있지 않습니다.
            AI 상품 발굴 · 경쟁 상품 분석 · AI 판매 전략 생성만 월간 사용량에 포함되며, <strong>수익 계산기는 요금제와 무관하게 무제한</strong> 이용할 수 있습니다.
          </p>
        </div>
      </div>

      {/* Current Usage Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          <div className="space-y-1.5">
            <div className="text-xs text-slate-500">현재 이용 중인 요금제</div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xl font-bold text-slate-900">{activePlan.name}</span>
              <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-xs font-semibold text-blue-700">
                {activePlan.monthlyPrice === 0
                  ? '무료'
                  : `월 ${activePlan.monthlyPrice.toLocaleString('ko-KR')}원`}
              </span>
            </div>
            <div className="text-xs text-slate-500">
              {user.isDemo ? '체험 세션' : `${user.name} (${user.email})`} · {activePlan.audience}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">
                이번 달 AI 사용량 ({usage.monthKey})
              </span>
              <span className="font-mono-num font-bold text-slate-900">
                {usage.aiAnalysisCount} / {monthlyLimit}회
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  remainingQuota === 0 ? 'bg-red-600' : 'bg-blue-600'
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>발굴 {breakdown.discovery} · 경쟁 {breakdown.competitor} · 전략 {breakdown.strategy}</span>
              <span>서버 검증 적용</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs text-slate-500">남은 AI 분석 횟수</div>
            <div
              className={`font-mono-num text-2xl font-bold ${
                remainingQuota === 0 ? 'text-red-600' : 'text-blue-700'
              }`}
            >
              {remainingQuota}회
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <CalendarClock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>매월 1일 초기화 (다음: {nextResetDate})</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">상품 보관함 저장 현황</span>
              <span className="font-mono-num font-bold text-slate-900">
                {savedCount} / {activePlan.maxSavedProducts}개
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-slate-900"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((savedCount / Math.max(1, activePlan.maxSavedProducts)) * 100)
                  )}%`,
                }}
              />
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
              <Calculator className="h-3.5 w-3.5 shrink-0" />
              <span>수익 계산기 · 상품 비교는 횟수 차감 없음</span>
            </div>
          </div>
        </div>

        {remainingQuota === 0 ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-red-900">
            <div className="flex items-start sm:items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-red-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                이번 달 {activePlan.name} 요금제의 AI 분석 한도({monthlyLimit}회)를 모두 사용했습니다.
                매월 1일({nextResetDate})에 자동 초기화되며, 그전까지는 수익 계산기 및 보관함 기능을 무료로 이용하실 수 있습니다.
              </span>
            </div>
          </div>
        ) : null}
      </section>

      {/* 4 Plan Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = plan.id === activePlan.id;
          const isFeatured = plan.id === 'pro';
          const isLoading = upgradingPlanId === plan.id;

          return (
            <div
              key={plan.id}
              className={`rounded-xl border bg-white p-6 flex flex-col justify-between space-y-6 ${
                isCurrent
                  ? 'border-blue-600 ring-1 ring-blue-600'
                  : isFeatured
                  ? 'border-slate-900'
                  : 'border-slate-200'
              }`}
            >
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                    {isCurrent ? (
                      <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                        이용 중
                      </span>
                    ) : isFeatured ? (
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                        추천
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{plan.audience}</p>
                </div>

                <div className="border-y border-slate-100 py-4">
                  <div className="font-mono-num text-2xl font-bold text-slate-900">
                    {plan.monthlyPrice === 0
                      ? '무료'
                      : `${plan.monthlyPrice.toLocaleString('ko-KR')}원`}
                    {plan.monthlyPrice > 0 ? (
                      <span className="text-xs font-normal text-slate-500"> / 월</span>
                    ) : null}
                  </div>
                  <div className="mt-1 text-xs text-slate-600 font-mono-num">
                    월 {plan.aiMonthlyLimit.toLocaleString('ko-KR')}회 AI 분석 · 상품{' '}
                    {plan.maxSavedProducts.toLocaleString('ko-KR')}개
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-700">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isCurrent ? (
                <button
                  type="button"
                  disabled
                  className="w-full rounded-lg bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-500 cursor-default"
                >
                  현재 이용 중인 요금제
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleUpgradeClick(plan)}
                  className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
                    isFeatured
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>{plan.name} 업그레이드</span>
                </button>
              )}
            </div>
          );
        })}
      </section>

      {/* Plan Comparison Table & Upgrade Instructions */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">요금제별 가격 · 기능 비교</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              초기 테스트용 가설 요금표이며, 결제 완료 전까지는 유료 플랜으로 전환되지 않습니다.
            </p>
          </div>
          {user.isDemo ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="self-start sm:self-auto rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              내 계정으로 로그인 / 가입
            </button>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-5 py-3 font-semibold">구분</th>
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <th key={plan.id} className="px-5 py-3 font-semibold text-slate-900">
                    {plan.name}
                    {plan.id === activePlan.id ? ' (현재)' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="px-5 py-3 font-medium text-slate-900">월 요금 (가설)</td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td key={p.id} className="px-5 py-3 font-mono-num font-semibold">
                    {p.monthlyPrice === 0 ? '무료' : `${p.monthlyPrice.toLocaleString('ko-KR')}원`}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-slate-900">월간 AI 분석 횟수</td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td key={p.id} className="px-5 py-3 font-mono-num font-semibold text-blue-700">
                    월 {p.aiMonthlyLimit.toLocaleString('ko-KR')}회
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-slate-900">포함 AI 기능</td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td key={p.id} className="px-5 py-3">
                    상품 발굴 · 경쟁 분석 · 판매 전략
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-slate-900">수익 계산기</td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td key={p.id} className="px-5 py-3 text-emerald-700 font-medium">
                    무제한 (차감 없음)
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-slate-900">상품 보관함 한도</td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td key={p.id} className="px-5 py-3 font-mono-num">
                    최대 {p.maxSavedProducts.toLocaleString('ko-KR')}개
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 font-medium text-slate-900">사용량 초기화 주기</td>
                {SUBSCRIPTION_PLANS.map((p) => (
                  <td key={p.id} className="px-5 py-3">
                    매월 1일 00:00 (KST)
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-800">요금제 변경 및 결제 안내</p>
          <p className="leading-relaxed">
            1. 모든 신규 가입 계정은 기본 <strong>Free 요금제(월 3회 AI 분석)</strong>로 시작하며, 사용량은 서버에서 계정별로 집계됩니다.
          </p>
          <p className="leading-relaxed">
            2. 유료 요금제(Basic · Pro · Business) 업그레이드는 정식 결제 모듈(PG/정기결제) 연동 완료 후 결제 승인이 확인된 계정에 한해 자동 적용됩니다.
          </p>
        </div>
      </section>

      {/* Payment Preparation Modal (Never upgrades without real payment) */}
      {paymentModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-prep-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-blue-600" />
                <h3 id="payment-prep-title" className="text-base font-bold text-slate-900">
                  결제 준비 중 안내
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 space-y-1.5">
                <p className="font-semibold">
                  {paymentModal.plan.name} 요금제 (월{' '}
                  {paymentModal.plan.monthlyPrice.toLocaleString('ko-KR')}원 · 월{' '}
                  {paymentModal.plan.aiMonthlyLimit}회)
                </p>
                <p className="leading-relaxed">{paymentModal.message}</p>
              </div>

              <div className="text-xs text-slate-600 space-y-1.5 leading-relaxed">
                <p>
                  • 현재 선택하신 플랜의 결제는 아직 연동되지 않았으므로,{' '}
                  <strong>계정 등급이 유료 회원으로 변경되지 않았습니다.</strong>
                </p>
                <p>
                  • 현재 적용 중인 <strong>{activePlan.name}</strong> 요금제 기준 남은 AI 분석
                  횟수는 <strong className="font-mono-num">{remainingQuota}회</strong>이며, 매월 1일({nextResetDate})에 초기화됩니다.
                </p>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModal(null)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

