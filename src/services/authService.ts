import { getFirebaseConnectionSnapshot } from '../firebase';
import type { UserAccount } from '../types';

const ACTIVE_USER_KEY = 'sellmate_v1_active_user_profile';

export const DEMO_USER: UserAccount = {
  id: 'demo-user',
  email: 'demo@sellmate.ai',
  name: '김도현 셀러 (체험)',
  storeName: '데모 스마트스토어',
  primaryPlatform: 'smartstore',
  isDemo: true,
  authProvider: 'demo',
  createdAt: '2026-11-01T00:00:00Z',
};

/**
 * 서버 세션 쿠키(httpOnly) 및 Firebase Authentication과 연동되는 사용자 프로필 어댑터.
 * 실제 인증 검증 및 요금제·AI 사용량 제한은 Express 서버(/api/auth/*)에서 검증되며,
 * 브라우저에는 비밀번호를 저장하지 않습니다.
 */
export const authService = {
  isFirebaseConnected(): boolean {
    const snap = getFirebaseConnectionSnapshot();
    return snap.configured && snap.firestoreStatus !== 'offline';
  },

  getCurrentUser(): UserAccount {
    try {
      const raw = localStorage.getItem(ACTIVE_USER_KEY);
      if (!raw) return DEMO_USER;
      const parsed = JSON.parse(raw) as UserAccount;
      if (parsed && typeof parsed.id === 'string' && !parsed.isDemo) {
        return parsed;
      }
      return DEMO_USER;
    } catch {
      return DEMO_USER;
    }
  },

  setActiveUser(user: UserAccount | null): UserAccount {
    if (!user || user.isDemo) {
      localStorage.removeItem(ACTIVE_USER_KEY);
      return DEMO_USER;
    }
    localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
    return user;
  },

  switchToDemo(): UserAccount {
    localStorage.removeItem(ACTIVE_USER_KEY);
    return DEMO_USER;
  },

  signOutToDemo(): UserAccount {
    localStorage.removeItem(ACTIVE_USER_KEY);
    return DEMO_USER;
  },
};

