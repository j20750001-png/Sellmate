import React from 'react';
import type { DataSourceType } from '../types';

interface DataTrustTagProps {
  source: DataSourceType;
  verifiedAt?: string;
  className?: string;
}

const SOURCE_TEXT_STYLE: Record<DataSourceType, string> = {
  '실제 사용자 입력': 'text-emerald-700 font-medium',
  '공식 자료': 'text-blue-700 font-medium',
  '외부 데이터 수집': 'text-indigo-700 font-medium',
  'AI 추정치': 'text-amber-700 font-medium',
  '샘플 데이터': 'text-slate-600 font-medium',
};

export const DataTrustTag: React.FC<DataTrustTagProps> = ({
  source,
  verifiedAt,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap ${className}`}
    >
      <span className={SOURCE_TEXT_STYLE[source]}>출처: {source}</span>
      {verifiedAt ? (
        <>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono-num text-slate-400">확인 {verifiedAt}</span>
        </>
      ) : null}
    </span>
  );
};
