import {
  SAMPLE_COMPETITORS,
  SAMPLE_HISTORY,
  SAMPLE_PRODUCTS,
} from '../data/sampleData';
import type {
  AnalysisHistoryItem,
  CompetitorItem,
  ProductRecord,
  SubscriptionPlanId,
  UsageState,
  UserSettings,
} from '../types';

function getKey(userId: string, section: string): string {
  return `sellmate_v1_${userId}_${section}`;
}

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export const DEFAULT_SETTINGS: UserSettings = {
  defaultPlatform: 'smartstore',
  defaultVatMode: 'general',
  defaultPackagingFee: 500,
  defaultReturnRate: 2.5,
  defaultReturnLoss: 6000,
  sellerName: '',
};

export const storageService = {
  loadProducts(userId: string, isDemo: boolean): ProductRecord[] {
    try {
      const raw = localStorage.getItem(getKey(userId, 'products'));
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
      if (isDemo) {
        localStorage.setItem(getKey(userId, 'products'), JSON.stringify(SAMPLE_PRODUCTS));
        return SAMPLE_PRODUCTS;
      }
      return [];
    } catch {
      return isDemo ? SAMPLE_PRODUCTS : [];
    }
  },

  saveProducts(userId: string, products: ProductRecord[]): void {
    localStorage.setItem(getKey(userId, 'products'), JSON.stringify(products));
  },

  loadCompetitors(userId: string, isDemo: boolean): CompetitorItem[] {
    try {
      const raw = localStorage.getItem(getKey(userId, 'competitors'));
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
      if (isDemo) {
        localStorage.setItem(getKey(userId, 'competitors'), JSON.stringify(SAMPLE_COMPETITORS));
        return SAMPLE_COMPETITORS;
      }
      return [];
    } catch {
      return isDemo ? SAMPLE_COMPETITORS : [];
    }
  },

  saveCompetitors(userId: string, items: CompetitorItem[]): void {
    localStorage.setItem(getKey(userId, 'competitors'), JSON.stringify(items));
  },

  loadHistory(userId: string, isDemo: boolean): AnalysisHistoryItem[] {
    try {
      const raw = localStorage.getItem(getKey(userId, 'history'));
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
      if (isDemo) {
        localStorage.setItem(getKey(userId, 'history'), JSON.stringify(SAMPLE_HISTORY));
        return SAMPLE_HISTORY;
      }
      return [];
    } catch {
      return isDemo ? SAMPLE_HISTORY : [];
    }
  },

  saveHistory(userId: string, items: AnalysisHistoryItem[]): void {
    localStorage.setItem(getKey(userId, 'history'), JSON.stringify(items));
  },

  loadSettings(userId: string): UserSettings {
    try {
      const raw = localStorage.getItem(getKey(userId, 'settings'));
      if (!raw) return DEFAULT_SETTINGS;
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  saveSettings(userId: string, settings: UserSettings): void {
    localStorage.setItem(getKey(userId, 'settings'), JSON.stringify(settings));
  },

  loadUsage(userId: string): UsageState {
    const monthKey = getCurrentMonthKey();
    try {
      const raw = localStorage.getItem(getKey(userId, 'usage'));
      if (!raw) {
        return { monthKey, aiAnalysisCount: 0, planId: 'free' };
      }
      const parsed = JSON.parse(raw) as Partial<UsageState>;
      const planId: SubscriptionPlanId = parsed.planId || 'free';
      if (parsed.monthKey !== monthKey) {
        return { monthKey, aiAnalysisCount: 0, planId };
      }
      return {
        monthKey,
        aiAnalysisCount: Number(parsed.aiAnalysisCount) || 0,
        planId,
      };
    } catch {
      return { monthKey, aiAnalysisCount: 0, planId: 'free' };
    }
  },

  saveUsage(userId: string, usage: UsageState): void {
    localStorage.setItem(getKey(userId, 'usage'), JSON.stringify(usage));
  },

  clearUserData(userId: string): void {
    localStorage.removeItem(getKey(userId, 'products'));
    localStorage.removeItem(getKey(userId, 'competitors'));
    localStorage.removeItem(getKey(userId, 'history'));
    localStorage.removeItem(getKey(userId, 'settings'));
    localStorage.removeItem(getKey(userId, 'usage'));
  },

  exportProductsToCSV(products: ProductRecord[]): void {
    const headers = [
      '상품명',
      '카테고리',
      '판매플랫폼',
      '매입가(원)',
      '판매가(원)',
      '플랫폼수수료(%)',
      '결제수수료(%)',
      '결제수수료포함여부',
      '배송비(원)',
      '포장비(원)',
      '광고비(원)',
      '반품충당금(원)',
      '기타비용(원)',
      '부가세방식',
      '예상순이익(원)',
      '순이익률(%)',
      '초도물량(개)',
      '초기투자금(원)',
      '경쟁위험',
      '배송부담',
      '반품위험',
      '데이터출처',
      '확인시점',
      '메모',
    ];

    const escapeCell = (val: string | number | boolean) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = products.map((p) =>
      [
        p.name,
        p.category,
        p.platform,
        p.purchaseCost,
        p.sellingPrice,
        p.platformFeeRate,
        p.paymentFeeRate,
        p.includePaymentFeeInPlatform ? '포함' : '별도',
        p.shippingFee,
        p.packagingFee,
        p.adCost,
        p.returnReserve,
        p.otherCost,
        p.vatMode,
        p.netProfit,
        p.netMarginRate.toFixed(1),
        p.initialStockUnits,
        p.initialInvestment,
        p.competitionRisk,
        p.shippingBurden,
        p.returnRisk,
        p.dataSource,
        p.verifiedAt,
        p.notes,
      ]
        .map(escapeCell)
        .join(',')
    );

    const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sellmate-products-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
};
