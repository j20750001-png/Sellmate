import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { SUBSCRIPTION_PLANS } from '../data/sampleData';
import {
  checkAdminFirestoreDoc,
  getCurrentFirebaseIdToken,
  getFirebaseConnectionSnapshot,
  testConnection,
  type FirebaseConnectionSnapshot,
} from '../firebase';
import { apiService } from '../services/apiService';
import type {
  AdminAccessStatus,
  AdminDashboardOverview,
  AdminMemberSummary,
  SubscriptionPlanId,
  UserAccount,
} from '../types';
import { PLATFORM_FEE_PRESETS } from '../utils/profitEngine';

interface AdminPageProps {
  user: UserAccount;
  adminStatus: AdminAccessStatus;
  onRefreshAdminStatus: () => Promise<AdminAccessStatus>;
  onOpenAuth: () => void;
  onBackToDashboard: () => void;
}

type AdminTab = 'overview' | 'members' | 'operations';

function formatKstDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  const kst = new Date(ms + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 16).replace('T', ' ');
}

function getFeatureLabel(feature: string): string {
  if (feature === 'discovery') return 'AI 상품 발굴';
  if (feature === 'competitor') return '경쟁 상품 분석';
  if (feature === 'strategy') return 'AI 판매 전략';
  if (feature === 'feasibility') return '사업성 종합 진단';
  if (feature === 'detail-page') return '상세페이지 제작';
  return feature;
}

export const AdminPage: React.FC<AdminPageProps> = ({
  user,
  adminStatus,
  onRefreshAdminStatus,
  onOpenAuth,
  onBackToDashboard,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminDashboardOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | SubscriptionPlanId>('all');
  const [selectedMember, setSelectedMember] = useState<AdminMemberSummary | null>(null);

  const [claimSecret, setClaimSecret] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  const [fbConn, setFbConn] = useState<FirebaseConnectionSnapshot>(() =>
    getFirebaseConnectionSnapshot()
  );
  const [adminRuleStatus, setAdminRuleStatus] = useState<{
    checked: boolean;
    registeredInRules: boolean;
    error?: string;
  }>({ checked: false, registeredInRules: false });

  const loadOverview = async () => {
    if (!adminStatus.isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getCurrentFirebaseIdToken(true);
      if (!token) {
        throw new Error('Firebase Authentication ID 토큰을 확인할 수 없습니다.');
      }
      const data = await apiService.getAdminOverview(token);
      setOverview(data);

      const [connSnap, ruleCheck] = await Promise.all([
        testConnection(),
        checkAdminFirestoreDoc(data.verifiedAdminUid),
      ]);
      setFbConn(connSnap);
      setAdminRuleStatus({
        checked: true,
        registeredInRules: ruleCheck.registeredInRules,
        error: ruleCheck.error,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '관리자 데이터를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (adminStatus.isAdmin) {
      void loadOverview();
    } else {
      setOverview(null);
    }
  }, [adminStatus.isAdmin, adminStatus.firebaseUid]);

  const filteredMembers = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.members.filter((m) => {
      if (planFilter !== 'all' && m.planId !== planFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.storeName.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        (m.firebaseUid && m.firebaseUid.toLowerCase().includes(q))
      );
    });
  }, [overview, searchQuery, planFilter]);

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    setClaimLoading(true);
    try {
      const token = await getCurrentFirebaseIdToken(true);
      if (!token) {
        throw new Error('먼저 Google 계정(Firebase Authentication)으로 로그인해 주세요.');
      }
      await apiService.claimAdminAccess(token, claimSecret);
      setClaimSecret('');
      await onRefreshAdminStatus();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : '관리자 권한 등록에 실패했습니다.');
    } finally {
      setClaimLoading(false);
    }
  };

  const handleClaimByEmail = async () => {
    setClaimError(null);
    setClaimLoading(true);
    try {
      const token = await getCurrentFirebaseIdToken(true);
      if (!token) {
        throw new Error('Firebase Authentication 로그인이 필요합니다.');
      }
      const res = await apiService.claimAdminByEmail(token);
      alert(res.message || '최고 관리자로 등록되었습니다. 적용을 위해 로그아웃 후 다시 로그인해 주세요.');
      await onRefreshAdminStatus();
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : '최고 관리자 등록에 실패했습니다.');
    } finally {
      setClaimLoading(false);
    }
  };

  // Security Gate 1: Admin configuration not yet completed -> Safely Locked
  if (!adminStatus.adminConfigured) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <div className="rounded-xl border border-amber-200 bg-white p-6 sm:p-8 space-y-5 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-amber-50 p-2.5 text-amber-700 border border-amber-200 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">관리자 페이지가 안전하게 잠겨 있습니다</h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                관리자 권한 설정(Firebase UID 서버 검증)이 아직 완료되지 않았습니다. 이메일 주소만으로는 관리자 권한이 부여되지 않으며, Firebase 인증이 완료된 운영자 UID 등록 후에만 대시보드가 열립니다.
              </p>
            </div>
          </div>

          {!adminStatus.isFirebaseAuth || !adminStatus.firebaseUid ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-900">
                1단계: Google 계정(Firebase Authentication)으로 로그인
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                현재 상태: {user.isDemo ? '체험 모드' : `${user.email} (${user.authProvider})`} · 관리자 인증을 위해 Firebase Google 로그인이 필요합니다.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Google(Firebase) 로그인 열기
                </button>
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  대시보드로 돌아가기
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">확인된 Firebase Auth UID</span>
                  <button
                    type="button"
                    onClick={() => handleCopyUid(adminStatus.firebaseUid!)}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {copiedUid ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedUid ? '복사됨' : 'UID 복사'}</span>
                  </button>
                </div>
                <div className="font-mono-num text-xs bg-white border border-slate-200 rounded px-3 py-2 text-slate-900 break-all">
                  {adminStatus.firebaseUid}
                </div>
                <p className="text-[11px] text-slate-500">
                  로그인 계정: {adminStatus.email} (이메일 인증: {adminStatus.emailVerified ? '완료' : '미완료'})
                </p>
              </div>

              {adminStatus.email?.toLowerCase() === 'j20750001@gmail.com' ? (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
                    <ShieldCheck className="h-4 w-4 text-blue-600" />
                    <span>내 계정(j20750001@gmail.com) 최고 관리자 즉시 등록</span>
                  </div>
                  <p className="text-xs text-blue-800 leading-relaxed">
                    현재 로그인된 계정이 지정된 관리자 이메일과 일치합니다. 아래 버튼을 누르면 서버에서 현재 Firebase UID를 최고 관리자(Super Admin)로 즉시 바인딩합니다.
                  </p>
                  {claimError ? (
                    <p className="text-xs text-red-600">{claimError}</p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={claimLoading}
                      onClick={handleClaimByEmail}
                      className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 shadow-xs"
                    >
                      {claimLoading ? '등록 중...' : '내 계정(j20750001@gmail.com)을 최고 관리자로 등록'}
                    </button>
                    <button
                      type="button"
                      onClick={onBackToDashboard}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      대시보드로 돌아가기
                    </button>
                  </div>
                </div>
              ) : null}

              <form onSubmit={handleClaimAdmin} className="rounded-lg border border-slate-200 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <KeyRound className="h-4 w-4 text-slate-700" />
                  <span>관리자 마스터 키로 등록 (대체 방법)</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  서버에 설정된 관리자 등록 키(또는 8자 이상 비밀키)를 입력하여 현재 UID를 등록할 수 있습니다.
                </p>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={claimSecret}
                  onChange={(e) => setClaimSecret(e.target.value)}
                  placeholder="관리자 등록 보안 키 (8자 이상)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
                {claimError && adminStatus.email?.toLowerCase() !== 'j20750001@gmail.com' ? (
                  <p className="text-xs text-red-600">{claimError}</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={claimLoading}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {claimLoading ? '검증 중...' : '보안 키로 관리자 등록'}
                  </button>
                  <button
                    type="button"
                    onClick={onBackToDashboard}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    돌아가기
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Security Gate 2: Configured, but current user is NOT a verified admin -> Strict 403 Block
  if (!adminStatus.isAdmin) {
    return (
      <div className="max-w-xl mx-auto py-10">
        <div className="rounded-xl border border-red-200 bg-white p-6 sm:p-8 space-y-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-red-50 p-2.5 text-red-700 border border-red-200 shrink-0">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">관리자 접근 권한이 없습니다 (403)</h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                일반 회원 및 비로그인 사용자는 URL을 직접 입력하더라도 관리자 페이지에 접근할 수 없습니다. 관리자 권한은 서버 측 Firebase Authentication 토큰 및 등록된 UID 검증을 통과해야만 허용됩니다.
              </p>
            </div>
          </div>

          {adminStatus.reason ? (
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
              사유: {adminStatus.reason}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-2">
            {!adminStatus.isFirebaseAuth ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                관리자 계정(Firebase)으로 로그인
              </button>
            ) : null}
            <button
              type="button"
              onClick={onBackToDashboard}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              대시보드로 돌아가기
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Admin Header & Verification Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-blue-700 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              <span>운영자 전용 관리자 대시보드 · 서버 UID 검증 완료</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">SellMate AI 운영 현황 및 회원 관리</h2>
            <p className="text-xs text-slate-500">
              검증된 UID: <span className="font-mono-num text-slate-700">{adminStatus.firebaseUid}</span>
              {' · '}
              {overview?.dataSourceNote ?? '실제 서버 저장소 및 Firebase Auth 기준 실시간 집계'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 self-start sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? '동기화 중...' : '새로고침'}</span>
          </button>
        </div>

        {/* Sub-navigation tabs */}
        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 w-full sm:w-fit">
          {(
            [
              { id: 'overview', label: '운영 대시보드' },
              { id: 'members', label: `회원 관리 (${overview?.members.length ?? 0})` },
              { id: 'operations', label: '서비스 운영 관리' },
            ] as { id: AdminTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 sm:flex-initial rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {!overview ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          실제 서버 운영 지표를 불러오는 중입니다...
        </div>
      ) : null}

      {/* TAB 1: OVERVIEW */}
      {overview && activeTab === 'overview' ? (
        <div className="space-y-6">
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
              <div className="text-xs text-slate-500">전체 가입 회원</div>
              <div className="font-mono-num text-2xl font-bold text-slate-900">
                {overview.stats.totalUsers.toLocaleString('ko-KR')}명
              </div>
              <div className="text-[11px] text-slate-400">실제 서버 등록 계정</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
              <div className="text-xs text-slate-500">오늘 신규 가입자</div>
              <div className="font-mono-num text-2xl font-bold text-blue-600">
                {overview.stats.todaySignups.toLocaleString('ko-KR')}명
              </div>
              <div className="text-[11px] text-slate-400">KST 오늘 기준</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
              <div className="text-xs text-slate-500">무료 회원 수</div>
              <div className="font-mono-num text-2xl font-bold text-slate-900">
                {overview.stats.freeUsers.toLocaleString('ko-KR')}명
              </div>
              <div className="text-[11px] text-slate-400">Free 요금제</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
              <div className="text-xs text-slate-500">유료 회원 수</div>
              <div className="font-mono-num text-2xl font-bold text-emerald-700">
                {overview.stats.paidUsers.toLocaleString('ko-KR')}명
              </div>
              <div className="text-[11px] text-slate-400">Basic · Pro · Business</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
              <div className="text-xs text-slate-500">전체 AI 분석 실행</div>
              <div className="font-mono-num text-2xl font-bold text-slate-900">
                {overview.stats.totalAiAnalyses.toLocaleString('ko-KR')}회
              </div>
              <div className="text-[11px] text-slate-400">누적 실행 집계</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
              <div className="text-xs text-slate-500">이번 달 AI 분석</div>
              <div className="font-mono-num text-2xl font-bold text-blue-600">
                {overview.stats.monthlyAiAnalyses.toLocaleString('ko-KR')}회
              </div>
              <div className="text-[11px] text-slate-400">{overview.monthKey} 기준</div>
            </div>
          </div>

          {/* Plan Distribution + Recent Users */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">요금제별 회원 분포</h3>
                  <p className="text-xs text-slate-500">전체 가입 회원 {overview.stats.totalUsers}명 기준</p>
                </div>
                <Users className="h-4 w-4 text-slate-400" />
              </div>

              <div className="space-y-3.5">
                {overview.planDistribution.map((item) => (
                  <div key={item.planId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{item.name}</span>
                      <span className="font-mono-num text-slate-600">
                        {item.count}명 ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          item.planId === 'free' ? 'bg-slate-600' : 'bg-blue-600'
                        }`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">최근 가입 회원</h3>
                  <p className="text-xs text-slate-500">최신 가입 순 최대 8명 표시</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('members')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  전체 회원 보기
                </button>
              </div>

              {overview.recentUsers.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  아직 가입된 회원이 없습니다.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {overview.recentUsers.map((member) => (
                    <div
                      key={member.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {member.name}
                          <span className="text-slate-400 font-normal"> · {member.storeName}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {member.email} · {formatKstDateTime(member.createdAt)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-semibold text-slate-800 uppercase">{member.planId}</div>
                        <div className="font-mono-num text-[11px] text-slate-500">
                          {member.monthlyCount}/{member.monthlyLimit}회
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Recent AI Activities */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">최근 AI 분석 활동</h3>
                <p className="text-xs text-slate-500">
                  실제 서버에서 실행된 상품 발굴·경쟁 분석·판매 전략 호출 기록
                </p>
              </div>
              <Activity className="h-4 w-4 text-slate-400" />
            </div>

            {overview.recentActivities.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                아직 기록된 AI 분석 활동이 없습니다.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {overview.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
                        <span>{getFeatureLabel(act.feature)}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-700 font-medium">{act.actorName}</span>
                        <span className="text-slate-400 font-normal">({act.actorEmail})</span>
                      </div>
                      <p className="text-slate-600 truncate">{act.summary}</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 text-[11px]">
                      <span
                        className={`font-semibold ${
                          act.status === 'success'
                            ? 'text-emerald-700'
                            : act.status === 'insufficient_data'
                            ? 'text-amber-700'
                            : 'text-red-600'
                        }`}
                      >
                        {act.status === 'success'
                          ? '성공'
                          : act.status === 'insufficient_data'
                          ? '데이터 부족'
                          : '오류'}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono-num text-slate-500">
                        {formatKstDateTime(act.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 2: MEMBERS */}
      {overview && activeTab === 'members' ? (
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="이름, 이메일, 스토어명, UID 검색..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
                {(['all', 'free', 'basic', 'pro', 'business'] as const).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setPlanFilter(pid)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      planFilter === pid
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {pid === 'all' ? '전체' : pid.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                조건에 해당하는 회원이 없습니다.
              </div>
            ) : (
              <>
                {/* Desktop / iPad Landscape Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 pr-4 font-semibold">회원 / 스토어</th>
                        <th className="py-2.5 px-3 font-semibold">이메일 · 인증</th>
                        <th className="py-2.5 px-3 font-semibold">가입일</th>
                        <th className="py-2.5 px-3 font-semibold">요금제</th>
                        <th className="py-2.5 px-3 font-semibold">월간 AI 사용량</th>
                        <th className="py-2.5 pl-3 font-semibold text-right">상세</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMembers.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50">
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-slate-900">{m.name}</div>
                            <div className="text-[11px] text-slate-500">{m.storeName}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="text-slate-800">{m.email}</div>
                            <div className="text-[11px] text-slate-400">
                              {m.authProvider === 'firebase' ? 'Firebase 인증' : '서버 세션'}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono-num text-slate-600">
                            {formatKstDateTime(m.createdAt)}
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-800 uppercase">
                            {m.planId}
                          </td>
                          <td className="py-3 px-3 font-mono-num text-slate-800">
                            {m.monthlyCount} / {m.monthlyLimit}회
                            <span className="text-slate-400 ml-1">(누적 {m.lifetimeCount})</span>
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedMember(m)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              상세보기
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile / Compact Card List */}
                <div className="md:hidden divide-y divide-slate-100">
                  {filteredMembers.map((m) => (
                    <div key={m.id} className="py-3 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {m.name} · {m.storeName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">{m.email}</div>
                        </div>
                        <span className="font-semibold text-slate-800 uppercase shrink-0">
                          {m.planId}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          가입 {formatKstDateTime(m.createdAt)} · AI {m.monthlyCount}/{m.monthlyLimit}회
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedMember(m)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                        >
                          상세
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 3: OPERATIONS */}
      {overview && activeTab === 'operations' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* External Service Connection Status */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">핵심 API · Firebase 연결 상태</h3>
                <p className="text-xs text-slate-500">서버 환경 및 실시간 연결 진단 결과</p>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <Server className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">AI API (Gemini)</div>
                      <div className="text-slate-500 mt-0.5">
                        모델: {overview.operations.aiApi.model}
                        {overview.operations.aiApi.lastSuccessAt
                          ? ` · 최근 성공 ${formatKstDateTime(overview.operations.aiApi.lastSuccessAt)}`
                          : ''}
                      </div>
                      {overview.operations.aiApi.lastErrorCode ? (
                        <div className="text-amber-700 mt-0.5">
                          최근 오류: {overview.operations.aiApi.lastErrorCode} (
                          {formatKstDateTime(overview.operations.aiApi.lastErrorAt)})
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      overview.operations.aiApi.configured ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {overview.operations.aiApi.configured ? '연결됨' : '미설정'}
                  </span>
                </div>

                <div className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <Search className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">검색 API (Google Search Grounding)</div>
                      <div className="text-slate-500 mt-0.5">
                        {overview.operations.searchApi.lastSuccessAt
                          ? `최근 검색 성공 ${formatKstDateTime(overview.operations.searchApi.lastSuccessAt)}`
                          : '최근 검색 성공 기록 없음'}
                      </div>
                      {overview.operations.searchApi.lastErrorCode ? (
                        <div className="text-amber-700 mt-0.5">
                          최근 검색 오류: {overview.operations.searchApi.lastErrorCode} (
                          {formatKstDateTime(overview.operations.searchApi.lastErrorAt)})
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      overview.operations.searchApi.supported ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {overview.operations.searchApi.supported ? '지원됨' : '미연결'}
                  </span>
                </div>

                <div className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <Database className="h-4 w-4 text-slate-700 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900">
                        Firebase Auth · Cloud Firestore
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        프로젝트: {overview.operations.firebase.projectId || '-'} · DB:{' '}
                        {overview.operations.firebase.databaseId || '-'}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Firestore 규칙(`/admins/{'{uid}'}`):{' '}
                        {adminRuleStatus.checked
                          ? adminRuleStatus.registeredInRules
                            ? '문서 등록 확인됨'
                            : '미등록 (서버 UID 검증으로 동작 중)'
                          : '확인 중'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      fbConn.firestoreStatus === 'connected' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {fbConn.firestoreStatus === 'connected'
                      ? '연결됨'
                      : fbConn.firestoreStatus === 'offline'
                      ? '오프라인'
                      : '확인 중'}
                  </span>
                </div>
              </div>
            </section>

            {/* Usage Limit Operational Summary */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">사용량 제한 현황</h3>
                <p className="text-xs text-slate-500">
                  {overview.operations.quotaSummary.monthKey} 기준 · 다음 초기화일{' '}
                  {overview.operations.quotaSummary.nextResetDate}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">월간 한도 도달 회원</div>
                  <div className="font-mono-num text-xl font-bold text-slate-900 mt-1">
                    {overview.operations.quotaSummary.limitReachedUserCount}명
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">비로그인 체험 활성 세션</div>
                  <div className="font-mono-num text-xl font-bold text-slate-900 mt-1">
                    {overview.operations.quotaSummary.guestActiveSessions}개
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <div key={plan.id} className="py-2.5 flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{plan.name} 플랜</span>
                    <span className="font-mono-num text-slate-600">
                      월 {plan.aiMonthlyLimit}회 ·{' '}
                      {plan.monthlyPrice === 0
                        ? '무료'
                        : `${plan.monthlyPrice.toLocaleString('ko-KR')}원/월`}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Recent Service Errors */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">최근 서비스 오류 내역</h3>
                <p className="text-xs text-slate-500">
                  실제 서버에서 기록된 AI·검색·API 오류 목록 (최대 25건)
                </p>
              </div>
              <CheckCircle2 className="h-4 w-4 text-slate-400" />
            </div>

            {overview.operations.recentErrors.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                현재 기록된 서비스 오류 내역이 없습니다.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {overview.operations.recentErrors.map((err) => (
                  <div
                    key={err.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-semibold text-slate-900">
                        <span className="font-mono-num text-red-700 mr-2">HTTP {err.statusCode}</span>
                        <span>{err.endpoint}</span>
                        <span className="text-slate-400 font-normal ml-2">({err.code})</span>
                      </div>
                      <p className="text-slate-600 break-words">{err.message}</p>
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
                      {formatKstDateTime(err.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* Member Detail Modal */}
      {selectedMember ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-detail-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="member-detail-title" className="text-base font-bold text-slate-900">
                  회원 상세 정보
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{selectedMember.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">회원명 / 스토어</div>
                  <div className="font-semibold text-slate-900 mt-1">
                    {selectedMember.name} · {selectedMember.storeName}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">요금제 · 주력 채널</div>
                  <div className="font-semibold text-slate-900 mt-1 uppercase">
                    {selectedMember.planId} ·{' '}
                    {PLATFORM_FEE_PRESETS[selectedMember.primaryPlatform]?.label ??
                      selectedMember.primaryPlatform}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">가입 일시</div>
                  <div className="font-mono-num text-slate-900 mt-1">
                    {formatKstDateTime(selectedMember.createdAt)}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <div className="text-slate-500">최근 AI 활동</div>
                  <div className="font-mono-num text-slate-900 mt-1">
                    {formatKstDateTime(selectedMember.lastActiveAt)}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between font-semibold text-slate-900">
                  <span>이번 달 AI 사용량 내역</span>
                  <span className="font-mono-num">
                    {selectedMember.monthlyCount} / {selectedMember.monthlyLimit}회 (누적{' '}
                    {selectedMember.lifetimeCount}회)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded bg-slate-50 p-2">
                    <div className="text-[11px] text-slate-500">상품 발굴</div>
                    <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                      {selectedMember.breakdown.discovery}회
                    </div>
                  </div>
                  <div className="rounded bg-slate-50 p-2">
                    <div className="text-[11px] text-slate-500">경쟁 분석</div>
                    <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                      {selectedMember.breakdown.competitor}회
                    </div>
                  </div>
                  <div className="rounded bg-slate-50 p-2">
                    <div className="text-[11px] text-slate-500">판매 전략</div>
                    <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                      {selectedMember.breakdown.strategy}회
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                <div className="text-slate-500">계정 ID / Firebase UID</div>
                <div className="font-mono-num text-[11px] text-slate-800 break-all">
                  ID: {selectedMember.id}
                  {selectedMember.firebaseUid ? ` · Firebase UID: ${selectedMember.firebaseUid}` : ''}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedMember(null)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
