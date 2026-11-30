import React, { useMemo, useState } from 'react';
import {
  Trash2,
  ChevronDown,
  ChevronUp,
  Search,
  ArrowUpDown,
  AlertTriangle,
} from 'lucide-react';
import { DataTrustTag } from '../components/DataTrustTag';
import type { AnalysisHistoryItem, HistoryRecordType } from '../types';

interface HistoryPageProps {
  history: AnalysisHistoryItem[];
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
}

const TYPE_LABEL: Record<HistoryRecordType, string> = {
  discovery: 'AI 상품 발굴',
  feasibility: '사업성 종합 진단',
  calculator: '수익 계산',
  competitor: '경쟁 분석',
  strategy: 'AI 판매 전략',
};

export const HistoryPage: React.FC<HistoryPageProps> = ({
  history,
  onDeleteHistory,
  onClearHistory,
}) => {
  const [filter, setFilter] = useState<'all' | HistoryRecordType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = history.filter((item) => {
      if (filter !== 'all' && item.type !== filter) return false;
      if (q) {
        const hay = `${item.title} ${item.summary} ${TYPE_LABEL[item.type]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });
  }, [history, filter, searchQuery, sortOrder]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">분석 기록 ({history.length}건)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            AI 상품 발굴, 사업성 종합 진단, 수익 계산 저장, 경쟁 분석, 판매 전략 이력이 계정별 로컬 저장소에 기록됩니다.
          </p>
        </div>

        {history.length > 0 ? (
          <button
            type="button"
            onClick={onClearHistory}
            className="self-start sm:self-auto rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            전체 기록 비우기
          </button>
        ) : null}
      </div>

      {/* Firebase Disconnected Transparency Notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3 text-xs text-amber-950">
        <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5 leading-relaxed">
          <p className="font-bold">클라우드 DB(Firebase Firestore) 미연결 상태 안내</p>
          <p>
            현재 Firebase 설정이 승인되지 않아 클라우드 저장소 대신 <strong>현재 브라우저의 계정별 로컬 저장소(localStorage)</strong>에만 기록됩니다.
            기기 간 동기화·영구 서버 저장을 위해서는 Firebase 설정 및 UID 보안 규칙 연결이 필요합니다.
          </p>
        </div>
      </div>

      {/* Search, Sort & Type Filter Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="상품명, 분석 제목 또는 요약 검색..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="sm:col-span-4 flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              aria-label="분석 날짜 정렬"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="newest">최신 분석순</option>
              <option value="oldest">오래된 분석순</option>
            </select>
          </div>
        </div>

        {/* Filter Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit max-w-full">
          {(
            [
              { id: 'all', label: '전체' },
              { id: 'discovery', label: 'AI 상품 발굴' },
              { id: 'feasibility', label: '사업성 종합 진단' },
              { id: 'calculator', label: '수익 계산' },
              { id: 'competitor', label: '경쟁 분석' },
              { id: 'strategy', label: 'AI 판매 전략' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-500">
          조건에 일치하는 분석 기록이 없습니다.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">
                        {TYPE_LABEL[item.type]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {item.createdAt.slice(0, 16).replace('T', ' ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <DataTrustTag source={item.dataSource} />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600">{item.summary}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <span>상세 보기</span>
                      {expanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHistory(item.id)}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      aria-label="기록 삭제"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {expanded ? (
                  <pre className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] font-mono text-slate-700 overflow-x-auto max-h-72">
                    {JSON.stringify(item.payload, null, 2)}
                  </pre>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
