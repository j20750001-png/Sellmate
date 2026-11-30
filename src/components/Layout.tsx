import React, { useState } from 'react';
import {
  LayoutDashboard,
  Sparkles,
  Calculator,
  Swords,
  GitCompare,
  Archive,
  Megaphone,
  History,
  CreditCard,
  Settings,
  ShieldAlert,
  ClipboardCheck,
  LayoutTemplate,
  Menu,
  X,
  LogIn,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import type { MenuId, SubscriptionPlan, UsageState, UserAccount } from '../types';

export interface NavItem {
  id: MenuId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: '대시보드', shortLabel: '대시보드', icon: LayoutDashboard },
  { id: 'discovery', label: 'AI 상품 발굴', shortLabel: '상품발굴', icon: Sparkles },
  { id: 'feasibility', label: '사업성 종합 진단', shortLabel: '종합진단', icon: ClipboardCheck },
  { id: 'detail-page', label: '상세페이지 제작', shortLabel: '상세페이지', icon: LayoutTemplate },
  { id: 'calculator', label: '수익 계산기', shortLabel: '계산기', icon: Calculator },
  { id: 'competitors', label: '경쟁 상품 분석', shortLabel: '경쟁분석', icon: Swords },
  { id: 'compare', label: '상품 비교', shortLabel: '상품비교', icon: GitCompare },
  { id: 'vault', label: '상품 보관함', shortLabel: '보관함', icon: Archive },
  { id: 'strategy', label: 'AI 판매 전략', shortLabel: '판매전략', icon: Megaphone },
  { id: 'history', label: '분석 기록', shortLabel: '기록', icon: History },
  { id: 'pricing', label: '요금제', shortLabel: '요금제', icon: CreditCard },
  { id: 'settings', label: '설정', shortLabel: '설정', icon: Settings },
];

const ADMIN_NAV_ITEM: NavItem = {
  id: 'admin',
  label: '관리자',
  shortLabel: '관리자',
  icon: ShieldAlert,
};

const MOBILE_PRIMARY_TABS: MenuId[] = ['dashboard', 'discovery', 'feasibility', 'calculator'];

interface LayoutProps {
  activeMenu: MenuId;
  onSelectMenu: (menu: MenuId) => void;
  user: UserAccount;
  usage: UsageState;
  activePlan: SubscriptionPlan;
  savedCount: number;
  isAdmin?: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeMenu,
  onSelectMenu,
  user,
  usage,
  activePlan,
  savedCount,
  isAdmin = false,
  onOpenAuth,
  onSignOut,
  children,
}) => {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const visibleNavItems = isAdmin ? [...NAV_ITEMS, ADMIN_NAV_ITEM] : NAV_ITEMS;
  const currentNav =
    visibleNavItems.find((item) => item.id === activeMenu) ??
    (activeMenu === 'admin' ? ADMIN_NAV_ITEM : NAV_ITEMS[0]);

  const handleNavClick = (id: MenuId) => {
    onSelectMenu(id);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:fixed lg:inset-y-0 bg-slate-950 text-slate-100 border-r border-slate-800 z-30">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-800/80">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="7" fill="#2563EB" />
            <path
              d="M8.5 18.5L12.5 13.5L15.5 16L19.5 10"
              stroke="white"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="19.5" cy="10" r="1.8" fill="white" />
          </svg>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white whitespace-nowrap">
              SellMate AI
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Find · Calculate · Sell
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="주 메뉴">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'vault' ? (
                  <span
                    className={`font-mono-num text-xs ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {savedCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-4 space-y-3">
          <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">{activePlan.name} 플랜</span>
              <span className="font-mono-num text-slate-400">
                {usage.aiAnalysisCount}/{activePlan.aiMonthlyLimit}회
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((usage.aiAnalysisCount / Math.max(1, activePlan.aiMonthlyLimit)) * 100)
                  )}%`,
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => handleNavClick('pricing')}
              className="w-full text-left text-[11px] text-blue-400 hover:text-blue-300 font-medium flex items-center justify-between"
            >
              <span>요금제 · 한도 관리</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/avatar_seller_profile_1796009665923.jpg"
                  alt="판매자 프로필"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-8 w-8 rounded-full object-cover border border-slate-700 shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {user.name.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{user.name}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {user.isDemo ? '체험 모드' : user.storeName}
                </div>
              </div>
            </div>

            {user.isDemo ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-md bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                로그인
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignOut}
                title="로그아웃 (체험 모드 전환)"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Viewport Area */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, concise single action on right */}
        <header className="sticky top-0 z-20 h-14 sm:h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden rounded-lg p-2 -ml-2 text-slate-600 hover:bg-slate-100"
              aria-label="전체 메뉴 열기"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="hidden sm:inline font-semibold text-slate-900 whitespace-nowrap">
                SellMate AI
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-bold text-slate-900 truncate">{currentNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {user.isDemo ? '체험 모드 · ' : `${user.storeName} · `}
              <span className="font-mono-num font-medium text-slate-700">
                AI {usage.aiAnalysisCount}/{activePlan.aiMonthlyLimit}
              </span>
            </span>

            {activeMenu !== 'discovery' ? (
              <button
                type="button"
                onClick={() => handleNavClick('discovery')}
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                AI 상품 발굴 시작
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{user.isDemo ? '로그인 / 가입' : user.name}</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-20 lg:pb-10 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation (<= 15% mobile height) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-slate-200 grid grid-cols-5"
        aria-label="모바일 하단 메뉴"
      >
        {MOBILE_PRIMARY_TABS.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const Icon = item.icon;
          const active = activeMenu === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavClick(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-blue-600' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-full px-1">{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            !MOBILE_PRIMARY_TABS.includes(activeMenu) ? 'text-blue-600' : 'text-slate-500'
          }`}
        >
          <Menu className="h-4 w-4" />
          <span>전체메뉴</span>
        </button>
      </nav>

      {/* Mobile / Tablet Slide-out Navigation Drawer */}
      {mobileDrawerOpen ? (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-slate-950 text-slate-100 flex flex-col h-full z-10">
            <div className="flex items-center justify-between px-5 h-14 border-b border-slate-800">
              <span className="text-sm font-bold text-white">SellMate AI 전체 메뉴</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 text-slate-400 hover:text-white"
                aria-label="메뉴 닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeMenu === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'vault' ? (
                      <span className="font-mono-num text-xs opacity-75">{savedCount}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="border-t border-slate-800 p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{user.name}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {activePlan.name} · AI {usage.aiAnalysisCount}/{activePlan.aiMonthlyLimit}회
                </div>
              </div>
              {user.isDemo ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onOpenAuth();
                  }}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shrink-0"
                >
                  로그인
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onSignOut();
                  }}
                  className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-200 shrink-0"
                >
                  로그아웃
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
