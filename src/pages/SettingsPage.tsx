import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Shield, Server, Database } from 'lucide-react';
import { apiService, type ServerHealthStatus } from '../services/apiService';
import { authService } from '../services/authService';
import type { MenuId, PlatformId, UserAccount, UserSettings, VatMode } from '../types';
import { PLATFORM_FEE_PRESETS } from '../utils/profitEngine';

interface SettingsPageProps {
  user: UserAccount;
  settings: UserSettings;
  onSaveSettings: (next: UserSettings) => void;
  onRestoreSampleProducts: () => void;
  onResetCurrentUserData: () => void;
  onOpenAuth: () => void;
  onNavigate?: (menu: MenuId) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  settings,
  onSaveSettings,
  onRestoreSampleProducts,
  onResetCurrentUserData,
  onOpenAuth,
  onNavigate,
}) => {
  const [draft, setDraft] = useState<UserSettings>(settings);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [health, setHealth] = useState<ServerHealthStatus | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const checkServer = async () => {
    setHealthError(null);
    try {
      const status = await apiService.checkHealth();
      setHealth(status);
    } catch (err) {
      setHealthError(err instanceof Error ? err.message : '서버 상태를 확인할 수 없습니다.');
    }
  };

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    void checkServer();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    setSavedMsg('기본 계산 및 운영 설정이 저장되었습니다.');
    setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Admin Quick Access */}
      <section className="rounded-xl border border-blue-200 bg-blue-50/60 p-6 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">운영자 전용 관리자 센터 (Admin Center)</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                전체 회원 통계, AI 사용량 모니터링, 시스템 상태 확인 및 최고 관리자 권한 설정
              </p>
            </div>
          </div>
          {onNavigate ? (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shadow-sm shrink-0"
            >
              관리자 페이지 이동
            </button>
          ) : null}
        </div>
      </section>

      {/* Default Calculation Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">기본 계산 및 판매자 설정</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            새 수익 계산이나 상품 등록 시 기본으로 적용되는 기준값을 설정합니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              기본 판매 플랫폼
            </label>
            <select
              value={draft.defaultPlatform}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  defaultPlatform: e.target.value as PlatformId,
                }))
              }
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
              기본 부가세 처리 방식
            </label>
            <select
              value={draft.defaultVatMode}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  defaultVatMode: e.target.value as VatMode,
                }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="general">일반과세자 (매출-매입 공제)</option>
              <option value="simplified">간이과세자 (매출 1.5%)</option>
              <option value="none">면세 / 부가세 미반영</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              기본 포장비 (원)
            </label>
            <input
              type="number"
              min={0}
              value={draft.defaultPackagingFee}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  defaultPackagingFee: Number(e.target.value),
                }))
              }
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              기본 예상 반품률 (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={draft.defaultReturnRate}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  defaultReturnRate: Number(e.target.value),
                }))
              }
              className="font-mono-num w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 flex items-center justify-between pt-2">
            {savedMsg ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {savedMsg}
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              설정 저장
            </button>
          </div>
        </form>
      </section>

      {/* Real Integration Status (Honest Transparency) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">시스템 및 외부 연동 상태</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              실제 연결된 기능과 향후 3~4차 확장 예정인 기능을 투명하게 표시합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={checkServer}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>상태 새로고침</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100 text-xs">
          <div className="py-3 flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Server className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">서버 측 Gemini AI API 연동</div>
                <p className="text-slate-500 mt-0.5">
                  API 키는 서버 환경변수(process.env.GEMINI_API_KEY)로만 관리되며 브라우저에 노출되지 않습니다.
                </p>
                {healthError ? (
                  <p className="text-red-600 mt-1">{healthError}</p>
                ) : null}
              </div>
            </div>
            <span
              className={`font-semibold whitespace-nowrap ${
                health?.geminiConfigured ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {health
                ? health.geminiConfigured
                  ? `연결됨 (${health.model})`
                  : '서버 키 미설정'
                : '확인 중...'}
            </span>
          </div>

          <div className="py-3 flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Shield className="h-4 w-4 text-slate-700 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">
                  Firebase Authentication · Cloud Firestore
                </div>
                <p className="text-slate-500 mt-0.5 leading-relaxed">
                  {health?.firebaseConfigured
                    ? `Firebase 프로젝트(${health.firebaseProjectId})가 연결되어 있으며, Google 계정 로그인 시 Firebase ID 토큰 검증 및 Firestore 보안 규칙(${user.authProvider})이 적용됩니다.`
                    : `현재 Firebase 연결 상태를 확인 중이거나 미연결 상태(${user.authProvider})입니다.`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`font-semibold whitespace-nowrap ${
                  authService.isFirebaseConnected() || health?.firebaseConfigured
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {authService.isFirebaseConnected() || health?.firebaseConfigured
                  ? '연결됨'
                  : '미연결'}
              </span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                계정 전환
              </button>
            </div>
          </div>

          <div className="py-3 flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Database className="h-4 w-4 text-slate-700 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">
                  Google 검색 그라운딩 · 정기 결제 연동
                </div>
                <p className="text-slate-500 mt-0.5">
                  AI 상품 발굴 시 Google 검색 그라운딩을 사용하며, 유료 요금제 실결제(PG)는 준비 중입니다.
                </p>
              </div>
            </div>
            <span
              className={`font-semibold whitespace-nowrap ${
                health?.searchGroundingSupported ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {health?.searchGroundingSupported ? '검색 지원 (결제 준비 중)' : '확인 중'}
            </span>
          </div>
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">계정 데이터 관리</h2>
        <p className="text-xs text-slate-500">
          현재 활성 계정: <strong>{user.name}</strong> ({user.email}) · 사용자 ID 기준 데이터 독립 보관 중
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRestoreSampleProducts}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            샘플 상품 데이터 복원
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              현재 계정 데이터 전체 초기화
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetCurrentUserData();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                초기화 확정
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-600"
              >
                취소
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
