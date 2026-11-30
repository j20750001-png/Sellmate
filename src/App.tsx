/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AuthModal } from './components/AuthModal';
import { Layout } from './components/Layout';
import {
  DEFAULT_PROFIT_INPUTS,
  SAMPLE_PRODUCTS,
  SUBSCRIPTION_PLANS,
} from './data/sampleData';
import { auth, getCurrentFirebaseIdToken, signOutFirebase } from './firebase';
import { AdminPage } from './pages/AdminPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { ComparePage } from './pages/ComparePage';
import { CompetitorPage } from './pages/CompetitorPage';
import { DashboardPage } from './pages/DashboardPage';
import { DiscoveryPage } from './pages/DiscoveryPage';
import { HistoryPage } from './pages/HistoryPage';
import { PricingPage } from './pages/PricingPage';
import { SettingsPage } from './pages/SettingsPage';
import { StrategyPage, type StrategyDraftSeed } from './pages/StrategyPage';
import { FeasibilityPage } from './pages/FeasibilityPage';
import { DetailPage } from './pages/DetailPage';
import { VaultPage } from './pages/VaultPage';
import { apiService } from './services/apiService';
import { authService } from './services/authService';
import { storageService } from './services/storageService';
import type {
  AdminAccessStatus,
  AnalysisHistoryItem,
  CompetitorDraftSeed,
  CompetitorItem,
  DetailPageDraftSeed,
  HistoryRecordType,
  MenuId,
  ProductRecord,
  ProfitInputs,
  SalesStrategyResult,
  UsageState,
  UserAccount,
  UserSettings,
} from './types';

const DEFAULT_ADMIN_STATUS: AdminAccessStatus = {
  authenticated: false,
  isFirebaseAuth: false,
  firebaseUid: null,
  email: null,
  emailVerified: false,
  adminConfigured: false,
  isAdmin: false,
  setupMode: 'unconfigured',
};

function resolveInitialMenuFromLocation(): MenuId {
  if (typeof window === 'undefined') return 'dashboard';
  const pathname = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const searchParams = new URLSearchParams(window.location.search);
  const queryMenu = searchParams.get('menu')?.toLowerCase() || searchParams.get('page')?.toLowerCase();
  if (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    hash === '#admin' ||
    hash === '#/admin' ||
    queryMenu === 'admin'
  ) {
    return 'admin';
  }
  return 'dashboard';
}

export default function App() {
  const [user, setUser] = useState<UserAccount>(() => authService.getCurrentUser());
  const [activeMenu, setActiveMenu] = useState<MenuId>(() => resolveInitialMenuFromLocation());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [adminStatus, setAdminStatus] = useState<AdminAccessStatus>(DEFAULT_ADMIN_STATUS);

  const [products, setProducts] = useState<ProductRecord[]>(() =>
    storageService.loadProducts(user.id, user.isDemo)
  );
  const [competitors, setCompetitors] = useState<CompetitorItem[]>(() =>
    storageService.loadCompetitors(user.id, user.isDemo)
  );
  const [history, setHistory] = useState<AnalysisHistoryItem[]>(() =>
    storageService.loadHistory(user.id, user.isDemo)
  );
  const [settings, setSettings] = useState<UserSettings>(() =>
    storageService.loadSettings(user.id)
  );
  const [usage, setUsage] = useState<UsageState>(() => storageService.loadUsage(user.id));

  const [calculatorInputs, setCalculatorInputs] = useState<ProfitInputs>(DEFAULT_PROFIT_INPUTS);
  const [strategySeed, setStrategySeed] = useState<StrategyDraftSeed | null>(null);
  const [competitorSeed, setCompetitorSeed] = useState<CompetitorDraftSeed | null>(null);
  const [detailPageSeed, setDetailPageSeed] = useState<DetailPageDraftSeed | null>(null);

  const handleSendToCompetitor = (seed: CompetitorDraftSeed) => {
    setCompetitorSeed(seed);
    setActiveMenu('competitors');
  };

  const handleSendToDetailPage = (seed: DetailPageDraftSeed) => {
    setDetailPageSeed(seed);
    setActiveMenu('detail-page');
  };

  const refreshAdminStatus = useCallback(async (): Promise<AdminAccessStatus> => {
    try {
      const token = await getCurrentFirebaseIdToken();
      const next = await apiService.getAdminStatus(token);
      setAdminStatus(next);
      return next;
    } catch {
      setAdminStatus(DEFAULT_ADMIN_STATUS);
      return DEFAULT_ADMIN_STATUS;
    }
  }, []);

  // Sync authoritative server session, monthly usage, and Firebase admin status on mount
  useEffect(() => {
    let cancelled = false;
    apiService
      .getSession()
      .then((session) => {
        if (cancelled) return;
        const activeUser = authService.setActiveUser(session.user);
        setUser(activeUser);
        if (session.usage) {
          setUsage(session.usage);
          storageService.saveUsage(activeUser.id, session.usage);
        }
      })
      .catch(() => {
        // Keep cached local profile if server temporarily unreachable
      });

    void refreshAdminStatus();

    const onPopState = () => {
      setActiveMenu(resolveInitialMenuFromLocation());
    };
    window.addEventListener('popstate', onPopState);

    const unsubscribeAuth = auth
      ? onAuthStateChanged(auth, async (fbUser) => {
          if (cancelled) return;
          if (fbUser) {
            try {
              const token = await fbUser.getIdToken();
              const sessionRes = await apiService.createFirebaseSession(token);
              if (cancelled) return;
              const syncedUser = authService.setActiveUser(sessionRes.user);
              setUser(syncedUser);
              setUsage(sessionRes.usage);
              storageService.saveUsage(syncedUser.id, sessionRes.usage);
              setAdminStatus(sessionRes.adminStatus);
            } catch {
              if (!cancelled) void refreshAdminStatus();
            }
          } else {
            void refreshAdminStatus();
          }
        })
      : undefined;

    return () => {
      cancelled = true;
      window.removeEventListener('popstate', onPopState);
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, [refreshAdminStatus]);

  const handleSelectMenu = (menu: MenuId) => {
    setActiveMenu(menu);
    if (typeof window !== 'undefined' && window.location.pathname.toLowerCase().startsWith('/admin') && menu !== 'admin') {
      window.history.replaceState(null, '', '/');
    }
  };

  // Reload isolated user data whenever active account switches
  useEffect(() => {
    setProducts(storageService.loadProducts(user.id, user.isDemo));
    setCompetitors(storageService.loadCompetitors(user.id, user.isDemo));
    setHistory(storageService.loadHistory(user.id, user.isDemo));
    setSettings(storageService.loadSettings(user.id));
    setUsage((prev) => (prev.serverVerified ? prev : storageService.loadUsage(user.id)));
  }, [user.id, user.isDemo]);

  const activePlan = useMemo(
    () => SUBSCRIPTION_PLANS.find((p) => p.id === usage.planId) ?? SUBSCRIPTION_PLANS[0],
    [usage.planId]
  );

  const updateProducts = (next: ProductRecord[]) => {
    setProducts(next);
    storageService.saveProducts(user.id, next);
  };

  const handleSaveProduct = (record: ProductRecord) => {
    const exists = products.some((p) => p.id === record.id);
    if (exists) {
      updateProducts(products.map((p) => (p.id === record.id ? record : p)));
    } else {
      updateProducts([record, ...products]);
    }
  };

  const handleDeleteProduct = (id: string) => {
    updateProducts(products.filter((p) => p.id !== id));
  };

  const handleToggleFavorite = (id: string) => {
    updateProducts(
      products.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p))
    );
  };

  const handleAttachStrategyToProduct = (
    productId: string,
    strategy: SalesStrategyResult
  ) => {
    updateProducts(
      products.map((p) =>
        p.id === productId
          ? { ...p, savedStrategy: strategy, updatedAt: new Date().toISOString() }
          : p
      )
    );
  };

  const handleSaveCompetitors = (items: CompetitorItem[]) => {
    setCompetitors(items);
    storageService.saveCompetitors(user.id, items);
  };

  const recordHistory = (
    type: HistoryRecordType,
    title: string,
    summary: string,
    dataSource: AnalysisHistoryItem['dataSource'],
    payload: unknown
  ) => {
    const entry: AnalysisHistoryItem = {
      id: `hist-${Date.now().toString(36)}`,
      type,
      title,
      summary,
      dataSource,
      createdAt: new Date().toISOString(),
      payload,
    };
    const next = [entry, ...history].slice(0, 100);
    setHistory(next);
    storageService.saveHistory(user.id, next);
  };

  const handleDeleteHistory = (id: string) => {
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    storageService.saveHistory(user.id, next);
  };

  const handleClearHistory = () => {
    setHistory([]);
    storageService.saveHistory(user.id, []);
  };

  const handleSyncUsage = (nextUsage: UsageState) => {
    setUsage(nextUsage);
    storageService.saveUsage(user.id, nextUsage);
  };

  const handleConsumeAiQuota = (serverUsage?: UsageState): boolean => {
    if (serverUsage) {
      setUsage(serverUsage);
      storageService.saveUsage(user.id, serverUsage);
      return serverUsage.aiAnalysisCount <= (serverUsage.aiMonthlyLimit ?? activePlan.aiMonthlyLimit);
    }
    if (usage.aiAnalysisCount >= activePlan.aiMonthlyLimit) {
      return false;
    }
    const next: UsageState = {
      ...usage,
      aiAnalysisCount: usage.aiAnalysisCount + 1,
    };
    setUsage(next);
    storageService.saveUsage(user.id, next);
    return true;
  };

  const handleSignOut = async () => {
    try {
      await signOutFirebase();
      const res = await apiService.logout();
      const demo = authService.signOutToDemo();
      setUser(demo);
      setAdminStatus((prev) => ({
        ...DEFAULT_ADMIN_STATUS,
        adminConfigured: prev.adminConfigured,
        setupMode: prev.setupMode,
      }));
      if (activeMenu === 'admin') {
        handleSelectMenu('dashboard');
      }
      if (res.usage) {
        setUsage(res.usage);
        storageService.saveUsage(demo.id, res.usage);
      }
    } catch {
      setUser(authService.signOutToDemo());
    }
  };

  const handleSaveSettings = (next: UserSettings) => {
    setSettings(next);
    storageService.saveSettings(user.id, next);
  };

  const handleClearSampleProducts = () => {
    const nonSample = products.filter((p) => p.dataSource !== '샘플 데이터');
    updateProducts(nonSample);
  };

  const handleRestoreSampleProducts = () => {
    const existingIds = new Set(products.map((p) => p.id));
    const missingSamples = SAMPLE_PRODUCTS.filter((s) => !existingIds.has(s.id));
    updateProducts([...products, ...missingSamples]);
  };

  const handleResetCurrentUserData = () => {
    storageService.clearUserData(user.id);
    setProducts(storageService.loadProducts(user.id, user.isDemo));
    setCompetitors(storageService.loadCompetitors(user.id, user.isDemo));
    setHistory(storageService.loadHistory(user.id, user.isDemo));
    setSettings(storageService.loadSettings(user.id));
    setUsage(storageService.loadUsage(user.id));
  };

  const handleSendToCalculator = (partial: Partial<ProfitInputs>) => {
    setCalculatorInputs((prev) => ({ ...prev, ...partial }));
    setActiveMenu('calculator');
  };

  const handleSendToStrategy = (seed: StrategyDraftSeed) => {
    setStrategySeed(seed);
    setActiveMenu('strategy');
  };

  return (
    <>
      <Layout
        activeMenu={activeMenu}
        onSelectMenu={handleSelectMenu}
        user={user}
        usage={usage}
        activePlan={activePlan}
        savedCount={products.length}
        isAdmin={adminStatus.isAdmin}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      >
        {activeMenu === 'dashboard' ? (
          <DashboardPage
            products={products}
            history={history}
            usage={usage}
            activePlan={activePlan}
            onNavigate={handleSelectMenu}
            onSendToCalculator={handleSendToCalculator}
            onClearSampleProducts={handleClearSampleProducts}
            onRestoreSampleProducts={handleRestoreSampleProducts}
          />
        ) : null}

        {activeMenu === 'discovery' ? (
          <DiscoveryPage
            usage={usage}
            activePlan={activePlan}
            onConsumeAiQuota={handleConsumeAiQuota}
            onSaveProduct={handleSaveProduct}
            onSendToCalculator={handleSendToCalculator}
            onSendToStrategy={handleSendToStrategy}
            onRecordHistory={(title, summary, payload) =>
              recordHistory('discovery', title, summary, 'AI 추정치', payload)
            }
            onNavigate={setActiveMenu}
          />
        ) : null}

        {activeMenu === 'feasibility' ? (
          <FeasibilityPage
            products={products}
            usage={usage}
            activePlan={activePlan}
            onConsumeAiQuota={handleConsumeAiQuota}
            onSaveProduct={handleSaveProduct}
            onSendToCalculator={handleSendToCalculator}
            onSendToCompetitor={handleSendToCompetitor}
            onSendToStrategy={handleSendToStrategy}
            onSendToDetailPage={handleSendToDetailPage}
            onRecordHistory={(title, summary, payload) =>
              recordHistory('feasibility', title, summary, 'AI 추정치', payload)
            }
            onNavigate={setActiveMenu}
          />
        ) : null}

        {activeMenu === 'detail-page' ? (
          <DetailPage
            products={products}
            seed={detailPageSeed}
            usage={usage}
            activePlan={activePlan}
            onConsumeAiQuota={handleConsumeAiQuota}
            onSaveProduct={handleSaveProduct}
            onSendToCalculator={handleSendToCalculator}
            onSendToCompetitor={handleSendToCompetitor}
            onSendToStrategy={handleSendToStrategy}
            onNavigate={setActiveMenu}
          />
        ) : null}

        {activeMenu === 'calculator' ? (
          <CalculatorPage
            inputs={calculatorInputs}
            onChangeInputs={setCalculatorInputs}
            onSaveProduct={handleSaveProduct}
            onRecordHistory={(title, summary, payload) =>
              recordHistory('calculator', title, summary, '실제 사용자 입력', payload)
            }
          />
        ) : null}

        {activeMenu === 'competitors' ? (
          <CompetitorPage
            products={products}
            competitors={competitors}
            seed={competitorSeed}
            onSaveCompetitors={handleSaveCompetitors}
            onSaveProduct={handleSaveProduct}
            onSendToCalculator={handleSendToCalculator}
            onNavigate={setActiveMenu}
            usage={usage}
            activePlan={activePlan}
            onConsumeAiQuota={handleConsumeAiQuota}
            onRecordHistory={(title, summary, payload) =>
              recordHistory('competitor', title, summary, 'AI 추정치', payload)
            }
          />
        ) : null}

        {activeMenu === 'compare' ? <ComparePage products={products} /> : null}

        {activeMenu === 'vault' ? (
          <VaultPage
            products={products}
            activePlan={activePlan}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onToggleFavorite={handleToggleFavorite}
            onSendToCalculator={handleSendToCalculator}
            onSendToStrategy={handleSendToStrategy}
            onSendToDetailPage={handleSendToDetailPage}
          />
        ) : null}

        {activeMenu === 'strategy' ? (
          <StrategyPage
            products={products}
            seed={strategySeed}
            usage={usage}
            activePlan={activePlan}
            onConsumeAiQuota={handleConsumeAiQuota}
            onAttachStrategyToProduct={handleAttachStrategyToProduct}
            onSaveProduct={handleSaveProduct}
            onSendToCalculator={handleSendToCalculator}
            onNavigate={setActiveMenu}
            onRecordHistory={(title, summary, payload) =>
              recordHistory('strategy', title, summary, 'AI 추정치', payload)
            }
          />
        ) : null}

        {activeMenu === 'history' ? (
          <HistoryPage
            history={history}
            onDeleteHistory={handleDeleteHistory}
            onClearHistory={handleClearHistory}
          />
        ) : null}

        {activeMenu === 'pricing' ? (
          <PricingPage
            user={user}
            usage={usage}
            savedCount={products.length}
            onSyncUsage={handleSyncUsage}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        ) : null}

        {activeMenu === 'settings' ? (
          <SettingsPage
            user={user}
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onRestoreSampleProducts={handleRestoreSampleProducts}
            onResetCurrentUserData={handleResetCurrentUserData}
            onOpenAuth={() => setAuthModalOpen(true)}
            onNavigate={handleSelectMenu}
          />
        ) : null}

        {activeMenu === 'admin' ? (
          <AdminPage
            user={user}
            adminStatus={adminStatus}
            onRefreshAdminStatus={refreshAdminStatus}
            onOpenAuth={() => setAuthModalOpen(true)}
            onBackToDashboard={() => handleSelectMenu('dashboard')}
          />
        ) : null}
      </Layout>

      <AuthModal
        open={authModalOpen}
        currentUser={user}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(nextUser, serverUsage, nextAdminStatus) => {
          setUser(nextUser);
          if (serverUsage) {
            setUsage(serverUsage);
            storageService.saveUsage(nextUser.id, serverUsage);
          }
          if (nextAdminStatus) {
            setAdminStatus(nextAdminStatus);
          } else {
            void refreshAdminStatus();
          }
        }}
      />
    </>
  );
}
