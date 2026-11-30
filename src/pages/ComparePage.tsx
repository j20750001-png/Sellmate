import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckSquare, Square } from 'lucide-react';
import { DataTrustTag } from '../components/DataTrustTag';
import type { CompareWeights, ProductRecord, RiskLevel } from '../types';
import { formatKRW, PLATFORM_FEE_PRESETS } from '../utils/profitEngine';

interface ComparePageProps {
  products: ProductRecord[];
}

function riskToScore(risk: RiskLevel): number {
  if (risk === '낮음') return 100;
  if (risk === '보통') return 60;
  return 25;
}

export const ComparePage: React.FC<ComparePageProps> = ({ products }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    products.slice(0, 4).map((p) => p.id)
  );
  const [weights, setWeights] = useState<CompareWeights>({
    profitWeight: 35,
    capitalEfficiencyWeight: 25,
    lowCompetitionWeight: 20,
    lowLogisticsRiskWeight: 20,
  });

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 10) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.includes(p.id)).slice(0, 10),
    [products, selectedIds]
  );

  const rankedProducts = useMemo(() => {
    if (selectedProducts.length === 0) return [];
    const totalWeight =
      weights.profitWeight +
      weights.capitalEfficiencyWeight +
      weights.lowCompetitionWeight +
      weights.lowLogisticsRiskWeight;
    const norm = totalWeight > 0 ? totalWeight : 100;

    const maxInvestment = Math.max(1, ...selectedProducts.map((p) => p.initialInvestment));
    const maxMargin = Math.max(1, ...selectedProducts.map((p) => Math.max(0, p.netMarginRate)));

    return selectedProducts
      .map((p) => {
        const profitScore = (Math.max(0, p.netMarginRate) / maxMargin) * 100;
        const capitalScore =
          (1 - p.initialInvestment / (maxInvestment * 1.1)) * 100;
        const competitionScore = riskToScore(p.competitionRisk);
        const logisticsScore =
          (riskToScore(p.shippingBurden) + riskToScore(p.returnRisk)) / 2;

        const weightedFit =
          (profitScore * weights.profitWeight +
            capitalScore * weights.capitalEfficiencyWeight +
            competitionScore * weights.lowCompetitionWeight +
            logisticsScore * weights.lowLogisticsRiskWeight) /
          norm;

        return {
          product: p,
          weightedFit: Math.round(weightedFit),
        };
      })
      .sort((a, b) => b.weightedFit - a.weightedFit);
  }, [selectedProducts, weights]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-2.5 text-xs text-amber-950">
        <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>비교 판단 유의사항:</strong> 순이익률이나 개당 순이익이 높더라도 경쟁 위험, 배송 파손 부담, 반품 리스크가 높으면 실제 운영 수익성이 급감할 수 있습니다. 아래 우선순위 가중치를 조정해 본인의 자본·운영 여건에 맞는 상품을 선별하세요.
        </p>
      </div>

      {/* Product Selector (up to 10) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              비교할 상품 선택 (최대 10개 · 현재 {selectedProducts.length}/10개)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              보관함에 저장된 상품 중 비교할 후보를 선택하세요.
            </p>
          </div>
          {selectedIds.length > 0 ? (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              선택 해제
            </button>
          ) : null}
        </div>

        {products.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            보관함에 비교할 상품이 없습니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {products.map((p) => {
              const checked = selectedIds.includes(p.id);
              const disabled = !checked && selectedIds.length >= 10;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleProduct(p.id)}
                  className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors ${
                    checked
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 truncate">{p.name}</div>
                    <div className="font-mono-num text-[11px] text-slate-500 mt-0.5">
                      순이익 {formatKRW(p.netProfit)} · {p.netMarginRate.toFixed(1)}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* User Priority Weights */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">내 의사결정 우선순위 설정</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            수익성 외에 초기 투자금, 경쟁 위험, 배송·반품 안정성 중 중요하게 보는 비중을 직접 조절합니다.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              key: 'profitWeight' as const,
              label: '수익성 (마진율)',
              value: weights.profitWeight,
            },
            {
              key: 'capitalEfficiencyWeight' as const,
              label: '초기 자본 부담 최소화',
              value: weights.capitalEfficiencyWeight,
            },
            {
              key: 'lowCompetitionWeight' as const,
              label: '낮은 경쟁 위험 선호',
              value: weights.lowCompetitionWeight,
            },
            {
              key: 'lowLogisticsRiskWeight' as const,
              label: '낮은 배송·반품 리스크',
              value: weights.lowLogisticsRiskWeight,
            },
          ].map((item) => (
            <div key={item.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{item.label}</span>
                <span className="font-mono-num font-bold text-blue-700">{item.value}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={item.value}
                onChange={(e) =>
                  setWeights((prev) => ({
                    ...prev,
                    [item.key]: Number(e.target.value),
                  }))
                }
                className="w-full accent-blue-600"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Comparison Matrix Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">다차원 상품 비교표</h3>
          <span className="text-xs text-slate-500">사용자 설정 가중치 기준 정렬</span>
        </div>

        {rankedProducts.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            비교할 상품을 1개 이상 선택해 주세요.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">상품명 / 출처</th>
                  <th className="py-3 px-3 text-right">매입가</th>
                  <th className="py-3 px-3 text-right">판매가</th>
                  <th className="py-3 px-3 text-right">순이익</th>
                  <th className="py-3 px-3 text-right">마진율</th>
                  <th className="py-3 px-3 text-right">초기 투자금</th>
                  <th className="py-3 px-3 text-center">경쟁 위험</th>
                  <th className="py-3 px-3 text-center">배송 부담</th>
                  <th className="py-3 px-3 text-center">반품 위험</th>
                  <th className="py-3 px-4 text-right">우선순위 적합도</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rankedProducts.map(({ product: p, weightedFit }) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-[260px]">
                      <div className="font-semibold text-slate-900 truncate">{p.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <span>{PLATFORM_FEE_PRESETS[p.platform].label.split(' ')[0]}</span>
                        <span aria-hidden="true">·</span>
                        <DataTrustTag source={p.dataSource} />
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {formatKRW(p.purchaseCost)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-900">
                      {formatKRW(p.sellingPrice)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono-num font-bold ${
                        p.netProfit >= 0 ? 'text-blue-700' : 'text-red-600'
                      }`}
                    >
                      {formatKRW(p.netProfit)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold text-slate-900">
                      {p.netMarginRate.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {formatKRW(p.initialInvestment)}
                      <div className="text-[11px] text-slate-400">({p.initialStockUnits}개)</div>
                    </td>
                    <td
                      className={`py-3 px-3 text-center text-xs font-semibold ${
                        p.competitionRisk === '높음'
                          ? 'text-red-600'
                          : p.competitionRisk === '보통'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {p.competitionRisk}
                    </td>
                    <td
                      className={`py-3 px-3 text-center text-xs font-semibold ${
                        p.shippingBurden === '높음'
                          ? 'text-red-600'
                          : p.shippingBurden === '보통'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {p.shippingBurden}
                    </td>
                    <td
                      className={`py-3 px-3 text-center text-xs font-semibold ${
                        p.returnRisk === '높음'
                          ? 'text-red-600'
                          : p.returnRisk === '보통'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {p.returnRisk}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900">
                      {weightedFit} / 100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
