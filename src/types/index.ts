export type MenuId =
  | 'dashboard'
  | 'discovery'
  | 'feasibility'
  | 'calculator'
  | 'competitors'
  | 'compare'
  | 'vault'
  | 'strategy'
  | 'detail-page'
  | 'history'
  | 'pricing'
  | 'settings'
  | 'admin';

export interface DetailPageInputs {
  productName: string;
  category: string;
  sellingPrice: number;
  features: string;
  targetAudience: string;
  imageUrl: string;
  platform: 'coupang' | 'smartstore' | 'other';
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface DetailPageResult {
  mainTitle: string;
  hookText: string;
  keyFeatures: string[];
  customerValue: string;
  bodyContent: string;
  howToUse: string[];
  faqs: FaqItem[];
  ctaText: string;
  thumbnailCopies: string[];
  adBannerCopies: string[];
  dataSourceNote: string;
  generatedAt: string;
}

export interface DetailPageDraftSeed {
  productName: string;
  category: string;
  sellingPrice: number;
  features: string;
  targetAudience: string;
  imageUrl?: string;
  platform?: 'coupang' | 'smartstore' | 'other';
}


export type DataSourceType =
  | '실제 사용자 입력'
  | '공식 자료'
  | '외부 데이터 수집'
  | 'AI 추정치'
  | '샘플 데이터';

export type VatMode = 'general' | 'simplified' | 'none';

export type PlatformId = 'smartstore' | 'coupang' | 'ownmall' | 'overseas' | 'custom';

export type RiskLevel = '낮음' | '보통' | '높음';

export interface ProfitInputs {
  productName: string;
  platform: PlatformId;
  purchaseCost: number;
  sellingPrice: number;
  platformFeeRate: number;
  paymentFeeRate: number;
  includePaymentFeeInPlatform: boolean;
  shippingFee: number;
  packagingFee: number;
  adCost: number;
  returnCostMode: 'rate' | 'fixed';
  returnRate: number;
  returnLossPerUnit: number;
  directReturnReserve: number;
  otherCost: number;
  vatMode: VatMode;
  purchaseVatDeductible: boolean;
  initialFixedCost: number;
  targetNetProfit: number;
  targetMarginRate: number;
}

export interface ProfitBreakdown {
  revenue: number;
  purchaseCost: number;
  platformFeeAmount: number;
  paymentFeeAmount: number;
  effectiveFeeRate: number;
  shippingFee: number;
  packagingFee: number;
  adCost: number;
  returnCostAmount: number;
  otherCost: number;
  vatOutputAmount: number;
  vatInputCreditAmount: number;
  vatAmount: number;
  totalCost: number;
  netProfit: number;
  netMarginRate: number;
  contributionMarginRate: number;
  roiOnPurchase: number;
  breakEvenUnits: number | null;
  breakEvenPrice: number | null;
  profit10: number;
  profit50: number;
  profit100: number;
  recommendedPriceForTargetProfit: number | null;
  minPriceForTargetMargin: number | null;
  targetPriceNote: string | null;
  assumptions: string[];
  formulas: { label: string; expression: string }[];
}

export interface ProductRecord {
  id: string;
  name: string;
  category: string;
  platform: PlatformId;
  purchaseCost: number;
  sellingPrice: number;
  platformFeeRate: number;
  paymentFeeRate: number;
  includePaymentFeeInPlatform: boolean;
  shippingFee: number;
  packagingFee: number;
  adCost: number;
  returnReserve: number;
  otherCost: number;
  vatMode: VatMode;
  netProfit: number;
  netMarginRate: number;
  initialStockUnits: number;
  initialInvestment: number;
  competitionRisk: RiskLevel;
  shippingBurden: RiskLevel;
  returnRisk: RiskLevel;
  favorite: boolean;
  notes: string;
  dataSource: DataSourceType;
  verifiedAt: string;
  createdAt: string;
  updatedAt: string;
  savedStrategy?: SalesStrategyResult | null;
}

export interface DiscoveryParams {
  category: string;
  initialCapital: number;
  targetNetProfit: number;
  targetMarginRate: number;
  platform: string;
  sourcingMethod: string;
  desiredPriceRange: string;
  sizeAndShipping?: string;
  sellerExperience?: string;
}

export interface ResearchSource {
  title: string;
  url: string;
  domain: string;
  verifiedAt: string;
}

export interface ObservedCompetitorProduct {
  name: string;
  observedPrice: number | null;
  sellerOrChannel: string;
  features: string;
  sourceUrl?: string;
  sourceTitle?: string;
}

export interface VerifiedPriceRange {
  min: number | null;
  max: number | null;
  sampleCount: number;
  note: string;
}

export interface EvaluationCriterion {
  score: number;
  maxScore: number;
  reason: string;
}

export interface ProductEvaluationBreakdown {
  profitability: number;
  competition: number;
  capitalBurden: number;
  differentiation: number;
  marketDemand?: number;
  salesRisk: number;
  totalScore: number;
  details?: {
    profitability: EvaluationCriterion;
    competition: EvaluationCriterion;
    capitalBurden: EvaluationCriterion;
    differentiation: EvaluationCriterion;
    marketDemand: EvaluationCriterion;
    salesRisk: EvaluationCriterion;
  };
}

export interface DiscoveryMarketResearch {
  status: 'grounded' | 'insufficient_data' | 'demo';
  searchProvider: 'google_search_grounding' | 'demo';
  queries: string[];
  sources: ResearchSource[];
  verifiedAt: string;
  summary: string;
  notice: string;
}

export interface DiscoveredProduct {
  id: string;
  name: string;
  category: string;
  targetCustomer: string;
  customerPainPoint: string;
  differentiation: string;
  cautions: string[];
  estimatedPurchaseCost: number;
  estimatedSellingPrice: number;
  estimatedPlatformFeeRate: number;
  estimatedPlatformFeeAmount: number;
  estimatedShippingFee: number;
  estimatedNetProfit: number;
  estimatedNetMarginRate: number;
  initialInventoryBurden: RiskLevel;
  competitionRisk: RiskLevel;
  marketEntryDifficulty: RiskLevel;
  marketEntryReason?: string;
  marketValidationMethod: string;
  recommendationReason: string;
  verifiedPriceRange?: VerifiedPriceRange;
  competitorProducts?: ObservedCompetitorProduct[];
  seasonalityAndDemand?: string;
  marketTrends?: string;
  researchSources?: ResearchSource[];
  evaluation: ProductEvaluationBreakdown;
  isProvisionalAssessment: boolean;
  dataSource: '외부 데이터 수집' | 'AI 추정치' | '샘플 데이터';
  verifiedAt: string;
}

export interface CompetitorItem {
  id: string;
  targetProductName: string;
  competitorName: string;
  url: string;
  price: number;
  shippingFee: number;
  reviewCount: number;
  rating: number;
  strengths: string;
  weaknesses: string;
  features: string;
  dataSource: DataSourceType;
  verifiedAt: string;
}

export interface CompetitorStrategyResult {
  summary: string;
  pricePositioning: string;
  differentiationStrategies: string[];
  cautions: string[];
  dataSource: 'AI 추정치';
  verifiedAt: string;
}

export interface AiCompetitorAnalysisInput {
  productName: string;
  platform: string;
  expectedPrice: number;
  category: string;
  productFeatures: string;
}

export interface AiCompetitorAnalysisResult {
  productName: string;
  platform: string;
  expectedPrice: number;
  category: string;
  productFeatures: string;
  expectedCompetitorTypes: string[];
  estimatedPriceRange: {
    min: number;
    max: number;
    note: string;
  };
  competitorStrengths: string[];
  competitorWeaknesses: string[];
  marketEntryDifficulty: RiskLevel;
  marketEntryReason: string;
  differentiationFactors: string[];
  recommendedPrice: number;
  recommendedPriceReason: string;
  recommendedProductNames: string[];
  detailPageKeyPhrases: string[];
  competitionRisk: RiskLevel;
  competitionRiskReason: string;
  dataSource: 'AI 추정치' | '샘플 데이터';
  isAiEstimatedAnalysis: true;
  verifiedAt: string;
}

export interface StrategyGenerationInput {
  productName: string;
  category: string;
  platform: string;
  targetAudienceInput: string;
  purchaseCost: number;
  sellingPrice: number;
  productFeatures: string;
}

export interface SalesStrategyResult {
  productName: string;
  category?: string;
  platform?: string;
  purchaseCost?: number;
  sellingPrice?: number;
  targetAudienceInput?: string;
  productFeatures?: string;
  positioning: string;
  targetAudience: string;
  productNames: string[];
  detailPageTitles?: string[];
  detailPageStructure?: {
    section: string;
    purpose: string;
    keyMessage: string;
  }[];
  productDescription: string;
  coreAdvantages?: string[];
  adCopies: {
    channel: string;
    headline: string;
    body: string;
  }[];
  snsPosts?: {
    channel: string;
    text: string;
  }[];
  blogDraft?: {
    title: string;
    body: string;
  };
  hashtags?: string[];
  recommendedSalesStrategies?: {
    title: string;
    action: string;
    expectedFocus: string;
  }[];
  complianceWarnings?: string[];
  differentiationStrategy?: string[];
  launchTestPlan?: {
    phase: string;
    action: string;
    metric: string;
  }[];
  estimatedCostsAndCautions?: string[];
  dataSource: 'AI 추정치' | '샘플 데이터';
  verifiedAt: string;
}

export type HistoryRecordType =
  | 'discovery'
  | 'feasibility'
  | 'calculator'
  | 'competitor'
  | 'strategy';

export interface AnalysisHistoryItem {
  id: string;
  type: HistoryRecordType;
  title: string;
  summary: string;
  dataSource: DataSourceType;
  createdAt: string;
  payload: unknown;
}

export interface CompetitorDraftSeed {
  productName: string;
  category: string;
  platform: PlatformId;
  expectedPrice: number;
  productFeatures: string;
}

export interface FeasibilityDiagnosisInput {
  productName: string;
  category: string;
  purchaseCost: number;
  sellingPrice: number;
  initialCapital: number;
  platform: PlatformId;
  sourcingMethod: string;
  targetCustomer: string;
  productFeatures?: string;
}

export interface FeasibilityScoreCriterion {
  key:
    | 'profitability'
    | 'marketability'
    | 'competitiveness'
    | 'capitalBurden'
    | 'differentiation'
    | 'riskManagement';
  label: string;
  score: number;
  maxScore: number;
  reason: string;
}

export interface FeasibilityFinancialSummary {
  sellingPrice: number;
  purchaseCost: number;
  platform: PlatformId;
  platformLabel: string;
  platformFeeRate: number;
  paymentFeeRate: number;
  includePaymentFeeInPlatform: boolean;
  effectiveFeeRate: number;
  platformFeeAmount: number;
  paymentFeeAmount: number;
  totalFeeAmount: number;
  grossProfitAfterFees: number;
  grossMarginAfterFeesRate: number;
  unenteredCosts: string[];
  referenceAssumptionsNote: string;
  referenceShippingFee: number;
  referencePackagingFee: number;
  referenceReturnReserve: number;
  referenceVatAmount: number;
  referenceNetProfit: number;
  referenceNetMarginRate: number;
  initialCapital: number;
  suggestedStockRatioPct: number;
  suggestedInitialUnits: number;
  suggestedStockBudget: number;
  suggestedReserveBudget: number;
  breakEvenUnitsOnCapital: number | null;
  breakEvenUnitsOnStock: number | null;
  breakEvenPrice: number | null;
}

export interface FeasibilityDiagnosisResult {
  id: string;
  input: FeasibilityDiagnosisInput;
  financials: FeasibilityFinancialSummary;
  scores: {
    profitability: FeasibilityScoreCriterion;
    marketability: FeasibilityScoreCriterion;
    competitiveness: FeasibilityScoreCriterion;
    capitalBurden: FeasibilityScoreCriterion;
    differentiation: FeasibilityScoreCriterion;
    riskManagement: FeasibilityScoreCriterion;
    totalScore: number;
  };
  analysis: {
    marketabilitySummary: string;
    competitionLevel: RiskLevel;
    competitionSummary: string;
    inventoryRiskLevel: RiskLevel;
    inventoryRiskSummary: string;
    differentiationSummary: string;
    differentiationPoints: string[];
    majorRiskFactors: string[];
    recommendedStrategies: string[];
    finalOpinion: string;
    finalVerdictLabel: string;
  };
  dataLimitations: string[];
  disclaimer: string;
  dataSource: 'AI 추정치' | '샘플 데이터';
  verifiedAt: string;
}

export type SubscriptionPlanId = 'free' | 'basic' | 'pro' | 'business';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  aiMonthlyLimit: number;
  maxSavedProducts: number;
  features: string[];
}

export interface UserAccount {
  id: string;
  firebaseUid?: string;
  email: string;
  name: string;
  storeName: string;
  primaryPlatform: PlatformId;
  isDemo: boolean;
  authProvider: 'demo' | 'local-firebase-ready' | 'server-session' | 'firebase';
  createdAt: string;
}

export interface UserSettings {
  defaultPlatform: PlatformId;
  defaultVatMode: VatMode;
  defaultPackagingFee: number;
  defaultReturnRate: number;
  defaultReturnLoss: number;
  sellerName: string;
}

export interface UsageState {
  monthKey: string;
  aiAnalysisCount: number;
  planId: SubscriptionPlanId;
  aiMonthlyLimit?: number;
  nextResetDate?: string;
  breakdown?: {
    discovery: number;
    competitor: number;
    strategy: number;
    feasibility?: number;
  };
  serverVerified?: boolean;
}

export interface CompareWeights {
  profitWeight: number;
  capitalEfficiencyWeight: number;
  lowCompetitionWeight: number;
  lowLogisticsRiskWeight: number;
}

export type AdminSetupMode = 'env_uids' | 'claimed_uid' | 'unconfigured';

export interface AdminAccessStatus {
  authenticated: boolean;
  isFirebaseAuth: boolean;
  firebaseUid: string | null;
  email: string | null;
  emailVerified: boolean;
  adminConfigured: boolean;
  isAdmin: boolean;
  setupMode: AdminSetupMode;
  reason?: string;
}

export interface AdminMemberSummary {
  id: string;
  firebaseUid: string | null;
  name: string;
  email: string;
  storeName: string;
  primaryPlatform: PlatformId;
  authProvider: 'server-session' | 'firebase';
  planId: SubscriptionPlanId;
  createdAt: string;
  monthlyCount: number;
  monthlyLimit: number;
  lifetimeCount: number;
  breakdown: {
    discovery: number;
    competitor: number;
    strategy: number;
    feasibility?: number;
  };
  lastActiveAt: string | null;
}

export interface AdminActivityRecord {
  id: string;
  actorType: 'user' | 'guest';
  actorId: string;
  actorName: string;
  actorEmail: string;
  feature: 'discovery' | 'competitor' | 'strategy' | 'feasibility';
  summary: string;
  status: 'success' | 'insufficient_data' | 'error';
  createdAt: string;
}

export interface AdminErrorRecord {
  id: string;
  endpoint: string;
  statusCode: number;
  code: string;
  message: string;
  createdAt: string;
}

export interface AdminPlanDistributionItem {
  planId: SubscriptionPlanId;
  name: string;
  count: number;
  percentage: number;
}

export interface AdminDashboardOverview {
  verifiedAdminUid: string;
  setupMode: AdminSetupMode;
  monthKey: string;
  nextResetDate: string;
  dataSourceNote: string;
  stats: {
    totalUsers: number;
    todaySignups: number;
    freeUsers: number;
    paidUsers: number;
    totalAiAnalyses: number;
    monthlyAiAnalyses: number;
  };
  planDistribution: AdminPlanDistributionItem[];
  recentUsers: AdminMemberSummary[];
  recentActivities: AdminActivityRecord[];
  members: AdminMemberSummary[];
  operations: {
    aiApi: {
      configured: boolean;
      model: string;
      lastSuccessAt: string | null;
      lastErrorAt: string | null;
      lastErrorCode: string | null;
    };
    searchApi: {
      supported: boolean;
      provider: string;
      lastSuccessAt: string | null;
      lastErrorAt: string | null;
      lastErrorCode: string | null;
    };
    firebase: {
      configured: boolean;
      projectId: string;
      databaseId: string;
    };
    quotaSummary: {
      monthKey: string;
      nextResetDate: string;
      limitReachedUserCount: number;
      guestActiveSessions: number;
    };
    recentErrors: AdminErrorRecord[];
  };
}
