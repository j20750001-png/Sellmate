import React from 'react';
import { formatKRW } from '../utils/profitEngine';

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
  accent?: 'blue' | 'navy' | 'emerald' | 'amber' | 'rose';
}

const ACCENT_FILL: Record<NonNullable<BarDatum['accent']>, string> = {
  blue: '#2563EB',
  navy: '#0F172A',
  emerald: '#16A34A',
  amber: '#D97706',
  rose: '#DC2626',
};

export const HorizontalBarChart: React.FC<{
  data: BarDatum[];
  valueFormatter?: (v: number) => string;
  emptyText?: string;
}> = ({ data, valueFormatter = (v) => v.toLocaleString('ko-KR'), emptyText = '표시할 데이터가 없습니다.' }) => {
  if (data.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">{emptyText}</div>
    );
  }

  const maxAbs = Math.max(1, ...data.map((d) => Math.abs(d.value)));

  return (
    <div className="space-y-3.5">
      {data.map((item) => {
        const pct = Math.min(100, Math.max(2, (Math.abs(item.value) / maxAbs) * 100));
        const fill =
          item.value < 0
            ? ACCENT_FILL.rose
            : ACCENT_FILL[item.accent || 'blue'];
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <div className="min-w-0 truncate font-medium text-slate-800">
                {item.label}
                {item.sublabel ? (
                  <span className="ml-2 text-xs font-normal text-slate-400">
                    {item.sublabel}
                  </span>
                ) : null}
              </div>
              <span className="font-mono-num shrink-0 text-xs font-semibold text-slate-700">
                {valueFormatter(item.value)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-100">
              <div
                className="h-full rounded-sm transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: fill }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ProfitProjectionSvgChart: React.FC<{
  unitProfit: number;
  initialFixedCost: number;
}> = ({ unitProfit, initialFixedCost }) => {
  const milestones = [
    { qty: 10, label: '10개' },
    { qty: 50, label: '50개' },
    { qty: 100, label: '100개' },
    { qty: 300, label: '300개' },
  ];

  const rows = milestones.map((m) => ({
    ...m,
    grossProfit: unitProfit * m.qty,
    netAfterFixed: unitProfit * m.qty - initialFixedCost,
  }));

  const maxVal = Math.max(1000, ...rows.map((r) => Math.abs(r.grossProfit)));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-3 items-end h-44 pt-6 pb-2 border-b border-slate-200">
        {rows.map((row) => {
          const heightPct = Math.max(6, Math.round((Math.abs(row.grossProfit) / maxVal) * 100));
          const positive = row.grossProfit >= 0;
          return (
            <div key={row.qty} className="flex flex-col items-center justify-end h-full gap-2">
              <span
                className={`font-mono-num text-xs font-semibold text-center ${
                  positive ? 'text-slate-900' : 'text-red-600'
                }`}
              >
                {formatKRW(row.grossProfit)}
              </span>
              <div className="w-full max-w-[56px] flex-1 flex items-end justify-center">
                <div
                  className={`w-full rounded-t-md transition-all duration-300 ${
                    positive ? 'bg-blue-600' : 'bg-red-500'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-4 gap-3 text-center">
        {rows.map((row) => (
          <div key={row.qty} className="space-y-0.5">
            <div className="text-xs font-semibold text-slate-700">{row.label} 판매</div>
            {initialFixedCost > 0 ? (
              <div
                className={`font-mono-num text-[11px] ${
                  row.netAfterFixed >= 0 ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                고정비 후 {formatKRW(row.netAfterFixed)}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CostBreakdownStackedBar: React.FC<{
  revenue: number;
  purchaseCost: number;
  fees: number;
  logistics: number;
  adsAndOther: number;
  vat: number;
  netProfit: number;
}> = ({ revenue, purchaseCost, fees, logistics, adsAndOther, vat, netProfit }) => {
  if (revenue <= 0) {
    return <div className="text-xs text-slate-400">판매가를 입력하면 원가 구조가 표시됩니다.</div>;
  }

  const segments = [
    { label: '매입가', value: purchaseCost, color: '#0F172A' },
    { label: '수수료', value: fees, color: '#334155' },
    { label: '배송·포장', value: logistics, color: '#64748B' },
    { label: '광고·반품·기타', value: adsAndOther, color: '#D97706' },
    { label: '부가세', value: vat, color: '#94A3B8' },
    { label: '순이익', value: Math.max(0, netProfit), color: '#2563EB' },
  ].filter((s) => s.value > 0);

  const total = Math.max(
    revenue,
    segments.reduce((acc, cur) => acc + cur.value, 0)
  );

  return (
    <div className="space-y-3">
      <div className="flex h-3.5 w-full overflow-hidden rounded-sm bg-slate-100">
        {segments.map((seg) => (
          <div
            key={seg.label}
            style={{
              width: `${(seg.value / total) * 100}%`,
              backgroundColor: seg.color,
            }}
            title={`${seg.label}: ${formatKRW(seg.value)}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
        {segments.map((seg) => (
          <div key={seg.label} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: seg.color }}
            />
            <span>{seg.label}</span>
            <span className="font-mono-num font-medium text-slate-900">
              {((seg.value / revenue) * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
