import type {
  AdminAccessStatus,
  AdminDashboardOverview,
  AiCompetitorAnalysisInput,
  AiCompetitorAnalysisResult,
  CompetitorItem,
  CompetitorStrategyResult,
  DetailPageInputs,
  DetailPageResult,
  DiscoveredProduct,
  DiscoveryMarketResearch,
  DiscoveryParams,
  FeasibilityDiagnosisInput,
  FeasibilityDiagnosisResult,
  PlatformId,
  SalesStrategyResult,
  SubscriptionPlanId,
  UsageState,
  UserAccount,
} from '../types';

export interface ServerHealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  searchGroundingSupported?: boolean;
  firebaseConfigured?: boolean;
  firebaseProjectId?: string;
  model: string;
  timestamp: string;
}

export interface SessionResponse {
  user: UserAccount | null;
  usage: UsageState;
}

export interface UpgradeRequestResponse {
  paymentReady: boolean;
  upgraded: boolean;
  requestedPlanId: string;
  currentPlanId: SubscriptionPlanId;
  message: string;
  usage: UsageState;
}

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  usage?: UsageState;

  constructor(message: string, status: number, code?: string, usage?: UsageState) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.usage = usage;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    usage?: UsageState;
  } & T;
  if (!res.ok) {
    throw new ApiRequestError(
      data.error || `서버 요청에 실패했습니다. (HTTP ${res.status})`,
      res.status,
      data.code,
      data.usage
    );
  }
  return data;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  return requestJson<T>(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export const apiService = {
  async checkHealth(): Promise<ServerHealthStatus> {
    return requestJson<ServerHealthStatus>('/api/health');
  },

  async getSession(): Promise<SessionResponse> {
    return requestJson<SessionResponse>('/api/auth/session');
  },

  async signUp(params: {
    email: string;
    password: string;
    name: string;
    storeName: string;
    primaryPlatform: PlatformId;
  }): Promise<{ user: UserAccount; usage: UsageState }> {
    return postJson<{ user: UserAccount; usage: UsageState }>('/api/auth/signup', params);
  },

  async login(params: {
    email: string;
    password: string;
  }): Promise<{ user: UserAccount; usage: UsageState }> {
    return postJson<{ user: UserAccount; usage: UsageState }>('/api/auth/login', params);
  },

  async createFirebaseSession(
    idToken: string,
    profile?: { storeName?: string; primaryPlatform?: PlatformId }
  ): Promise<{ user: UserAccount; usage: UsageState; adminStatus: AdminAccessStatus }> {
    return requestJson<{ user: UserAccount; usage: UsageState; adminStatus: AdminAccessStatus }>(
      '/api/auth/firebase-session',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(profile ?? {}),
      }
    );
  },

  async logout(): Promise<SessionResponse> {
    return postJson<SessionResponse>('/api/auth/logout', {});
  },

  async getUsage(): Promise<{ usage: UsageState }> {
    return requestJson<{ usage: UsageState }>('/api/usage');
  },

  async requestUpgrade(planId: SubscriptionPlanId): Promise<UpgradeRequestResponse> {
    return postJson<UpgradeRequestResponse>('/api/plans/upgrade-request', { planId });
  },

  async getAdminStatus(idToken?: string | null): Promise<AdminAccessStatus> {
    return requestJson<AdminAccessStatus>('/api/admin/status', {
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : {},
    });
  },

  async claimAdminAccess(
    idToken: string,
    secret: string
  ): Promise<{ ok: boolean; status: AdminAccessStatus }> {
    return requestJson<{ ok: boolean; status: AdminAccessStatus }>('/api/admin/claim', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ secret }),
    });
  },

  async claimAdminByEmail(
    idToken: string
  ): Promise<{ ok: boolean; message: string; status: AdminAccessStatus }> {
    return requestJson<{ ok: boolean; message: string; status: AdminAccessStatus }>(
      '/api/admin/claim-by-email',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      }
    );
  },

  async getAdminOverview(idToken: string): Promise<AdminDashboardOverview> {
    return requestJson<AdminDashboardOverview>('/api/admin/overview', {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
  },

  async discoverProducts(
    params: DiscoveryParams
  ): Promise<{
    products: DiscoveredProduct[];
    verifiedAt: string;
    searchStatus?: 'grounded' | 'insufficient_data';
    marketResearch?: DiscoveryMarketResearch;
    usage?: UsageState;
  }> {
    const data = await postJson<{
      products?: DiscoveredProduct[];
      verifiedAt?: string;
      searchStatus?: 'grounded' | 'insufficient_data';
      marketResearch?: DiscoveryMarketResearch;
      usage?: UsageState;
    }>('/api/ai/discover', params);
    if (!Array.isArray(data.products)) {
      throw new Error('서버에서 상품 발굴 목록 데이터를 올바르게 반환하지 않았습니다. 다시 시도해 주세요.');
    }
    return {
      products: data.products,
      verifiedAt: data.verifiedAt || '',
      searchStatus: data.searchStatus,
      marketResearch: data.marketResearch,
      usage: data.usage,
    };
  },

  async generateStrategy(params: {
    productName: string;
    category: string;
    platform: string;
    targetAudienceInput?: string;
    purchaseCost: number;
    sellingPrice: number;
    productFeatures?: string;
    notes?: string;
  }): Promise<{ strategy: SalesStrategyResult; usage?: UsageState }> {
    const data = await postJson<{ strategy?: SalesStrategyResult; usage?: UsageState }>(
      '/api/ai/strategy',
      params
    );
    if (!data.strategy) {
      throw new Error('서버에서 판매 전략 데이터를 올바르게 반환하지 않았습니다. 다시 시도해 주세요.');
    }
    return { strategy: data.strategy, usage: data.usage };
  },

  async analyzeCompetitors(params: {
    myProductName: string;
    myPrice: number;
    myShippingFee: number;
    competitors: CompetitorItem[];
  }): Promise<{ analysis: CompetitorStrategyResult; usage?: UsageState }> {
    const data = await postJson<{ analysis?: CompetitorStrategyResult; usage?: UsageState }>(
      '/api/ai/competitor-strategy',
      params
    );
    if (!data.analysis) {
      throw new Error('서버에서 경쟁 차별화 분석 데이터를 반환하지 않았습니다. 다시 시도해 주세요.');
    }
    return { analysis: data.analysis, usage: data.usage };
  },

  async analyzeProductCompetition(
    params: AiCompetitorAnalysisInput
  ): Promise<{ analysis: AiCompetitorAnalysisResult; usage?: UsageState }> {
    const data = await postJson<{ analysis?: AiCompetitorAnalysisResult; usage?: UsageState }>(
      '/api/ai/competitor-analyze',
      params
    );
    if (!data.analysis) {
      throw new Error('서버에서 AI 경쟁 분석 결과를 반환하지 않았습니다. 다시 시도해 주세요.');
    }
    return { analysis: data.analysis, usage: data.usage };
  },

  async diagnoseFeasibility(
    params: FeasibilityDiagnosisInput
  ): Promise<{ diagnosis: FeasibilityDiagnosisResult; usage?: UsageState }> {
    const data = await postJson<{ diagnosis?: FeasibilityDiagnosisResult; usage?: UsageState }>(
      '/api/ai/feasibility',
      params
    );
    if (!data.diagnosis) {
      throw new Error('서버에서 AI 사업성 종합 진단 결과를 반환하지 않았습니다. 다시 시도해 주세요.');
    }
    return { diagnosis: data.diagnosis, usage: data.usage };
  },

  async generateDetailPage(
    params: DetailPageInputs
  ): Promise<{ detailPage: DetailPageResult; usage?: UsageState }> {
    const data = await postJson<{ detailPage?: DetailPageResult; usage?: UsageState }>(
      '/api/ai/detail-page',
      params
    );
    if (!data.detailPage) {
      throw new Error('서버에서 AI 상세페이지 생성 결과를 반환하지 않았습니다. 다시 시도해 주세요.');
    }
    return { detailPage: data.detailPage, usage: data.usage };
  },
};

