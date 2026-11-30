import React, { useState } from 'react';
import { X, ShieldCheck, Loader2 } from 'lucide-react';
import {
  getFirebaseConnectionSnapshot,
  signInWithGooglePopup,
  signOutFirebase,
  syncFirebaseUserToFirestore,
} from '../firebase';
import type { AdminAccessStatus, PlatformId, UsageState, UserAccount } from '../types';
import { apiService } from '../services/apiService';
import { authService } from '../services/authService';
import { PLATFORM_FEE_PRESETS } from '../utils/profitEngine';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'signup';
  currentUser: UserAccount;
  onClose: () => void;
  onSuccess: (
    user: UserAccount,
    serverUsage?: UsageState,
    adminStatus?: AdminAccessStatus
  ) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  currentUser,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [primaryPlatform, setPrimaryPlatform] = useState<PlatformId>('smartstore');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await apiService.login({ email, password });
        const active = authService.setActiveUser(res.user);
        onSuccess(active, res.usage);
        onClose();
      } else {
        const res = await apiService.signUp({
          email,
          password,
          name,
          storeName,
          primaryPlatform,
        });
        const active = authService.setActiveUser(res.user);
        onSuccess(active, res.usage);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '인증 요청 처리 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const fbConfigured = getFirebaseConnectionSnapshot().configured;

  const handleGoogleFirebaseLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const { firebaseUser, idToken } = await signInWithGooglePopup();
      const res = await apiService.createFirebaseSession(idToken, {
        storeName: storeName.trim() || undefined,
        primaryPlatform,
      });
      const active = authService.setActiveUser(res.user);
      try {
        await syncFirebaseUserToFirestore({
          uid: firebaseUser.uid,
          email: res.user.email,
          name: res.user.name,
          storeName: res.user.storeName,
          primaryPlatform: res.user.primaryPlatform,
          usage: res.usage,
        });
      } catch {
        // Non-fatal if Firestore sync has transient error
      }
      onSuccess(active, res.usage, res.adminStatus);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Google(Firebase) 로그인 처리 중 오류가 발생했습니다.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSwitch = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signOutFirebase();
      const res = await apiService.logout();
      const demo = authService.switchToDemo();
      onSuccess(demo, res.usage);
      onClose();
    } catch {
      const demo = authService.switchToDemo();
      onSuccess(demo);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="auth-modal-title" className="text-base font-bold text-slate-900">
              {mode === 'login' ? 'SellMate AI 로그인' : 'SellMate AI 회원가입'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              사용자별로 보관함, 분석 기록, 월간 AI 사용량이 독립 관리됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              회원가입
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    이름 또는 셀러명 *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="예: 홍길동"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      스토어명 (선택)
                    </label>
                    <input
                      type="text"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="예: 모던홈 리빙"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      주력 판매 채널
                    </label>
                    <select
                      value={primaryPlatform}
                      onChange={(e) => setPrimaryPlatform(e.target.value as PlatformId)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-blue-600 focus:outline-none"
                    >
                      {Object.values(PLATFORM_FEE_PRESETS).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">이메일 *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seller@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                비밀번호 (6자 이상) *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>
                {mode === 'login' ? '로그인하기' : '무료(Free) 계정 생성 및 시작하기'}
              </span>
            </button>
          </form>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            {fbConfigured ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleFirebaseLogin}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60 transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                <span>Google 계정으로 계속하기 (Firebase 인증)</span>
              </button>
            ) : null}

            <div className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
              <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-800">서버 세션 · Firebase 인증 검증 안내</p>
                <p className="mt-0.5 leading-relaxed">
                  {fbConfigured
                    ? '회원가입 시 기본 Free 요금제(월 3회 AI 분석)가 서버에서 적용되며, Google 계정 로그인 시 Firebase Authentication 토큰 검증 및 Cloud Firestore 연동이 활성화됩니다.'
                    : '회원가입 시 기본 Free 요금제(월 3회 AI 분석)가 서버에서 적용되며, 현재 서버 세션과 브라우저 로컬 저장소가 함께 사용됩니다.'}
                </p>
              </div>
            </div>

            {!currentUser.isDemo ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleDemoSwitch}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                데모 체험 계정으로 전환
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

