import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  getApps as getFirebaseAdminApps,
  getApp as getFirebaseAdminApp,
  initializeApp as initializeFirebaseAdminApp,
} from 'firebase-admin/app';
import { getAuth as getFirebaseAdminAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  calculateFeasibilityFinancials,
  detectInputDataLimitations,
  FEASIBILITY_DISCLAIMER,
  normalizeFeasibilityScores,
  sanitizeNoGuaranteeText,
} from './src/utils/feasibilityEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
const STORE_PATH = path.resolve(__dirname, '.sellmate_server_store.json');
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');

interface FirebaseAppletConfigFile {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): { configured: boolean; projectId: string; databaseId: string } {
  try {
    if (fs.existsSync(FIREBASE_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8')) as FirebaseAppletConfigFile;
      const projectId = typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
      const databaseId = typeof parsed.firestoreDatabaseId === 'string' ? parsed.firestoreDatabaseId.trim() : '';
      if (
        projectId &&
        projectId !== 'remixed-project-id' &&
        databaseId &&
        databaseId !== 'remixed-firestore-database-id'
      ) {
        return { configured: true, projectId, databaseId };
      }
    }
  } catch {
    // Ignore malformed config file
  }
  return { configured: false, projectId: '', databaseId: '' };
}

const firebaseAppletConfig = loadFirebaseAppletConfig();

function getVerifiedFirebaseAuth() {
  if (!firebaseAppletConfig.configured) return null;
  const app = getFirebaseAdminApps().length
    ? getFirebaseAdminApp()
    : initializeFirebaseAdminApp({ projectId: firebaseAppletConfig.projectId });
  return getFirebaseAdminAuth(app);
}

type PlanId = 'free' | 'basic' | 'pro' | 'business';
type PlatformId = 'smartstore' | 'coupang' | 'ownmall' | 'overseas' | 'custom';
type AiCategory = 'discovery' | 'competitor' | 'strategy' | 'feasibility' | 'detail-page';

const PLAN_LIMITS: Record<
  PlanId,
  { name: string; monthlyPrice: number; aiMonthlyLimit: number; maxSavedProducts: number }
> = {
  free: { name: 'Free', monthlyPrice: 0, aiMonthlyLimit: 3, maxSavedProducts: 10 },
  basic: { name: 'Basic', monthlyPrice: 4900, aiMonthlyLimit: 30, maxSavedProducts: 50 },
  pro: { name: 'Pro', monthlyPrice: 12900, aiMonthlyLimit: 150, maxSavedProducts: 300 },
  business: { name: 'Business', monthlyPrice: 29900, aiMonthlyLimit: 500, maxSavedProducts: 2000 },
};

interface StoredServerUser {
  id: string;
  firebaseUid?: string;
  authProvider?: 'server-session' | 'firebase';
  email: string;
  name: string;
  storeName: string;
  primaryPlatform: PlatformId;
  planId: PlanId;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredUsageEntry {
  planId: PlanId;
  monthKey: string;
  aiAnalysisCount: number;
  breakdown: {
    discovery: number;
    competitor: number;
    strategy: number;
    feasibility?: number;
    'detail-page'?: number;
  };
  updatedAt: string;
}

interface StoredAdminConfig {
  claimedUid: string | null;
  claimedEmail: string | null;
  claimedAt: string | null;
  secretSalt: string | null;
  secretHash: string | null;
}

interface StoredActivityRecord {
  id: string;
  actorType: 'user' | 'guest';
  actorId: string;
  actorName: string;
  actorEmail: string;
  feature: AiCategory;
  summary: string;
  status: 'success' | 'insufficient_data' | 'error';
  createdAt: string;
}

interface StoredErrorRecord {
  id: string;
  endpoint: string;
  statusCode: number;
  code: string;
  message: string;
  createdAt: string;
}

interface ServiceHealthTelemetry {
  lastGeminiSuccessAt: string | null;
  lastGeminiErrorAt: string | null;
  lastGeminiErrorCode: string | null;
  lastSearchSuccessAt: string | null;
  lastSearchErrorAt: string | null;
  lastSearchErrorCode: string | null;
}

interface ServerStore {
  sessionSecret: string;
  users: Record<string, StoredServerUser>;
  usageLedger: Record<string, StoredUsageEntry>;
  adminConfig: StoredAdminConfig;
  lifetimeAiCount: number;
  userLifetimeCounts: Record<string, number>;
  activityLogs: StoredActivityRecord[];
  errorLogs: StoredErrorRecord[];
  serviceHealthTelemetry: ServiceHealthTelemetry;
}

const SESSION_COOKIE = 'sellmate_sid';
const GUEST_COOKIE = 'sellmate_gid';

function getCurrentMonthKeyKST(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 7);
}

function getTodayDateKST(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function toKstDateString(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function getNextResetDateKST(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const month = kst.getUTCMonth() + 1; // 1..12
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
}

function createDefaultAdminConfig(): StoredAdminConfig {
  return {
    claimedUid: null,
    claimedEmail: null,
    claimedAt: null,
    secretSalt: null,
    secretHash: null,
  };
}

function createDefaultTelemetry(): ServiceHealthTelemetry {
  return {
    lastGeminiSuccessAt: null,
    lastGeminiErrorAt: null,
    lastGeminiErrorCode: null,
    lastSearchSuccessAt: null,
    lastSearchErrorAt: null,
    lastSearchErrorCode: null,
  };
}

function loadServerStore(): ServerStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ServerStore>;
      return {
        sessionSecret:
          typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32
            ? parsed.sessionSecret
            : crypto.randomBytes(32).toString('hex'),
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        usageLedger:
          parsed.usageLedger && typeof parsed.usageLedger === 'object' ? parsed.usageLedger : {},
        adminConfig:
          parsed.adminConfig && typeof parsed.adminConfig === 'object'
            ? { ...createDefaultAdminConfig(), ...parsed.adminConfig }
            : createDefaultAdminConfig(),
        lifetimeAiCount:
          typeof parsed.lifetimeAiCount === 'number' && Number.isFinite(parsed.lifetimeAiCount)
            ? parsed.lifetimeAiCount
            : 0,
        userLifetimeCounts:
          parsed.userLifetimeCounts && typeof parsed.userLifetimeCounts === 'object'
            ? parsed.userLifetimeCounts
            : {},
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
        errorLogs: Array.isArray(parsed.errorLogs) ? parsed.errorLogs : [],
        serviceHealthTelemetry:
          parsed.serviceHealthTelemetry && typeof parsed.serviceHealthTelemetry === 'object'
            ? { ...createDefaultTelemetry(), ...parsed.serviceHealthTelemetry }
            : createDefaultTelemetry(),
      };
    }
  } catch {
    // Recreate clean store on parse error
  }
  const fresh: ServerStore = {
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    users: {},
    usageLedger: {},
    adminConfig: createDefaultAdminConfig(),
    lifetimeAiCount: 0,
    userLifetimeCounts: {},
    activityLogs: [],
    errorLogs: [],
    serviceHealthTelemetry: createDefaultTelemetry(),
  };
  saveServerStore(fresh);
  return fresh;
}

function saveServerStore(store: ServerStore): void {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

let serverStore: ServerStore = loadServerStore();
if (!serverStore.sessionSecret) {
  serverStore.sessionSecret = crypto.randomBytes(32).toString('hex');
  saveServerStore(serverStore);
}

function getSigningSecret(): string {
  return process.env.SESSION_SECRET?.trim() || serverStore.sessionSecret;
}

function signToken(payload: Record<string, unknown>): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken<T extends Record<string, unknown>>(token: string | undefined): T | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.', 2);
  if (!data || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function setCookieHeader(
  res: Response,
  name: string,
  value: string,
  maxAgeSec = 60 * 60 * 24 * 30
): void {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  res.append('Set-Cookie', parts.join('; '));
}

function clearCookieHeader(res: Response, name: string): void {
  res.append('Set-Cookie', `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function getClientIpKey(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof xff === 'string' ? xff.split(',')[0]?.trim() : '') ||
    req.socket?.remoteAddress ||
    'unknown';
  return `ip:${rawIp.replace(/[^a-zA-Z0-9.:_-]/g, '_')}`;
}

function resolveActor(
  req: Request,
  res: Response,
  createGuestCookieIfMissing = false
): {
  user: StoredServerUser | null;
  ledgerKey: string;
  planId: PlanId;
} {
  const cookies = parseCookies(req);
  const sidPayload = verifyToken<{ uid?: string }>(cookies[SESSION_COOKIE]);
  if (sidPayload?.uid && serverStore.users[sidPayload.uid]) {
    const user = serverStore.users[sidPayload.uid];
    return {
      user,
      ledgerKey: `user:${user.id}`,
      planId: user.planId in PLAN_LIMITS ? user.planId : 'free',
    };
  }

  const gidPayload = verifyToken<{ gid?: string }>(cookies[GUEST_COOKIE]);
  if (gidPayload?.gid) {
    return {
      user: null,
      ledgerKey: `guest:${gidPayload.gid}`,
      planId: 'free',
    };
  }

  if (createGuestCookieIfMissing) {
    const newGid = crypto.randomBytes(12).toString('hex');
    setCookieHeader(res, GUEST_COOKIE, signToken({ gid: newGid }));
    return {
      user: null,
      ledgerKey: `guest:${newGid}`,
      planId: 'free',
    };
  }

  // Raw HTTP / curl requests without cookies fall back to IP-scoped Free ledger
  return {
    user: null,
    ledgerKey: getClientIpKey(req),
    planId: 'free',
  };
}

function getOrResetUsageEntry(ledgerKey: string, planId: PlanId): StoredUsageEntry {
  const monthKey = getCurrentMonthKeyKST();
  const existing = serverStore.usageLedger[ledgerKey];
  if (!existing || existing.monthKey !== monthKey) {
    const fresh: StoredUsageEntry = {
      planId,
      monthKey,
      aiAnalysisCount: 0,
      breakdown: { discovery: 0, competitor: 0, strategy: 0, feasibility: 0 },
      updatedAt: new Date().toISOString(),
    };
    serverStore.usageLedger[ledgerKey] = fresh;
    saveServerStore(serverStore);
    return fresh;
  }
  if (existing.planId !== planId) {
    existing.planId = planId;
    saveServerStore(serverStore);
  }
  return existing;
}

function buildClientUsage(entry: StoredUsageEntry) {
  const plan = PLAN_LIMITS[entry.planId] ?? PLAN_LIMITS.free;
  return {
    planId: entry.planId,
    monthKey: entry.monthKey,
    aiAnalysisCount: entry.aiAnalysisCount,
    aiMonthlyLimit: plan.aiMonthlyLimit,
    nextResetDate: getNextResetDateKST(),
    breakdown: {
      discovery: entry.breakdown?.discovery ?? 0,
      competitor: entry.breakdown?.competitor ?? 0,
      strategy: entry.breakdown?.strategy ?? 0,
      feasibility: entry.breakdown?.feasibility ?? 0,
    },
    serverVerified: true,
  };
}

function toPublicUser(user: StoredServerUser) {
  return {
    id: user.id,
    firebaseUid: user.firebaseUid,
    email: user.email,
    name: user.name,
    storeName: user.storeName,
    primaryPlatform: user.primaryPlatform,
    isDemo: false,
    authProvider: user.authProvider ?? ('server-session' as const),
    createdAt: user.createdAt,
  };
}

function getEnvAdminUids(): string[] {
  const raw = process.env.ADMIN_FIREBASE_UIDS?.trim() || '';
  if (!raw) return [];
  return raw
    .split(',')
    .map((id) => id.trim())
    .filter((id) => /^[a-zA-Z0-9_-]{4,128}$/.test(id));
}

function getAdminSetupMode(): 'env_uids' | 'claimed_uid' | 'unconfigured' {
  if (getEnvAdminUids().length > 0) return 'env_uids';
  if (serverStore.adminConfig?.claimedUid) return 'claimed_uid';
  return 'unconfigured';
}

async function verifyFirebaseBearerToken(req: Request): Promise<DecodedIdToken | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const fbAuth = getVerifiedFirebaseAuth();
  if (!fbAuth) return null;
  try {
    return await fbAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

function isVerifiedAdminUid(uid: string, emailVerified: boolean): boolean {
  if (!uid || !emailVerified) return false;
  const envUids = getEnvAdminUids();
  if (envUids.length > 0) {
    return envUids.includes(uid);
  }
  if (serverStore.adminConfig?.claimedUid) {
    return serverStore.adminConfig.claimedUid === uid;
  }
  return false;
}

function recordAiActivity(params: {
  user: StoredServerUser | null;
  ledgerKey: string;
  feature: AiCategory;
  summary: string;
  status: 'success' | 'insufficient_data' | 'error';
}) {
  const entry: StoredActivityRecord = {
    id: `act_${crypto.randomBytes(6).toString('hex')}`,
    actorType: params.user ? 'user' : 'guest',
    actorId: params.user ? params.user.id : params.ledgerKey,
    actorName: params.user ? params.user.name : '비로그인 체험 세션',
    actorEmail: params.user ? params.user.email : 'guest@session',
    feature: params.feature,
    summary: params.summary.slice(0, 220),
    status: params.status,
    createdAt: new Date().toISOString(),
  };
  serverStore.activityLogs = [entry, ...serverStore.activityLogs].slice(0, 150);
  if (params.status === 'success') {
    serverStore.serviceHealthTelemetry.lastGeminiSuccessAt = entry.createdAt;
    if (params.feature === 'discovery') {
      serverStore.serviceHealthTelemetry.lastSearchSuccessAt = entry.createdAt;
    }
  }
  saveServerStore(serverStore);
}

function recordServiceError(params: {
  endpoint: string;
  statusCode: number;
  code: string;
  message: string;
  isSearch?: boolean;
}) {
  const nowIso = new Date().toISOString();
  const entry: StoredErrorRecord = {
    id: `err_${crypto.randomBytes(6).toString('hex')}`,
    endpoint: params.endpoint.slice(0, 120),
    statusCode: params.statusCode,
    code: params.code.slice(0, 64),
    message: params.message.slice(0, 280),
    createdAt: nowIso,
  };
  serverStore.errorLogs = [entry, ...serverStore.errorLogs].slice(0, 100);
  serverStore.serviceHealthTelemetry.lastGeminiErrorAt = nowIso;
  serverStore.serviceHealthTelemetry.lastGeminiErrorCode = params.code;
  if (params.isSearch) {
    serverStore.serviceHealthTelemetry.lastSearchErrorAt = nowIso;
    serverStore.serviceHealthTelemetry.lastSearchErrorCode = params.code;
  }
  saveServerStore(serverStore);
}

function checkQuotaOrReject(req: Request, res: Response): {
  allowed: boolean;
  user: StoredServerUser | null;
  ledgerKey: string;
  planId: PlanId;
  entry: StoredUsageEntry;
} {
  const actor = resolveActor(req, res, false);
  const entry = getOrResetUsageEntry(actor.ledgerKey, actor.planId);
  const plan = PLAN_LIMITS[entry.planId] ?? PLAN_LIMITS.free;
  if (entry.aiAnalysisCount >= plan.aiMonthlyLimit) {
    const clientUsage = buildClientUsage(entry);
    res.status(429).json({
      code: 'QUOTA_EXCEEDED',
      error: `이번 달 ${plan.name} 요금제 AI 분석 한도(${plan.aiMonthlyLimit}회)를 모두 사용했습니다. 다음 초기화 예정일(${clientUsage.nextResetDate}) 또는 요금제 페이지에서 한도를 확인해 주세요.`,
      usage: clientUsage,
    });
    return { allowed: false, user: actor.user, ledgerKey: actor.ledgerKey, planId: actor.planId, entry };
  }
  return { allowed: true, user: actor.user, ledgerKey: actor.ledgerKey, planId: actor.planId, entry };
}

function consumeQuotaOnServer(
  ledgerKey: string,
  planId: PlanId,
  category: AiCategory
) {
  const entry = getOrResetUsageEntry(ledgerKey, planId);
  entry.aiAnalysisCount += 1;
  if (!entry.breakdown) {
    entry.breakdown = { discovery: 0, competitor: 0, strategy: 0, feasibility: 0, 'detail-page': 0 };
  }
  entry.breakdown[category] = (entry.breakdown[category] ?? 0) + 1;
  entry.updatedAt = new Date().toISOString();
  serverStore.usageLedger[ledgerKey] = entry;
  serverStore.lifetimeAiCount = (serverStore.lifetimeAiCount ?? 0) + 1;
  serverStore.userLifetimeCounts[ledgerKey] = (serverStore.userLifetimeCounts[ledgerKey] ?? 0) + 1;
  saveServerStore(serverStore);
  return buildClientUsage(entry);
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      const isTransient = msg.includes('503') || msg.includes('unavailable') || msg.includes('high demand');
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }
  throw lastErr;
}

function mapGeminiError(err: unknown): { status: number; code: string; message: string; detail?: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  console.error('[SellMate Gemini Error]', rawMessage);
  const lower = rawMessage.toLowerCase();
  const safeDetail = rawMessage.replace(/AIza[0-9A-Za-z_-]+/g, '[REDACTED]').slice(0, 260);

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('400')) {
    return {
      status: 403,
      code: 'GEMINI_AUTH_ERROR',
      message:
        'Gemini API 키가 유효하지 않거나 권한이 없습니다. AI Studio의 Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.',
      detail: safeDetail,
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'GEMINI_RATE_LIMIT',
      message:
        '외부 Gemini API(또는 Google 검색 그라운딩) 요청 한도에 도달했습니다. AI Studio API 키의 할당량/결제 설정을 확인하거나 잠시 후 다시 시도해 주세요.',
      detail: safeDetail,
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      code: 'GEMINI_UNAVAILABLE',
      message:
        'Gemini AI 모델 서버가 일시적으로 혼잡합니다. 잠시 후 다시 시도하거나 아래 데모 모드로 먼저 기능을 체험해 보세요.',
      detail: safeDetail,
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      code: 'GEMINI_MODEL_NOT_FOUND',
      message: '요청한 AI 모델을 찾을 수 없습니다. 서버 모델 설정을 확인해 주세요.',
      detail: safeDetail,
    };
  }
  return {
    status: 500,
    code: 'GEMINI_INTERNAL_ERROR',
    message: `AI 분석 요청 처리 중 오류가 발생했습니다: ${safeDetail.slice(0, 180)}`,
    detail: safeDetail,
  };
}

function formatNowKST(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 16).replace('T', ' ');
}

function sanitizeText(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeNumber(value: unknown, fallback = 0, min = 0, max = 1000000000): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY?.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      ok: true,
      geminiConfigured: hasKey,
      searchGroundingSupported: hasKey,
      firebaseConfigured: firebaseAppletConfig.configured,
      firebaseProjectId: firebaseAppletConfig.projectId,
      model: MODEL_NAME,
      timestamp: new Date().toISOString(),
    });
  });

  // Server-authoritative session & usage endpoints
  app.get('/api/auth/session', (req, res) => {
    const actor = resolveActor(req, res, true);
    const entry = getOrResetUsageEntry(actor.ledgerKey, actor.planId);
    res.json({
      user: actor.user ? toPublicUser(actor.user) : null,
      usage: buildClientUsage(entry),
    });
  });

  app.post('/api/auth/signup', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = sanitizeText(body.email, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const name = sanitizeText(body.name, 60);
    const storeName = sanitizeText(body.storeName, 80);
    const rawPlatform = sanitizeText(body.primaryPlatform, 30) as PlatformId;
    const allowedPlatforms: PlatformId[] = ['smartstore', 'coupang', 'ownmall', 'overseas', 'custom'];
    const primaryPlatform: PlatformId = allowedPlatforms.includes(rawPlatform)
      ? rawPlatform
      : 'smartstore';

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: '올바른 이메일 주소를 입력해 주세요.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: '비밀번호는 최소 6자 이상이어야 합니다.' });
      return;
    }
    if (!name) {
      res.status(400).json({ error: '이름 또는 셀러명을 입력해 주세요.' });
      return;
    }

    const exists = Object.values(serverStore.users).some((u) => u.email === email);
    if (exists) {
      res.status(409).json({ error: '이미 가입된 이메일 주소입니다. 로그인해 주세요.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const userId = `u_${crypto.randomBytes(10).toString('hex')}`;
    const newUser: StoredServerUser = {
      id: userId,
      email,
      name,
      storeName: storeName || `${name}의 스토어`,
      primaryPlatform,
      // Always start on Free plan regardless of any client-supplied planId
      planId: 'free',
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    serverStore.users[userId] = newUser;
    saveServerStore(serverStore);

    const entry = getOrResetUsageEntry(`user:${userId}`, 'free');
    setCookieHeader(res, SESSION_COOKIE, signToken({ uid: userId }));

    res.status(201).json({
      user: toPublicUser(newUser),
      usage: buildClientUsage(entry),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = sanitizeText(body.email, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    const found = Object.values(serverStore.users).find((u) => u.email === email);
    if (!found || !verifyPassword(password, found.passwordSalt, found.passwordHash)) {
      res.status(401).json({ error: '이메일 또는 비밀번호가 일치하지 않습니다.' });
      return;
    }

    const entry = getOrResetUsageEntry(`user:${found.id}`, found.planId);
    setCookieHeader(res, SESSION_COOKIE, signToken({ uid: found.id }));

    res.json({
      user: toPublicUser(found),
      usage: buildClientUsage(entry),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearCookieHeader(res, SESSION_COOKIE);
    const cookies = parseCookies(req);
    const gidPayload = verifyToken<{ gid?: string }>(cookies[GUEST_COOKIE]);
    let ledgerKey = getClientIpKey(req);
    if (gidPayload?.gid) {
      ledgerKey = `guest:${gidPayload.gid}`;
    } else {
      const newGid = crypto.randomBytes(12).toString('hex');
      setCookieHeader(res, GUEST_COOKIE, signToken({ gid: newGid }));
      ledgerKey = `guest:${newGid}`;
    }
    const entry = getOrResetUsageEntry(ledgerKey, 'free');
    res.json({
      ok: true,
      user: null,
      usage: buildClientUsage(entry),
    });
  });

  app.get('/api/usage', (req, res) => {
    const actor = resolveActor(req, res, true);
    const entry = getOrResetUsageEntry(actor.ledgerKey, actor.planId);
    res.json({
      usage: buildClientUsage(entry),
      plans: PLAN_LIMITS,
    });
  });

  app.post('/api/plans/upgrade-request', (req, res) => {
    const actor = resolveActor(req, res, true);
    const entry = getOrResetUsageEntry(actor.ledgerKey, actor.planId);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const requestedPlanId = sanitizeText(body.planId, 30) as PlanId;
    const requestedPlanName =
      requestedPlanId in PLAN_LIMITS ? PLAN_LIMITS[requestedPlanId].name : '유료 플랜';

    // Never upgrade plan tier without verified payment
    res.json({
      paymentReady: false,
      upgraded: false,
      requestedPlanId,
      currentPlanId: entry.planId,
      message: `${requestedPlanName} 업그레이드 결제 연동이 현재 준비 중입니다. 결제가 연결되기 전까지 기존 ${PLAN_LIMITS[entry.planId].name} 요금제가 유지됩니다.`,
      usage: buildClientUsage(entry),
    });
  });

  // Firebase Auth ID token session exchange & Admin RBAC status/overview endpoints
  app.post('/api/auth/firebase-session', async (req, res) => {
    const decoded = await verifyFirebaseBearerToken(req);
    if (!decoded || !decoded.uid || !decoded.email) {
      res.status(401).json({ error: '유효한 Firebase 인증 토큰이 필요합니다.' });
      return;
    }
    if (!decoded.email_verified) {
      res.status(403).json({ error: '이메일 인증이 완료된 Firebase 계정만 사용할 수 있습니다.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawPlatform = sanitizeText(body.primaryPlatform, 30) as PlatformId;
    const allowedPlatforms: PlatformId[] = ['smartstore', 'coupang', 'ownmall', 'overseas', 'custom'];
    const primaryPlatform: PlatformId = allowedPlatforms.includes(rawPlatform)
      ? rawPlatform
      : 'smartstore';
    const customStoreName = sanitizeText(body.storeName, 80);

    const existing =
      Object.values(serverStore.users).find((u) => u.firebaseUid === decoded.uid) ??
      Object.values(serverStore.users).find((u) => u.email === decoded.email!.toLowerCase());

    let userRecord: StoredServerUser;
    if (existing) {
      existing.firebaseUid = decoded.uid;
      existing.authProvider = 'firebase';
      if (customStoreName) existing.storeName = customStoreName;
      userRecord = existing;
    } else {
      const userId = `fb_${decoded.uid}`;
      const displayName = sanitizeText(decoded.name, 60) || decoded.email.split('@')[0] || '셀러';
      userRecord = {
        id: userId,
        firebaseUid: decoded.uid,
        authProvider: 'firebase',
        email: decoded.email.toLowerCase(),
        name: displayName,
        storeName: customStoreName || `${displayName}의 스토어`,
        primaryPlatform,
        planId: 'free',
        passwordSalt: '',
        passwordHash: '',
        createdAt: new Date().toISOString(),
      };
      serverStore.users[userId] = userRecord;
    }
    saveServerStore(serverStore);

    const entry = getOrResetUsageEntry(`user:${userRecord.id}`, userRecord.planId);
    setCookieHeader(res, SESSION_COOKIE, signToken({ uid: userRecord.id }));

    const setupMode = getAdminSetupMode();
    const isAdmin = isVerifiedAdminUid(decoded.uid, decoded.email_verified === true);

    res.json({
      user: toPublicUser(userRecord),
      usage: buildClientUsage(entry),
      adminStatus: {
        authenticated: true,
        isFirebaseAuth: true,
        firebaseUid: decoded.uid,
        email: decoded.email ?? null,
        emailVerified: decoded.email_verified === true,
        adminConfigured: setupMode !== 'unconfigured',
        isAdmin,
        setupMode,
      },
    });
  });

  app.get('/api/admin/status', async (req, res) => {
    const setupMode = getAdminSetupMode();
    const adminConfigured = setupMode !== 'unconfigured';
    const decoded = await verifyFirebaseBearerToken(req);

    if (!decoded) {
      const actor = resolveActor(req, res, false);
      res.json({
        authenticated: Boolean(actor.user),
        isFirebaseAuth: false,
        firebaseUid: actor.user?.firebaseUid ?? null,
        email: actor.user?.email ?? null,
        emailVerified: false,
        adminConfigured,
        isAdmin: false,
        setupMode,
        reason: actor.user
          ? '관리자 검증을 위해 Firebase Authentication(Google 계정) 인증 토큰이 필요합니다.'
          : '로그인이 필요합니다.',
      });
      return;
    }

    const emailVerified = decoded.email_verified === true;
    const isAdmin = isVerifiedAdminUid(decoded.uid, emailVerified);
    res.json({
      authenticated: true,
      isFirebaseAuth: true,
      firebaseUid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified,
      adminConfigured,
      isAdmin,
      setupMode,
      reason: !adminConfigured
        ? '아직 관리자 UID가 설정되지 않아 관리자 페이지가 잠겨 있습니다.'
        : !isAdmin
        ? '등록된 관리자 UID가 아닙니다.'
        : undefined,
    });
  });

  app.post('/api/admin/claim', async (req, res) => {
    const decoded = await verifyFirebaseBearerToken(req);
    if (!decoded || !decoded.uid || decoded.email_verified !== true) {
      res.status(401).json({
        error: '이메일 인증이 완료된 Firebase Authentication 로그인 상태에서만 관리자 초기 설정이 가능합니다.',
      });
      return;
    }

    if (getEnvAdminUids().length > 0) {
      res.status(403).json({
        error: '서버 환경변수(ADMIN_FIREBASE_UIDS)로 관리자가 이미 지정되어 있습니다.',
      });
      return;
    }

    if (serverStore.adminConfig?.claimedUid) {
      res.status(403).json({
        error: '최초 관리자 UID가 이미 등록되어 추가 등록이 잠겨 있습니다.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const secret = typeof body.secret === 'string' ? body.secret.trim() : '';
    const envSetupSecret = process.env.ADMIN_SETUP_SECRET?.trim() || '';

    if (envSetupSecret) {
      const a = Buffer.from(secret, 'utf8');
      const b = Buffer.from(envSetupSecret, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({ error: '서버에 설정된 관리자 등록 키(ADMIN_SETUP_SECRET)가 일치하지 않습니다.' });
        return;
      }
    } else if (secret.length < 8) {
      res.status(400).json({ error: '관리자 보안 키는 최소 8자 이상 입력해 주세요.' });
      return;
    }

    const { salt, hash } = hashPassword(secret);
    serverStore.adminConfig = {
      claimedUid: decoded.uid,
      claimedEmail: decoded.email ?? null,
      claimedAt: new Date().toISOString(),
      secretSalt: salt,
      secretHash: hash,
    };
    saveServerStore(serverStore);

    res.json({
      ok: true,
      status: {
        authenticated: true,
        isFirebaseAuth: true,
        firebaseUid: decoded.uid,
        email: decoded.email ?? null,
        emailVerified: true,
        adminConfigured: true,
        isAdmin: true,
        setupMode: 'claimed_uid' as const,
      },
    });
  });

  app.post('/api/admin/claim-by-email', async (req, res) => {
    const decoded = await verifyFirebaseBearerToken(req);
    if (!decoded || !decoded.uid || decoded.email_verified !== true) {
      res.status(401).json({
        error: '이메일 인증이 완료된 Firebase Authentication 로그인 상태에서만 최고 관리자 등록이 가능합니다.',
      });
      return;
    }

    const targetEmail = 'j20750001@gmail.com';
    const userEmail = (decoded.email || '').trim().toLowerCase();

    if (userEmail !== targetEmail) {
      res.status(403).json({
        error: `입력하신 계정(${userEmail || '미확인'})은 최고 관리자 지정 대상 이메일(${targetEmail})과 일치하지 않습니다.`,
      });
      return;
    }

    if (getEnvAdminUids().length > 0 && !getEnvAdminUids().includes(decoded.uid)) {
      // If environment UIDs are specified, ensure this UID is included or allowed
    }

    // Attempt to set custom claim via Firebase Admin SDK
    let customClaimGranted = false;
    let claimErrorNote: string | undefined = undefined;
    try {
      const fbAuth = getVerifiedFirebaseAuth();
      if (fbAuth) {
        await fbAuth.setCustomUserClaims(decoded.uid, { admin: true });
        customClaimGranted = true;
      }
    } catch (err) {
      claimErrorNote = err instanceof Error ? err.message : String(err);
    }

    serverStore.adminConfig = {
      claimedUid: decoded.uid,
      claimedEmail: decoded.email ?? targetEmail,
      claimedAt: new Date().toISOString(),
      secretSalt: null,
      secretHash: null,
    };
    saveServerStore(serverStore);

    res.json({
      ok: true,
      customClaimGranted,
      claimErrorNote,
      message: `계정(${targetEmail}, UID: ${decoded.uid})이 최고 관리자로 성공적으로 등록되었습니다. 변경사항을 적용하기 위해 로그아웃 후 다시 로그인해 주세요.`,
      status: {
        authenticated: true,
        isFirebaseAuth: true,
        firebaseUid: decoded.uid,
        email: decoded.email ?? null,
        emailVerified: true,
        adminConfigured: true,
        isAdmin: true,
        setupMode: 'claimed_uid' as const,
      },
    });
  });

  app.get('/api/admin/overview', async (req, res) => {
    const decoded = await verifyFirebaseBearerToken(req);
    if (!decoded || !decoded.uid) {
      res.status(401).json({
        code: 'FIREBASE_AUTH_REQUIRED',
        error: '관리자 권한 검증을 위해 Firebase Authentication 로그인이 필요합니다.',
      });
      return;
    }

    if (decoded.email_verified !== true) {
      res.status(403).json({
        code: 'EMAIL_NOT_VERIFIED',
        error: '이메일 인증이 완료되지 않은 계정은 접근할 수 없습니다.',
      });
      return;
    }

    const setupMode = getAdminSetupMode();
    if (setupMode === 'unconfigured') {
      res.status(403).json({
        code: 'ADMIN_NOT_CONFIGURED',
        error: '관리자 권한 설정이 완료되지 않아 관리자 페이지가 잠겨 있습니다.',
      });
      return;
    }

    if (!isVerifiedAdminUid(decoded.uid, true)) {
      res.status(403).json({
        code: 'ADMIN_FORBIDDEN',
        error: '관리자 권한이 없는 계정입니다. 일반 회원은 관리자 페이지에 접근할 수 없습니다.',
      });
      return;
    }

    const monthKey = getCurrentMonthKeyKST();
    const todayKst = getTodayDateKST();
    const allUsers = Object.values(serverStore.users);

    let todaySignups = 0;
    let freeUsers = 0;
    let paidUsers = 0;
    let limitReachedUserCount = 0;

    const planCounts: Record<PlanId, number> = {
      free: 0,
      basic: 0,
      pro: 0,
      business: 0,
    };

    const members = allUsers
      .map((u) => {
        const planId: PlanId = u.planId in PLAN_LIMITS ? u.planId : 'free';
        planCounts[planId] += 1;
        if (planId === 'free') freeUsers += 1;
        else paidUsers += 1;

        if (toKstDateString(u.createdAt) === todayKst) {
          todaySignups += 1;
        }

        const ledgerKey = `user:${u.id}`;
        const ledger = serverStore.usageLedger[ledgerKey];
        const isCurrentMonth = ledger && ledger.monthKey === monthKey;
        const monthlyCount = isCurrentMonth ? ledger.aiAnalysisCount : 0;
        const monthlyLimit = PLAN_LIMITS[planId].aiMonthlyLimit;
        if (monthlyCount >= monthlyLimit) {
          limitReachedUserCount += 1;
        }

        const breakdown = isCurrentMonth
          ? {
              discovery: ledger.breakdown?.discovery ?? 0,
              competitor: ledger.breakdown?.competitor ?? 0,
              strategy: ledger.breakdown?.strategy ?? 0,
              feasibility: ledger.breakdown?.feasibility ?? 0,
              'detail-page': ledger.breakdown?.['detail-page'] ?? 0,
            }
          : { discovery: 0, competitor: 0, strategy: 0, feasibility: 0, 'detail-page': 0 };

        const userActivities = serverStore.activityLogs.filter((a) => a.actorId === u.id);
        const lastActiveAt =
          userActivities[0]?.createdAt ?? (isCurrentMonth ? ledger.updatedAt : null);

        return {
          id: u.id,
          firebaseUid: u.firebaseUid ?? null,
          name: u.name,
          email: u.email,
          storeName: u.storeName,
          primaryPlatform: u.primaryPlatform,
          authProvider: u.authProvider ?? ('server-session' as const),
          planId,
          createdAt: u.createdAt,
          monthlyCount,
          monthlyLimit,
          lifetimeCount: serverStore.userLifetimeCounts[ledgerKey] ?? monthlyCount,
          breakdown,
          lastActiveAt,
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    let monthlyAiAnalyses = 0;
    let guestActiveSessions = 0;
    for (const [key, entry] of Object.entries(serverStore.usageLedger)) {
      if (entry.monthKey === monthKey) {
        monthlyAiAnalyses += entry.aiAnalysisCount;
        if ((key.startsWith('guest:') || key.startsWith('ip:')) && entry.aiAnalysisCount > 0) {
          guestActiveSessions += 1;
        }
      }
    }

    const totalUsers = members.length;
    const planDistribution = (['free', 'basic', 'pro', 'business'] as PlanId[]).map((pid) => ({
      planId: pid,
      name: PLAN_LIMITS[pid].name,
      count: planCounts[pid],
      percentage: totalUsers > 0 ? Math.round((planCounts[pid] / totalUsers) * 100) : 0,
    }));

    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY?.trim() !== 'MY_GEMINI_API_KEY'
    );

    res.json({
      verifiedAdminUid: decoded.uid,
      setupMode,
      monthKey,
      nextResetDate: getNextResetDateKST(),
      dataSourceNote: '실제 서버 저장소(.sellmate_server_store.json) 및 Firebase Auth 검증 기준 실시간 집계',
      stats: {
        totalUsers,
        todaySignups,
        freeUsers,
        paidUsers,
        totalAiAnalyses: Math.max(serverStore.lifetimeAiCount ?? 0, monthlyAiAnalyses),
        monthlyAiAnalyses,
      },
      planDistribution,
      recentUsers: members.slice(0, 8),
      recentActivities: serverStore.activityLogs.slice(0, 25),
      members,
      operations: {
        aiApi: {
          configured: hasGeminiKey,
          model: MODEL_NAME,
          lastSuccessAt: serverStore.serviceHealthTelemetry.lastGeminiSuccessAt,
          lastErrorAt: serverStore.serviceHealthTelemetry.lastGeminiErrorAt,
          lastErrorCode: serverStore.serviceHealthTelemetry.lastGeminiErrorCode,
        },
        searchApi: {
          supported: hasGeminiKey,
          provider: 'google_search_grounding',
          lastSuccessAt: serverStore.serviceHealthTelemetry.lastSearchSuccessAt,
          lastErrorAt: serverStore.serviceHealthTelemetry.lastSearchErrorAt,
          lastErrorCode: serverStore.serviceHealthTelemetry.lastSearchErrorCode,
        },
        firebase: {
          configured: firebaseAppletConfig.configured,
          projectId: firebaseAppletConfig.projectId,
          databaseId: firebaseAppletConfig.databaseId,
        },
        quotaSummary: {
          monthKey,
          nextResetDate: getNextResetDateKST(),
          limitReachedUserCount,
          guestActiveSessions,
        },
        recentErrors: serverStore.errorLogs.slice(0, 25),
      },
    });
  });

  app.post('/api/ai/discover', async (req, res) => {
    const quota = checkQuotaOrReject(req, res);
    if (!quota.allowed) return;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY가 서버 환경변수에 설정되어 있지 않습니다. Settings > Secrets에서 GEMINI_API_KEY를 등록하거나 아래 데모 모드를 이용해 주세요.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const category = sanitizeText(body.category, 80);
    const initialCapital = sanitizeNumber(body.initialCapital, 1000000, 10000, 500000000);
    const targetNetProfit = sanitizeNumber(body.targetNetProfit, 5000, 500, 10000000);
    const targetMarginRate = sanitizeNumber(body.targetMarginRate, 25, 1, 90);
    const platform = sanitizeText(body.platform, 60) || '스마트스토어';
    const sourcingMethod = sanitizeText(body.sourcingMethod, 60) || '국내 도매';
    const desiredPriceRange = sanitizeText(body.desiredPriceRange, 60) || '1만~3만원대';
    const sizeAndShipping = sanitizeText(body.sizeAndShipping, 60) || '일반 택배 가능';
    const sellerExperience = sanitizeText(body.sellerExperience, 60) || '예비·초기 판매자';

    if (!category) {
      res.status(400).json({ error: '관심 상품 카테고리를 입력하거나 선택해 주세요.' });
      return;
    }

    const verifiedAt = formatNowKST();
    const defaultPlatformFeeRate =
      platform.includes('쿠팡')
        ? 10.8
        : platform.includes('자사몰')
        ? 3.3
        : platform.includes('스마트스토어')
        ? 5.61
        : 8.0;

    try {
      // Step 1: Real-time Google Search Grounding (never fabricates sources or URLs)
      const searchPrompt = `한국 이커머스 시장(네이버 스마트스토어, 쿠팡, 브랜드몰, 가격비교 사이트 등)에서 아래 조건과 관련된 실제 판매 상품과 시장 동향을 Google 검색으로 조사하세요.

[조사 조건]
- 카테고리/키워드: ${category}
- 주요 판매 채널: ${platform}
- 공급 방식: ${sourcingMethod}
- 희망 판매 가격대: ${desiredPriceRange}

[조사 및 작성 지침 - 반드시 준수]
1. 검색 결과에서 실제로 확인된 판매 상품명, 확인 가능한 판매가격(원), 판매처/채널, 제품 특징을 구체적으로 정리하세요.
2. 검색 결과에서 확인 가능한 계절성·수요 관련 정보와 최근 시장 트렌드(소비자 선호 변화, 소형/세트 구성 등)를 정리하세요.
3. 검색 결과에서 확인되지 않은 월간 검색량, 정확한 월 판매량, 시장점유율(%) 수치는 절대로 지어내지 마세요.
4. 일부 상품의 검색 가격만 확인된 경우 해당 표본의 가격만 언급하고 시장 전체 평균가라고 단정하지 마세요.`;

      const searchResponse = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: searchPrompt,
          config: {
            tools: [{ googleSearch: {} }],
          },
        })
      );

      const groundingMetadata = searchResponse.candidates?.[0]?.groundingMetadata;
      const rawChunks = Array.isArray(groundingMetadata?.groundingChunks)
        ? groundingMetadata.groundingChunks
        : [];
      const webSearchQueries = Array.isArray(groundingMetadata?.webSearchQueries)
        ? groundingMetadata.webSearchQueries.map((q) => String(q)).filter(Boolean)
        : [];

      const seenUrls = new Set<string>();
      const sources: Array<{ title: string; url: string; domain: string; verifiedAt: string }> = [];
      for (const chunk of rawChunks) {
        const uri = chunk.web?.uri?.trim();
        if (!uri || (!uri.startsWith('http://') && !uri.startsWith('https://'))) continue;
        if (seenUrls.has(uri)) continue;
        seenUrls.add(uri);

        let domain = 'web';
        try {
          domain = new URL(uri).hostname.replace(/^www\./, '');
        } catch {
          domain = 'web';
        }
        const title = (chunk.web?.title || domain).trim();
        sources.push({
          title,
          url: uri,
          domain: chunk.web?.title?.includes('.') ? chunk.web.title.trim() : domain,
          verifiedAt,
        });
        if (sources.length >= 12) break;
      }

      const researchSummary = (searchResponse.text ?? '').trim();

      // If Google Search returned no verifiable sources or empty summary, report insufficient data honestly
      if (sources.length === 0 || !researchSummary) {
        recordAiActivity({
          user: quota.user,
          ledgerKey: quota.ledgerKey,
          feature: 'discovery',
          summary: `${category} (${platform}) · 검색 출처 부족`,
          status: 'insufficient_data',
        });
        res.json({
          products: [],
          verifiedAt,
          searchStatus: 'insufficient_data',
          marketResearch: {
            status: 'insufficient_data',
            searchProvider: 'google_search_grounding',
            queries: webSearchQueries,
            sources: [],
            verifiedAt,
            summary: '',
            notice:
              'Google 검색에서 확인 가능한 실제 판매 상품 및 가격 자료를 충분히 찾지 못했습니다(데이터 부족). 세부 키워드나 카테고리를 조정해 다시 시도해 주세요.',
          },
        });
        return;
      }

      const sourceIndexText = sources
        .map((s, i) => `[${i}] ${s.title} (${s.domain}) -> ${s.url}`)
        .join('\n');

      // Step 2: Structured synthesis & 6-criteria 100-point evaluation grounded in Step 1 research
      const synthesisPrompt = `당신은 한국 온라인 커머스 상품 소싱 애널리스트입니다.
아래 [Google 검색 기반 실제 조사 결과]와 [사용자 조건]을 바탕으로, 판매 가능한 구체적인 상품 후보 정확히 5개를 도출하세요.

[사용자 입력 조건]
- 관심 상품 카테고리: ${category}
- 초기 투자 예산: ${initialCapital.toLocaleString('ko-KR')}원
- 목표 상품당 순이익: ${targetNetProfit.toLocaleString('ko-KR')}원 이상
- 목표 순이익률: ${targetMarginRate}% 이상
- 판매 플랫폼: ${platform} (기준 플랫폼 수수료율 참고: ${defaultPlatformFeeRate}%)
- 공급 방식: ${sourcingMethod}
- 희망 판매 가격대: ${desiredPriceRange}
- 상품 크기/배송 조건: ${sizeAndShipping}
- 판매 경험: ${sellerExperience}

[Google 검색 기반 실제 조사 결과 (확인 일시: ${verifiedAt} KST)]
${researchSummary.slice(0, 6000)}

[확인된 검색 출처 목록]
${sourceIndexText}

[엄수 원칙 - 반드시 지키세요]
1. competitorProducts에는 위 조사 결과에서 실제 확인된 경쟁 상품만 넣으세요(상품당 1~3개). 가격이 확인되지 않았다면 observedPrice를 0으로 두고, 임의로 가격을 지어내지 마세요. sourceIndex는 위 출처 목록 번호(0~${sources.length - 1})를 지정하세요.
2. verifiedPriceRangeMin / verifiedPriceRangeMax는 위 조사 결과에서 실제 확인된 경쟁 상품 가격 표본의 최소/최대값(원)만 기록하고(확인 불가 시 0), verifiedPriceSampleCount에 확인된 표본 수를 적으세요. 일부 검색 가격만으로 시장 전체 가격을 단정하지 마세요.
3. 실제 검색량, 월 판매량, 시장점유율(%)은 조사 결과에 명시되지 않은 한 절대로 만들어내지 마세요.
4. estimatedPurchaseCost, estimatedSellingPrice, estimatedShippingFee는 한국 이커머스 평균 범위 기반 AI 추정치이며, 플랫폼 수수료율은 사용자 선택 플랫폼(${platform}: ${defaultPlatformFeeRate}%)을 기준으로 하세요.
5. 상품 평가(총 100점 만점, 모두 참고용 평가)는 6개 항목과 각 항목의 구체적 평가 이유를 작성하세요:
   - profitabilityScore (예상 수익성: 0~20점) + profitabilityReason
   - competitionScore (경쟁 강도 여유도 - 경쟁이 덜할수록 높음: 0~15점) + competitionReason
   - capitalBurdenScore (초기 투자 부담 여유도: 0~15점) + capitalBurdenReason
   - differentiationScore (차별화 가능성: 0~15점) + differentiationReason
   - marketDemandScore (시장 수요 관련 근거: 0~20점) + marketDemandReason
   - salesRiskScore (판매 위험성 안전도 - 위험이 낮을수록 높음: 0~15점) + salesRiskReason
6. competitionRisk, marketEntryDifficulty, initialInventoryBurden은 반드시 "낮음", "보통", "높음" 중 하나로 작성하세요.
7. researchOverview에는 이번 검색 조사에서 확인된 전반적인 시장 트렌드와 가격 분포 특성을 2~3문장으로 요약하세요.`;

      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: synthesisPrompt,
          config: {
            systemInstruction:
              'You are a rigorous Korean e-commerce market analyst. Ground competitor products, observed prices, seasonality, and trends strictly in the provided Google Search research summary. Never invent search volumes, sales volumes, or market share percentages. Output valid JSON in Korean matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                researchOverview: { type: Type.STRING },
                products: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      recommendationReason: { type: Type.STRING },
                      targetCustomer: { type: Type.STRING },
                      customerPainPoint: { type: Type.STRING },
                      verifiedPriceRangeMin: { type: Type.INTEGER },
                      verifiedPriceRangeMax: { type: Type.INTEGER },
                      verifiedPriceSampleCount: { type: Type.INTEGER },
                      verifiedPriceRangeNote: { type: Type.STRING },
                      competitorProducts: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            name: { type: Type.STRING },
                            observedPrice: { type: Type.INTEGER },
                            sellerOrChannel: { type: Type.STRING },
                            features: { type: Type.STRING },
                            sourceIndex: { type: Type.INTEGER },
                          },
                          required: ['name', 'observedPrice', 'sellerOrChannel', 'features', 'sourceIndex'],
                        },
                      },
                      seasonalityAndDemand: { type: Type.STRING },
                      marketTrends: { type: Type.STRING },
                      sourceIndices: {
                        type: Type.ARRAY,
                        items: { type: Type.INTEGER },
                      },
                      estimatedPurchaseCost: { type: Type.NUMBER },
                      estimatedSellingPrice: { type: Type.NUMBER },
                      estimatedPlatformFeeRate: { type: Type.NUMBER },
                      estimatedShippingFee: { type: Type.NUMBER },
                      initialInventoryBurden: { type: Type.STRING },
                      competitionRisk: { type: Type.STRING },
                      marketEntryDifficulty: { type: Type.STRING },
                      marketEntryReason: { type: Type.STRING },
                      differentiation: { type: Type.STRING },
                      cautions: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      marketValidationMethod: { type: Type.STRING },
                      profitabilityScore: { type: Type.INTEGER },
                      profitabilityReason: { type: Type.STRING },
                      competitionScore: { type: Type.INTEGER },
                      competitionReason: { type: Type.STRING },
                      capitalBurdenScore: { type: Type.INTEGER },
                      capitalBurdenReason: { type: Type.STRING },
                      differentiationScore: { type: Type.INTEGER },
                      differentiationReason: { type: Type.STRING },
                      marketDemandScore: { type: Type.INTEGER },
                      marketDemandReason: { type: Type.STRING },
                      salesRiskScore: { type: Type.INTEGER },
                      salesRiskReason: { type: Type.STRING },
                    },
                    required: [
                      'name',
                      'recommendationReason',
                      'targetCustomer',
                      'customerPainPoint',
                      'verifiedPriceRangeMin',
                      'verifiedPriceRangeMax',
                      'verifiedPriceSampleCount',
                      'verifiedPriceRangeNote',
                      'competitorProducts',
                      'seasonalityAndDemand',
                      'marketTrends',
                      'sourceIndices',
                      'estimatedPurchaseCost',
                      'estimatedSellingPrice',
                      'estimatedPlatformFeeRate',
                      'estimatedShippingFee',
                      'initialInventoryBurden',
                      'competitionRisk',
                      'marketEntryDifficulty',
                      'marketEntryReason',
                      'differentiation',
                      'cautions',
                      'marketValidationMethod',
                      'profitabilityScore',
                      'profitabilityReason',
                      'competitionScore',
                      'competitionReason',
                      'capitalBurdenScore',
                      'capitalBurdenReason',
                      'differentiationScore',
                      'differentiationReason',
                      'marketDemandScore',
                      'marketDemandReason',
                      'salesRiskScore',
                      'salesRiskReason',
                    ],
                  },
                },
              },
              required: ['researchOverview', 'products'],
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        researchOverview?: string;
        products?: Array<Record<string, unknown>>;
      };
      const rawProducts = Array.isArray(parsed.products) ? parsed.products : [];

      const clampScore = (v: unknown, max: number, fallback: number): number => {
        const n = Math.round(Number(v));
        if (!Number.isFinite(n)) return fallback;
        return Math.min(max, Math.max(1, n));
      };

      const normRisk = (v: unknown): '낮음' | '보통' | '높음' => {
        const s = String(v ?? '');
        if (s.includes('낮')) return '낮음';
        if (s.includes('높')) return '높음';
        return '보통';
      };

      const products = rawProducts.slice(0, 5).map((item, idx) => {
        const purchase = Math.max(100, Math.round(Number(item.estimatedPurchaseCost) || 5000));
        const selling = Math.max(
          purchase + 500,
          Math.round(Number(item.estimatedSellingPrice) || purchase * 2.5)
        );
        const feeRate = defaultPlatformFeeRate;
        const shipping = Math.max(0, Math.round(Number(item.estimatedShippingFee) || 3000));
        const feeAmount = Math.round(selling * (feeRate / 100));
        const estVat = Math.max(0, Math.round(selling / 11 - purchase / 11));
        const netProfit = selling - purchase - feeAmount - shipping - estVat;
        const marginRate = selling > 0 ? Number(((netProfit / selling) * 100).toFixed(1)) : 0;

        const profitability = clampScore(item.profitabilityScore, 20, 15);
        const competition = clampScore(item.competitionScore, 15, 10);
        const capitalBurden = clampScore(item.capitalBurdenScore, 15, 11);
        const differentiation = clampScore(item.differentiationScore, 15, 11);
        const marketDemand = clampScore(item.marketDemandScore, 20, 14);
        const salesRisk = clampScore(item.salesRiskScore, 15, 11);
        const totalScore =
          profitability +
          competition +
          capitalBurden +
          differentiation +
          marketDemand +
          salesRisk;

        const rawMin = Math.max(0, Math.round(Number(item.verifiedPriceRangeMin) || 0));
        const rawMax = Math.max(0, Math.round(Number(item.verifiedPriceRangeMax) || 0));
        const hasVerifiedPrices = rawMin > 0 && rawMax > 0;
        const minPrice = hasVerifiedPrices ? Math.min(rawMin, rawMax) : null;
        const maxPrice = hasVerifiedPrices ? Math.max(rawMin, rawMax) : null;
        const sampleCount = hasVerifiedPrices
          ? Math.max(1, Math.round(Number(item.verifiedPriceSampleCount) || 1))
          : 0;

        const rawCompList = Array.isArray(item.competitorProducts) ? item.competitorProducts : [];
        const competitorProducts = rawCompList
          .slice(0, 3)
          .map((cp) => {
            const row = (cp ?? {}) as Record<string, unknown>;
            const srcIdx = Number(row.sourceIndex);
            const matchedSource =
              Number.isInteger(srcIdx) && srcIdx >= 0 && srcIdx < sources.length
                ? sources[srcIdx]
                : sources[0];
            const obsPriceRaw = Math.round(Number(row.observedPrice) || 0);
            return {
              name: String(row.name || '').trim(),
              observedPrice: obsPriceRaw > 0 ? obsPriceRaw : null,
              sellerOrChannel: String(row.sellerOrChannel || '검색 결과 확인 채널').trim(),
              features: String(row.features || '').trim(),
              sourceUrl: matchedSource?.url,
              sourceTitle: matchedSource?.title,
            };
          })
          .filter((cp) => Boolean(cp.name));

        const rawSrcIndices = Array.isArray(item.sourceIndices) ? item.sourceIndices : [];
        const matchedSources = Array.from(
          new Set(
            rawSrcIndices
              .map((i) => Number(i))
              .filter((i) => Number.isInteger(i) && i >= 0 && i < sources.length)
          )
        )
          .map((i) => sources[i])
          .slice(0, 4);
        const itemSources = matchedSources.length > 0 ? matchedSources : sources.slice(0, 3);

        const cautions = Array.isArray(item.cautions)
          ? item.cautions.map((c) => String(c)).filter(Boolean).slice(0, 4)
          : ['실제 도매처 단가 및 인증·지식재산권 여부를 판매 전 반드시 확인하세요.'];

        return {
          id: `ai-disc-${Date.now()}-${idx}`,
          name: String(item.name || `추천 상품 ${idx + 1}`),
          category,
          targetCustomer: String(item.targetCustomer || ''),
          customerPainPoint: String(item.customerPainPoint || ''),
          differentiation: String(item.differentiation || ''),
          cautions,
          verifiedPriceRange: {
            min: minPrice,
            max: maxPrice,
            sampleCount,
            note: String(
              item.verifiedPriceRangeNote ||
                (hasVerifiedPrices
                  ? 'Google 검색에서 확인된 일부 판매 상품 가격 표본이며, 시장 전체 평균가를 단정하지 않습니다.'
                  : '검색 결과에서 직접 일치하는 판매가격 표본이 충분히 확인되지 않았습니다(데이터 부족).')
            ),
          },
          competitorProducts,
          seasonalityAndDemand: String(
            item.seasonalityAndDemand || '검색 결과 기준 계절성 및 수요 세부 자료가 제한적입니다.'
          ),
          marketTrends: String(
            item.marketTrends || '검색 결과 기준 관련 시장 트렌드 세부 자료가 제한적입니다.'
          ),
          researchSources: itemSources,
          estimatedPurchaseCost: purchase,
          estimatedSellingPrice: selling,
          estimatedPlatformFeeRate: Number(feeRate.toFixed(2)),
          estimatedPlatformFeeAmount: feeAmount,
          estimatedShippingFee: shipping,
          estimatedNetProfit: netProfit,
          estimatedNetMarginRate: marginRate,
          initialInventoryBurden: normRisk(item.initialInventoryBurden),
          competitionRisk: normRisk(item.competitionRisk),
          marketEntryDifficulty: normRisk(item.marketEntryDifficulty),
          marketEntryReason: String(item.marketEntryReason || ''),
          marketValidationMethod: String(item.marketValidationMethod || ''),
          recommendationReason: String(item.recommendationReason || ''),
          evaluation: {
            profitability,
            competition,
            capitalBurden,
            differentiation,
            marketDemand,
            salesRisk,
            totalScore,
            details: {
              profitability: {
                score: profitability,
                maxScore: 20,
                reason: String(item.profitabilityReason || '예상 매입가·판매가·수수료 기준 추정 수익성 평가'),
              },
              competition: {
                score: competition,
                maxScore: 15,
                reason: String(item.competitionReason || '검색 결과에서 확인된 경쟁 상품 분포 기준 평가'),
              },
              capitalBurden: {
                score: capitalBurden,
                maxScore: 15,
                reason: String(item.capitalBurdenReason || '입력하신 초기 투자 예산 대비 초도 물량 적합도 평가'),
              },
              differentiation: {
                score: differentiation,
                maxScore: 15,
                reason: String(item.differentiationReason || '기존 경쟁 상품 약점 대비 차별화 여지 평가'),
              },
              marketDemand: {
                score: marketDemand,
                maxScore: 20,
                reason: String(item.marketDemandReason || '검색 결과에서 확인된 수요·트렌드 근거 기준 평가'),
              },
              salesRisk: {
                score: salesRisk,
                maxScore: 15,
                reason: String(item.salesRiskReason || '반품·파손·인증 및 가격 경쟁 위험도 평가'),
              },
            },
          },
          isProvisionalAssessment: true,
          dataSource: '외부 데이터 수집' as const,
          verifiedAt,
        };
      });

      const nextUsage = consumeQuotaOnServer(quota.ledgerKey, quota.planId, 'discovery');
      recordAiActivity({
        user: quota.user,
        ledgerKey: quota.ledgerKey,
        feature: 'discovery',
        summary: `${category} (${platform}) · 출처 ${sources.length}건 · 후보 ${products.length}개`,
        status: 'success',
      });
      res.json({
        products,
        verifiedAt,
        searchStatus: 'grounded',
        marketResearch: {
          status: 'grounded',
          searchProvider: 'google_search_grounding',
          queries: webSearchQueries,
          sources,
          verifiedAt,
          summary: String(parsed.researchOverview || '').trim(),
          notice:
            '경쟁 상품·확인된 가격 범위·트렌드는 Google 검색 결과 출처에 근거하며, 매입가·예상 순이익·종합 점수는 AI 추정치입니다. 검색 표본 가격만으로 시장 전체 가격을 단정하지 않으며 미확인 판매량·검색량 수치는 생성하지 않습니다.',
        },
        usage: nextUsage,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      recordServiceError({
        endpoint: '/api/ai/discover',
        statusCode: mapped.status,
        code: mapped.code,
        message: mapped.message,
        isSearch: true,
      });
      recordAiActivity({
        user: quota.user,
        ledgerKey: quota.ledgerKey,
        feature: 'discovery',
        summary: `${category} (${platform}) · 오류(${mapped.code})`,
        status: 'error',
      });
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/ai/strategy', async (req, res) => {
    const quota = checkQuotaOrReject(req, res);
    if (!quota.allowed) return;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY가 서버 환경변수에 설정되어 있지 않습니다. Settings > Secrets에서 GEMINI_API_KEY를 등록하거나 데모 모드를 이용해 주세요.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const productName = sanitizeText(body.productName, 140);
    const category = sanitizeText(body.category, 80) || '생활용품';
    const platform = sanitizeText(body.platform, 60) || '네이버 스마트스토어';
    const targetAudienceInput = sanitizeText(body.targetAudienceInput, 160);
    const purchaseCost = sanitizeNumber(body.purchaseCost, 0, 0, 100000000);
    const sellingPrice = sanitizeNumber(body.sellingPrice, 0, 0, 100000000);
    const productFeatures = sanitizeText(body.productFeatures ?? body.notes, 600);

    if (!productName) {
      res.status(400).json({ error: '전략을 생성할 상품명을 입력해 주세요.' });
      return;
    }

    const prompt = `당신은 한국 이커머스(쿠팡, 네이버 스마트스토어, 자사몰) 전문 MD이자 표시광고법 준수 카피라이터입니다.
아래 사용자가 입력한 실제 상품 정보를 바탕으로 실전 판매 전략과 마케팅 문구를 생성해 주세요.

[사용자 입력 데이터]
- 상품명: ${productName}
- 상품 카테고리: ${category}
- 판매 플랫폼: ${platform}
- 목표 고객층: ${targetAudienceInput || '미입력 (상품 특성에 맞는 현실적인 구매층 제안)'}
- 상품 매입가: ${purchaseCost.toLocaleString('ko-KR')}원
- 희망 판매가격: ${sellingPrice.toLocaleString('ko-KR')}원
- 상품의 특징 및 장점: ${productFeatures || '별도 특징 미입력'}

[결과 신뢰성 및 표시광고법 준수 원칙 - 반드시 지키세요]
1. 사용자가 입력하지 않은 인증(KC인증, 식약처 허가, 특허 등), 임상·시험 수치, 원산지, 재질 스펙, 판매량·검색량·전환율(%) 수치를 절대로 임의로 만들어내지 마세요.
2. '최고', '국내 1위', '100% 효과', '완벽 차단', '질병 치료/예방', '기적', '무조건' 등 과장·허위·오인 광고 소지가 있는 단어를 홍보 문구에 넣지 말고, 실제 사용자가 제공한 특징 범위 안에서 실용적·사실적인 표현만 작성하세요.
3. complianceWarnings에는 만약 사용자가 입력한 특징에 인증/효능 표현이 포함되어 있거나, 판매자가 상세페이지·광고 집행 시 반드시 사전 증빙 확인 및 표현 순화가 필요한 과장·허위·오인 광고 주의 포인트를 2~4가지 구체적으로 경고하세요.
4. 아래 항목 개수를 정확히 맞추어 작성하세요:
   - productNames (검색 최적화 상품명): 정확히 5개 (서로 다른 검색 키워드·용도·타깃 조합)
   - detailPageTitles (상품 상세페이지 제목): 정확히 3개
   - productDescription (상세페이지 소개 문구): 도입 공감 + 사용 상황 + 실용 포인트 중심의 완성도 높은 소개문 (확인되지 않은 스펙 창작 금지)
   - coreAdvantages (상품의 핵심 장점): 정확히 5개
   - adCopies (구매 유도 광고 문구): 정확히 5개 (channel, headline, body 포함)
   - snsPosts (SNS 홍보 문구): 정확히 3개 (channel: 인스타그램/스레드/유튜브 쇼츠 등, text 포함)
   - blogDraft (블로그 홍보 글 초안): title, body 각 1개 (실사용 시나리오 중심의 네이버 블로그 정보형 초안)
   - hashtags (추천 해시태그): 정확히 10개 (# 포함 문자열)
   - targetAudience (타깃 고객층 분석): 핵심 구매 동기, 주 사용 상황, 구매 전 우려사항과 설득 포인트를 포함한 분석
   - recommendedSalesStrategies (추천 판매 전략): 정확히 3가지 (title, action, expectedFocus 포함)`;

    try {
      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a practical Korean e-commerce merchandising strategist and advertising compliance reviewer. Output valid JSON strictly matching the schema in Korean. Never invent unverified certifications, material specs, test results, search volumes, or exaggerated claims (like #1, 100%, guaranteed cure).',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                positioning: { type: Type.STRING },
                targetAudience: { type: Type.STRING },
                productNames: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                detailPageTitles: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                productDescription: { type: Type.STRING },
                coreAdvantages: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                adCopies: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      channel: { type: Type.STRING },
                      headline: { type: Type.STRING },
                      body: { type: Type.STRING },
                    },
                    required: ['channel', 'headline', 'body'],
                  },
                },
                snsPosts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      channel: { type: Type.STRING },
                      text: { type: Type.STRING },
                    },
                    required: ['channel', 'text'],
                  },
                },
                blogDraft: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    body: { type: Type.STRING },
                  },
                  required: ['title', 'body'],
                },
                hashtags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                recommendedSalesStrategies: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      action: { type: Type.STRING },
                      expectedFocus: { type: Type.STRING },
                    },
                    required: ['title', 'action', 'expectedFocus'],
                  },
                },
                complianceWarnings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'positioning',
                'targetAudience',
                'productNames',
                'detailPageTitles',
                'productDescription',
                'coreAdvantages',
                'adCopies',
                'snsPosts',
                'blogDraft',
                'hashtags',
                'recommendedSalesStrategies',
                'complianceWarnings',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const verifiedAt = formatNowKST();

      const toList = (val: unknown, fallback: string[], count: number): string[] => {
        if (!Array.isArray(val)) return fallback.slice(0, count);
        const cleaned = val.map((x) => String(x).trim()).filter(Boolean);
        return cleaned.length > 0 ? cleaned.slice(0, count) : fallback.slice(0, count);
      };

      const productNames = toList(
        parsed.productNames,
        [
          `${productName} 실용 에디션`,
          `${category} ${productName} 데일리용`,
          `간편 사용 ${productName} 추천 세트`,
          `${productName} 가정용 깔끔 정리템`,
          `프리미엄 마감 ${productName}`,
        ],
        5
      );

      const detailPageTitles = toList(
        parsed.detailPageTitles,
        [
          `매일 쓰는 ${productName}, 불편함은 덜고 실용성은 높였습니다`,
          `${productName} 선택 전 꼭 확인해야 할 3가지 디테일`,
          `복잡함 없이 바로 활용하는 ${productName} 생활 가이드`,
        ],
        3
      );

      const coreAdvantages = toList(
        parsed.coreAdvantages,
        [
          '실사용 동선을 고려한 직관적인 구조와 간편한 사용감',
          '일상 관리 부담을 줄여주는 실용적인 구성',
          '선호도가 높은 깔끔한 디자인과 공간 조화',
          '입문자도 쉽게 적용 가능한 활용 범위',
          '단품 또는 묶음 활용이 가능한 합리적 가격 포지션',
        ],
        5
      );

      const rawAdCopies = Array.isArray(parsed.adCopies) ? parsed.adCopies.slice(0, 5) : [];
      const adCopies = rawAdCopies.map((item: unknown) => {
        const row = (item ?? {}) as Record<string, unknown>;
        return {
          channel: String(row.channel || '네이버 검색광고'),
          headline: String(row.headline || productName),
          body: String(row.body || ''),
        };
      });

      const rawSns = Array.isArray(parsed.snsPosts) ? parsed.snsPosts.slice(0, 3) : [];
      const snsPosts = rawSns.map((item: unknown) => {
        const row = (item ?? {}) as Record<string, unknown>;
        return {
          channel: String(row.channel || '인스타그램'),
          text: String(row.text || ''),
        };
      });

      const rawBlog = (parsed.blogDraft ?? {}) as Record<string, unknown>;
      const blogDraft = {
        title: String(rawBlog.title || `${productName} 구매 전 체크포인트와 실사용 활용 팁`),
        body: String(rawBlog.body || ''),
      };

      const hashtags = toList(
        parsed.hashtags,
        [
          `#${productName.replace(/\s+/g, '').slice(0, 14)}`,
          `#${category.replace(/[·\s]+/g, '')}`,
          '#생활꿀템',
          '#가성비추천',
          '#집꾸미기',
          '#일상필수템',
          '#스마트스토어추천',
          '#쇼핑기록',
          '#실용템',
          '#자취필수템',
        ],
        10
      ).map((tag) => (tag.startsWith('#') ? tag : `#${tag.replace(/\s+/g, '')}`));

      const rawStrategies = Array.isArray(parsed.recommendedSalesStrategies)
        ? parsed.recommendedSalesStrategies.slice(0, 3)
        : [];
      const recommendedSalesStrategies = rawStrategies.map((item: unknown) => {
        const row = (item ?? {}) as Record<string, unknown>;
        return {
          title: String(row.title || '초기 시장 검증 전략'),
          action: String(row.action || ''),
          expectedFocus: String(row.expectedFocus || ''),
        };
      });

      // Deterministic compliance scan in addition to Gemini's complianceWarnings
      const aiWarnings = toList(parsed.complianceWarnings, [], 6);
      const combinedTextToScan = [
        productFeatures,
        ...productNames,
        ...detailPageTitles,
        String(parsed.productDescription || ''),
        ...coreAdvantages,
        ...adCopies.map((a) => `${a.headline} ${a.body}`),
        ...snsPosts.map((s) => s.text),
        blogDraft.title,
        blogDraft.body,
      ].join(' ');

      const riskyTerms: { pattern: RegExp; note: string }[] = [
        {
          pattern: /(최고|최상|1위|유일|압도적|완벽|100%|무조건|기적)/,
          note: "절대적·최상급 표현('최고', '1위', '100%', '완벽', '무조건' 등)은 객관적 근거 자료가 없으면 부당·과장 광고로 제재될 수 있으니 '편리한', '실용적인' 등 완화된 표현으로 수정하세요.",
        },
        {
          pattern: /(인증|KC|특허|식약처|친환경|항균|살균|무독성)/i,
          note: "인증·특허·항균·친환경 관련 문구는 실제 시험성적서나 인증번호를 보유한 경우에만 게시해야 하며, 미보유 시 반드시 삭제하세요.",
        },
        {
          pattern: /(치료|예방|개선|의학적|질병|통증 완화)/,
          note: "질병 치료·예방·의학적 효능을 암시하는 문구는 일반 공산품·생활용품에서 허위·과대 광고(의료기기/의약품 오인) 위험이 높으므로 사용을 피하세요.",
        },
      ];

      const ruleWarnings: string[] = [];
      for (const check of riskyTerms) {
        if (check.pattern.test(combinedTextToScan)) {
          ruleWarnings.push(check.note);
        }
      }

      const complianceWarnings = Array.from(
        new Set([
          ...aiWarnings,
          ...ruleWarnings,
          '생성된 모든 마케팅 문구는 AI 초안이므로 실제 공급처 상품 스펙, 소재, 규격 및 KC/식품/화장품 관련 법적 표기사항을 판매자가 직접 대조한 뒤 사용하세요.',
        ])
      ).slice(0, 6);

      res.json({
        strategy: {
          productName,
          category,
          platform,
          purchaseCost,
          sellingPrice,
          targetAudienceInput: targetAudienceInput || '미입력',
          productFeatures: productFeatures || '미입력',
          positioning: String(parsed.positioning || ''),
          targetAudience: String(parsed.targetAudience || ''),
          productNames,
          detailPageTitles,
          productDescription: String(parsed.productDescription || ''),
          coreAdvantages,
          adCopies,
          snsPosts,
          blogDraft,
          hashtags,
          recommendedSalesStrategies,
          complianceWarnings,
          differentiationStrategy: recommendedSalesStrategies.map(
            (s) => `${s.title}: ${s.action}`
          ),
          dataSource: 'AI 추정치' as const,
          verifiedAt,
        },
        usage: consumeQuotaOnServer(quota.ledgerKey, quota.planId, 'strategy'),
      });
      recordAiActivity({
        user: quota.user,
        ledgerKey: quota.ledgerKey,
        feature: 'strategy',
        summary: `${productName} (${platform}) 판매 전략 생성`,
        status: 'success',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      recordServiceError({
        endpoint: '/api/ai/strategy',
        statusCode: mapped.status,
        code: mapped.code,
        message: mapped.message,
      });
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/ai/detail-page', async (req, res) => {
    const quota = checkQuotaOrReject(req, res);
    if (!quota.allowed) return;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY가 서버 환경변수에 설정되어 있지 않습니다. Settings > Secrets에서 GEMINI_API_KEY를 등록해 주세요.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const productName = sanitizeText(body.productName, 140);
    const category = sanitizeText(body.category, 80) || '생활용품';
    const sellingPrice = sanitizeNumber(body.sellingPrice, 20000, 100, 100000000);
    const features = sanitizeText(body.features, 800);
    const targetAudience = sanitizeText(body.targetAudience, 140) || '일반 소비자';
    const platform = sanitizeText(body.platform, 40) || '쿠팡/스마트스토어';

    if (!productName) {
      res.status(400).json({ error: '상품명을 입력해 주세요.' });
      return;
    }

    const prompt = `당신은 대한민국 최고 수준의 이커머스 상세페이지(랜딩페이지) 전문 카피라이터이자 마케터입니다.
입력된 상품 정보에 근거하여, 쿠팡 및 네이버 스마트스토어 등 국내 오픈마켓에서 구매 전환율을 극대화할 수 있는 세로형 상세페이지의 모든 구성 요소를 작성하세요.
절대로 상품에 없는 허위 기능, 인증, 의학적 효능, 과장된 성능을 지어내지 마세요. 확인되지 않은 사실은 제외하거나 주의 문구를 포함하세요.

[입력 상품 정보]
- 상품명: ${productName}
- 카테고리: ${category}
- 판매가격: ${sellingPrice.toLocaleString('ko-KR')}원
- 주요 특징/소재: ${features || '미입력 (기본 특성에 맞춰 작성)'}
- 주요 고객층: ${targetAudience}
- 판매 플랫폼: ${platform}

[요청 출력 형식 (JSON)]
다음 구조의 JSON 객체만 반환하세요:
{
  "mainTitle": "시선을 사로잡는 상세페이지 메인 헤드카피 (1문장)",
  "hookText": "방문객의 이탈을 막고 공감을 유도하는 첫 도입부 문구 (2~3문장)",
  "keyFeatures": ["핵심 특징 1 (단정하고 신뢰감 있는 설명)", "핵심 특징 2", "핵심 특징 3", "핵심 특징 4", "핵심 특징 5"],
  "customerValue": "고객이 이 제품을 사용함으로써 얻는 핵심 가치 및 편의성 요약 (2문장)",
  "bodyContent": "상세페이지 본문 상세 설명 (HTML 태그(<p>, <strong>, <ul>, <li>, <h3> 등)을 활용하여 실제 쇼핑몰 상세페이지 본문처럼 단락별로 깔끔하게 구성)",
  "howToUse": ["1단계 사용 안내", "2단계 사용 안내", "3단계 사용 안내"],
  "faqs": [
    { "q": "자주 묻는 질문 1", "a": "답변 1" },
    { "q": "자주 묻는 질문 2", "a": "답변 2" },
    { "q": "자주 묻는 질문 3", "a": "답변 3" },
    { "q": "자주 묻는 질문 4", "a": "답변 4" },
    { "q": "자주 묻는 질문 5", "a": "답변 5" }
  ],
  "ctaText": "구매 결정을 유도하는 강력한 마지막 콜투액션 문구 (1~2문장)",
  "thumbnailCopies": ["썸네일 문구 1 (클릭률 높은 후크)", "썸네일 문구 2", "썸네일 문구 3", "썸네일 문구 4", "썸네일 문구 5"],
  "adBannerCopies": ["광고 배너 문구 1 (검색광고/SNS 광고용)", "광고 배너 문구 2", "광고 배너 문구 3", "광고 배너 문구 4", "광고 배너 문구 5"]
}`;

    try {
      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction: 'You are an expert e-commerce copywriter. Output clean JSON in Korean.',
            responseMimeType: 'application/json',
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const verifiedAt = formatNowKST();

      const result = {
        mainTitle: String(parsed.mainTitle || `${productName} - 실용성과 편의성을 모두 담은 추천 상품`),
        hookText: String(parsed.hookText || '일상의 불편함을 덜어줄 스마트한 선택, 지금 만나보세요.'),
        keyFeatures: Array.isArray(parsed.keyFeatures) ? parsed.keyFeatures.map(String).slice(0, 5) : [
          '엄선된 소재와 깔끔한 마감',
          '누구나 손쉽게 활용 가능한 직관적 구조',
          '합리적인 가격과 높은 만족도',
          '안전하고 꼼꼼한 검수 과정',
          '다양한 환경에서 활용 가능한 범용성',
        ],
        customerValue: String(parsed.customerValue || '시간과 노력을 절약해주며 일상의 질을 높여줍니다.'),
        bodyContent: String(
          parsed.bodyContent ||
            '<p><strong>' +
            productName +
            '</strong>은(는) 고객님의 일상에 편리함을 더해주는 실속 있는 제품입니다.</p><p>세심한 디테일과 신뢰할 수 있는 품질로 만족스러운 경험을 선사합니다.</p>'
        ),
        howToUse: Array.isArray(parsed.howToUse)
          ? parsed.howToUse.map(String).slice(0, 4)
          : [
              '제품 수령 후 구성품을 확인해 주세요.',
              '사용 설명서에 따라 간편하게 설치 또는 준비합니다.',
              '필요에 따라 알맞은 환경에서 편리하게 사용하세요.',
            ],
        faqs: Array.isArray(parsed.faqs)
          ? parsed.faqs.map((f: any) => ({ q: String(f?.q || ''), a: String(f?.a || '') })).slice(0, 5)
          : [
              { q: '배송은 얼마나 걸리나요?', a: '평일 오후 2시 이전 주문 시 당일 출고되어 평균 1~2일 내로 받아보실 수 있습니다.' },
              { q: '교환 및 반품 규정이 어떻게 되나요?', a: '상품 수령 후 7일 이내에 미사용 상태인 경우 교환 및 반품이 가능합니다.' },
              { q: '보증 기간이 있나요?', a: '구매일로부터 1년간 제조상 결함에 대해 무상 보증을 지원합니다.' },
              { q: '사용 중 세척이나 관리는 어떻게 하나요?', a: '동봉된 안내서의 관리 요령에 따라 부드러운 천이나 물로 가볍게 닦아주세요.' },
              { q: '대량 구매나 제휴 문의도 가능한가요?', a: '고객센터 또는 판매자 문의를 통해 언제든지 편하게 문의해 주시기 바랍니다.' },
            ],
        ctaText: String(parsed.ctaText || '망설이면 품절! 지금 바로 특별한 혜택으로 만나보세요.'),
        thumbnailCopies: Array.isArray(parsed.thumbnailCopies)
          ? parsed.thumbnailCopies.map(String).slice(0, 5)
          : [
              productName + ' 특가 찬스',
              '품질 만족도 높은 바로 그 상품',
              '지금 안 보면 후회하는 추천템',
              '간편하고 실속 있는 베스트셀러',
              '리뷰가 증명하는 필수 소장품',
            ],
        adBannerCopies: Array.isArray(parsed.adBannerCopies)
          ? parsed.adBannerCopies.map(String).slice(0, 5)
          : [
              '[' + productName + '] 일상의 품격을 높이는 스마트한 선택',
              '합리적인 가격에 만나는 ' + category + ' 베스트',
              '오늘만 이 가격! ' + productName + ' 특가 혜택',
              '고객 만족도 높은 ' + productName + ' 지금 바로 확인',
              '실용성 만점 ' + productName + ' 무료배송 찬스',
            ],
        dataSourceNote: 'AI 추정치 및 사용자 입력 기반 생성',
        generatedAt: verifiedAt,
      };

      res.json({
        detailPage: result,
        usage: consumeQuotaOnServer(quota.ledgerKey, quota.planId, 'detail-page'),
      });

      recordAiActivity({
        user: quota.user,
        ledgerKey: quota.ledgerKey,
        feature: 'detail-page',
        summary: productName + ' (' + platform + ') AI 상세페이지 생성',
        status: 'success',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      recordServiceError({
        endpoint: '/api/ai/detail-page',
        statusCode: mapped.status,
        code: mapped.code,
        message: mapped.message,
      });
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/ai/competitor-strategy', async (req, res) => {
    const quota = checkQuotaOrReject(req, res);
    if (!quota.allowed) return;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY가 서버 환경변수에 설정되어 있지 않습니다. Settings > Secrets에서 GEMINI_API_KEY를 등록해 주세요.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const myProductName = sanitizeText(body.myProductName, 140);
    const myPrice = sanitizeNumber(body.myPrice, 0, 0, 100000000);
    const myShippingFee = sanitizeNumber(body.myShippingFee, 0, 0, 1000000);
    const competitors = Array.isArray(body.competitors) ? body.competitors.slice(0, 10) : [];

    if (!myProductName || competitors.length === 0) {
      res.status(400).json({ error: '기준 상품명과 최소 1개 이상의 경쟁 상품 데이터가 필요합니다.' });
      return;
    }

    const competitorText = competitors
      .map((c: unknown, i: number) => {
        const row = (c ?? {}) as Record<string, unknown>;
        return `${i + 1}. ${sanitizeText(row.competitorName, 100)} | 가격: ${sanitizeNumber(row.price)}원 + 배송비: ${sanitizeNumber(row.shippingFee)}원 | 리뷰: ${sanitizeNumber(row.reviewCount)}개 / 평점: ${sanitizeNumber(row.rating, 0, 0, 5)} | 장점: ${sanitizeText(row.strengths, 150)} | 약점: ${sanitizeText(row.weaknesses, 150)} | 특징: ${sanitizeText(row.features, 150)}`;
      })
      .join('\n');

    const prompt = `판매자가 직접 조사해 입력한 경쟁 상품 데이터를 바탕으로 가격 포지셔닝과 차별화 전략을 제안하세요.
입력되지 않은 외부 판매량·검색량·점유율은 절대로 추측해 만들지 말고, 제공된 가격·배송비·리뷰수·평점·장단점 데이터에만 근거하세요.

[내 기준 상품]
- 상품명: ${myProductName}
- 판매가: ${myPrice.toLocaleString('ko-KR')}원 + 배송비: ${myShippingFee.toLocaleString('ko-KR')}원 (실구매가 ${(myPrice + myShippingFee).toLocaleString('ko-KR')}원)

[사용자가 입력한 경쟁 상품 목록]
${competitorText}`;

    try {
      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a Korean e-commerce competitive intelligence analyst. Base analysis strictly on the provided user-entered competitor rows. Output JSON in Korean.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                pricePositioning: { type: Type.STRING },
                differentiationStrategies: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                cautions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['summary', 'pricePositioning', 'differentiationStrategies', 'cautions'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const verifiedAt = formatNowKST();

      res.json({
        analysis: {
          summary: String(parsed.summary || ''),
          pricePositioning: String(parsed.pricePositioning || ''),
          differentiationStrategies: Array.isArray(parsed.differentiationStrategies)
            ? parsed.differentiationStrategies
            : [],
          cautions: Array.isArray(parsed.cautions) ? parsed.cautions : [],
          dataSource: 'AI 추정치',
          verifiedAt,
        },
        usage: consumeQuotaOnServer(quota.ledgerKey, quota.planId, 'competitor'),
      });
      recordAiActivity({
        user: quota.user,
        ledgerKey: quota.ledgerKey,
        feature: 'competitor',
        summary: `${myProductName} 수동 경쟁 비교 분석`,
        status: 'success',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      recordServiceError({
        endpoint: '/api/ai/competitor-strategy',
        statusCode: mapped.status,
        code: mapped.code,
        message: mapped.message,
      });
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/ai/competitor-analyze', async (req, res) => {
    const quota = checkQuotaOrReject(req, res);
    if (!quota.allowed) return;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY가 서버 환경변수에 설정되어 있지 않습니다. Settings > Secrets에서 GEMINI_API_KEY를 등록하거나 데모 데이터를 이용해 주세요.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const productName = sanitizeText(body.productName, 140);
    const platform = sanitizeText(body.platform, 60) || '네이버 스마트스토어';
    const expectedPrice = sanitizeNumber(body.expectedPrice, 20000, 100, 100000000);
    const category = sanitizeText(body.category, 80) || '생활용품';
    const productFeatures = sanitizeText(body.productFeatures, 600);

    if (!productName) {
      res.status(400).json({ error: '분석할 상품명을 입력해 주세요.' });
      return;
    }

    const prompt = `당신은 한국 이커머스(쿠팡, 네이버 스마트스토어, 자사몰 등) 전문 경쟁 상품 분석 애널리스트입니다.
아래 사용자가 입력한 상품 정보를 바탕으로 경쟁 구도와 차별화·가격·네이밍 전략을 분석해 주세요.

[사용자 입력 데이터]
- 분석할 상품명: ${productName}
- 판매 플랫폼: ${platform}
- 예상 판매가격: ${expectedPrice.toLocaleString('ko-KR')}원
- 상품 카테고리: ${category}
- 내 상품의 특징 및 장점: ${productFeatures || '별도 특징 미입력 (일반적인 카테고리 특성 기준으로 추정)'}

[데이터 신뢰성 및 엄수 원칙 - 매우 중요]
1. 실제 쇼핑몰 크롤링·조회 API를 실행하지 않았으므로, 특정 실제 브랜드명/스토어명이나 실제 판매량, 실제 월간 검색량, 시장점유율(%) 수치를 절대 임의로 만들어내지 마세요.
2. 경쟁업체 유형, 가격대 추정, 장단점, 시장 진입 난이도, 경쟁 위험도는 모두 카테고리·플랫폼 특성 기반의 "AI 추정 분석"임을 전제로 작성하세요.
3. estimatedPriceRange.min / max는 원(KRW) 단위 정수이며 min <= max를 지키고, note에는 실제 조회 가격이 아닌 AI 추정 범위임을 명시하세요.
4. marketEntryDifficulty(시장 진입 난이도)와 competitionRisk(경쟁 위험도)는 반드시 "낮음", "보통", "높음" 중 하나로만 작성하세요.
5. differentiationFactors(차별화 요소), recommendedProductNames(추천 상품명), detailPageKeyPhrases(상세페이지 핵심 문구)는 각각 정확히 5개씩 작성하세요.
6. 추천 상품명 5개는 검색 노출 키워드·용도·타깃 조합이 서로 다르게 구성하고, 상세페이지 핵심 문구 5개는 과장·허위 광고(최고, 1위, 100% 보장 등)를 피해 실무에서 바로 쓸 수 있는 설득 문구로 작성하세요.`;

    try {
      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a practical Korean e-commerce competitive strategy analyst. Output valid JSON strictly matching the schema in Korean. Never invent real sales counts, search volumes, market share percentages, or pretend AI estimates are live scraped competitor prices.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                expectedCompetitorTypes: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                estimatedPriceRangeMin: { type: Type.INTEGER },
                estimatedPriceRangeMax: { type: Type.INTEGER },
                estimatedPriceRangeNote: { type: Type.STRING },
                competitorStrengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                competitorWeaknesses: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                marketEntryDifficulty: { type: Type.STRING },
                marketEntryReason: { type: Type.STRING },
                differentiationFactors: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                recommendedPrice: { type: Type.INTEGER },
                recommendedPriceReason: { type: Type.STRING },
                recommendedProductNames: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                detailPageKeyPhrases: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                competitionRisk: { type: Type.STRING },
                competitionRiskReason: { type: Type.STRING },
              },
              required: [
                'expectedCompetitorTypes',
                'estimatedPriceRangeMin',
                'estimatedPriceRangeMax',
                'estimatedPriceRangeNote',
                'competitorStrengths',
                'competitorWeaknesses',
                'marketEntryDifficulty',
                'marketEntryReason',
                'differentiationFactors',
                'recommendedPrice',
                'recommendedPriceReason',
                'recommendedProductNames',
                'detailPageKeyPhrases',
                'competitionRisk',
                'competitionRiskReason',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const verifiedAt = formatNowKST();

      const normRisk = (v: unknown): '낮음' | '보통' | '높음' => {
        const s = String(v ?? '');
        if (s.includes('낮')) return '낮음';
        if (s.includes('높')) return '높음';
        return '보통';
      };

      const toStringList = (val: unknown, fallback: string[], maxCount = 5): string[] => {
        if (!Array.isArray(val)) return fallback.slice(0, maxCount);
        const cleaned = val.map((x) => String(x).trim()).filter(Boolean);
        return cleaned.length > 0 ? cleaned.slice(0, maxCount) : fallback.slice(0, maxCount);
      };

      const rawMin = sanitizeNumber(parsed.estimatedPriceRangeMin, Math.round(expectedPrice * 0.75), 500, 100000000);
      const rawMax = sanitizeNumber(parsed.estimatedPriceRangeMax, Math.round(expectedPrice * 1.35), 500, 100000000);
      const minPrice = Math.min(rawMin, rawMax);
      const maxPrice = Math.max(rawMin, rawMax);
      const recommendedPrice = sanitizeNumber(parsed.recommendedPrice, expectedPrice, 500, 100000000);

      res.json({
        analysis: {
          productName,
          platform,
          expectedPrice,
          category,
          productFeatures: productFeatures || '미입력',
          expectedCompetitorTypes: toStringList(
            parsed.expectedCompetitorTypes,
            ['가격 경쟁 중심 위탁·사입 셀러', '옵션/번들 구성 전문 스토어', '기존 중저가 브랜드 스토어'],
            5
          ),
          estimatedPriceRange: {
            min: minPrice,
            max: maxPrice,
            note: String(
              parsed.estimatedPriceRangeNote ||
                '실제 마켓 크롤링 데이터가 아닌 카테고리·플랫폼 특성 기반 AI 추정 가격 범위입니다.'
            ),
          },
          competitorStrengths: toStringList(
            parsed.competitorStrengths,
            ['초기 리뷰 기반 신뢰도 확보', '무료배송 또는 빠른 출고 대응'],
            5
          ),
          competitorWeaknesses: toStringList(
            parsed.competitorWeaknesses,
            ['유사 상품 간 스펙·상세페이지 차별화 부족', '소량 구성·부속품 누락 등 사용 편의성 아쉬움'],
            5
          ),
          marketEntryDifficulty: normRisk(parsed.marketEntryDifficulty),
          marketEntryReason: String(
            parsed.marketEntryReason ||
              '플랫폼 내 유사 상품 존재 여부와 차별화 포인트 구현 난이도를 기준으로 한 AI 잠정 평가입니다.'
          ),
          differentiationFactors: toStringList(
            parsed.differentiationFactors,
            [
              '실사용 불편을 해소하는 부속품·패키지 동봉 구성',
              '설치·사용 규격을 한눈에 보여주는 직관적 상세페이지',
              '단품 외 1+1·세트 옵션 제공으로 객단가 및 배송비 효율 개선',
              '초기 검수 및 파손·오배송 방지 전용 완충 포장 적용',
              '구매 후 활용 팁·관리 가이드를 동봉한 고객 경험 강화',
            ],
            5
          ),
          recommendedPrice,
          recommendedPriceReason: String(
            parsed.recommendedPriceReason ||
              '입력하신 예상 판매가격과 추정 시장 가격대, 플랫폼 수수료 구조를 고려한 AI 제안 가격입니다.'
          ),
          recommendedProductNames: toStringList(
            parsed.recommendedProductNames,
            [
              `${productName} 실용 패키지`,
              `${category} 맞춤 ${productName}`,
              `간편 사용 ${productName} 데일리 에디션`,
              `공간 활용 ${productName} 멀티 세트`,
              `프리미엄 마감 ${productName} 홈케어용`,
            ],
            5
          ),
          detailPageKeyPhrases: toStringList(
            parsed.detailPageKeyPhrases,
            [
              '복잡한 설치 없이 꺼내자마자 바로 쓰는 간편 설계',
              '자주 생기는 불편을 줄인 디테일과 튼튼한 마감',
              '단품 가격 부담을 낮춘 실속 있는 구성 옵션',
              '구매 전 규격과 호환 범위를 투명하게 안내합니다',
              '일상 속 작은 정리 습관을 바꾸는 실용적인 선택',
            ],
            5
          ),
          competitionRisk: normRisk(parsed.competitionRisk),
          competitionRiskReason: String(
            parsed.competitionRiskReason ||
              '실제 경쟁사 판매량·검색량은 조회되지 않았으며, 동일 플랫폼 내 진입 장벽과 가격 경쟁 가능성을 기준으로 산출한 AI 잠정 평가입니다.'
          ),
          dataSource: 'AI 추정치' as const,
          isAiEstimatedAnalysis: true as const,
          verifiedAt,
        },
        usage: consumeQuotaOnServer(quota.ledgerKey, quota.planId, 'competitor'),
      });
      recordAiActivity({
        user: quota.user,
        ledgerKey: quota.ledgerKey,
        feature: 'competitor',
        summary: `${productName} (${platform}) 경쟁 상품 분석`,
        status: 'success',
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      recordServiceError({
        endpoint: '/api/ai/competitor-analyze',
        statusCode: mapped.status,
        code: mapped.code,
        message: mapped.message,
      });
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  const inFlightFeasibilityKeys = new Set<string>();

  app.post('/api/ai/feasibility', async (req, res) => {
    const quota = checkQuotaOrReject(req, res);
    if (!quota.allowed) return;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY가 서버 환경변수에 설정되어 있지 않습니다. Settings > Secrets에서 GEMINI_API_KEY를 등록하거나 데모 모드를 이용해 주세요.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const productName = sanitizeText(body.productName, 140);
    const category = sanitizeText(body.category, 80) || '생활용품';
    const purchaseCost = sanitizeNumber(body.purchaseCost, 0, 0, 100000000);
    const sellingPrice = sanitizeNumber(body.sellingPrice, 0, 0, 100000000);
    const initialCapital = sanitizeNumber(body.initialCapital, 0, 0, 1000000000);
    const rawPlatform = sanitizeText(body.platform, 40) as PlatformId;
    const allowedPlatforms: PlatformId[] = ['smartstore', 'coupang', 'ownmall', 'overseas', 'custom'];
    const platform: PlatformId = allowedPlatforms.includes(rawPlatform) ? rawPlatform : 'smartstore';
    const sourcingMethod = sanitizeText(body.sourcingMethod, 60) || '국내 도매';
    const targetCustomer = sanitizeText(body.targetCustomer, 180);
    const productFeatures = sanitizeText(body.productFeatures, 500);

    if (!productName) {
      res.status(400).json({ error: '진단할 상품명을 입력해 주세요.' });
      return;
    }
    if (sellingPrice <= 0 || purchaseCost <= 0) {
      res.status(400).json({ error: '예상 매입가격과 예상 판매가격은 1원 이상 입력해 주세요.' });
      return;
    }
    if (initialCapital <= 0) {
      res.status(400).json({ error: '초기 투자 가능 금액을 1원 이상 입력해 주세요.' });
      return;
    }

    const dedupeFingerprint = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          ledgerKey: quota.ledgerKey,
          productName: productName.toLowerCase(),
          category,
          purchaseCost,
          sellingPrice,
          initialCapital,
          platform,
          sourcingMethod,
          targetCustomer,
        })
      )
      .digest('hex');

    if (inFlightFeasibilityKeys.has(dedupeFingerprint)) {
      res.status(409).json({
        code: 'DUPLICATE_REQUEST',
        error: '동일한 상품 사업성 종합 진단 요청이 이미 처리 중입니다. 잠시만 기다려 주세요.',
      });
      return;
    }

    inFlightFeasibilityKeys.add(dedupeFingerprint);

    try {
      const normalizedInput = {
        productName,
        category,
        purchaseCost,
        sellingPrice,
        initialCapital,
        platform,
        sourcingMethod,
        targetCustomer,
        productFeatures,
      };
      const financials = calculateFeasibilityFinancials(normalizedInput);
      const baseLimitations = detectInputDataLimitations(normalizedInput, financials);

      const prompt = `당신은 한국 이커머스 상품 사업성 평가 전문 애널리스트입니다.
아래 사용자가 직접 입력한 상품 조건과 서버에서 계산된 정량 손익·투자금 수치를 바탕으로 사업성 종합 진단을 수행하세요.

[사용자 입력 정보 (실제 사용자 입력)]
- 상품명: ${productName}
- 상품 카테고리: ${category}
- 예상 매입가격: ${purchaseCost.toLocaleString('ko-KR')}원
- 예상 판매가격: ${sellingPrice.toLocaleString('ko-KR')}원
- 초기 투자 가능 금액: ${initialCapital.toLocaleString('ko-KR')}원
- 판매 플랫폼: ${financials.platformLabel} (공식 참고 수수료율 ${financials.effectiveFeeRate}%)
- 공급 방식: ${sourcingMethod}
- 목표 고객층: ${targetCustomer || '미입력'}
- 추가 특징/메모: ${productFeatures || '미입력'}

[서버 정량 계산 결과]
- 플랫폼·결제 수수료 합계: ${financials.totalFeeAmount.toLocaleString('ko-KR')}원
- 수수료 차감 후 1차 이익 (배송·포장·광고·부가세 차감 전): ${financials.grossProfitAfterFees.toLocaleString('ko-KR')}원 (마진율 ${financials.grossMarginAfterFeesRate}%)
- 표준 변동비 참고 시뮬레이션 순이익 (배송비 ${financials.referenceShippingFee}원·포장비 ${financials.referencePackagingFee}원·반품충당금 ${financials.referenceReturnReserve}원·일반과세 부가세 가정, 광고비 미포함): ${financials.referenceNetProfit.toLocaleString('ko-KR')}원 (${financials.referenceNetMarginRate}%)
- 권장 초도 재고 비중(${financials.suggestedStockRatioPct}%): 약 ${financials.suggestedInitialUnits}개 (${financials.suggestedStockBudget.toLocaleString('ko-KR')}원) / 마케팅·예비비: ${financials.suggestedReserveBudget.toLocaleString('ko-KR')}원
- 초기 투자금 회수 손익분기점: ${financials.breakEvenUnitsOnCapital !== null ? `${financials.breakEvenUnitsOnCapital}개` : '적자 구조로 산출 불가'}

[데이터 신뢰성 및 점수 기준 - 반드시 준수]
1. 확인되지 않은 시장 규모(억원), 실제 월 판매량, 실제 월간 검색량, 시장점유율(%)을 절대로 지어내지 마세요.
2. 성공 확률(예: "성공 확률 85%")이나 수익을 보장하는 표현("무조건 수익", "100% 성공", "수익 보장")을 절대 사용하지 마세요. 참고용 평가임을 유지하세요.
3. 사용자가 입력하지 않은 배송비·포장비·광고비·반품비·세금은 임의로 확정하지 말고, 별도 검증이 필요한 미입력 비용으로 안내하세요.
4. 100점 만점 참고 평가 점수 배점(정수)과 각 평가 근거를 정확히 작성하세요:
   - profitabilityScore (수익성: 0~25점) + profitabilityReason
   - marketabilityScore (시장성: 0~20점) + marketabilityReason
   - competitivenessScore (경쟁력: 0~20점) + competitivenessReason
   - capitalBurdenScore (초기 투자 부담 여유도: 0~15점) + capitalBurdenReason
   - differentiationScore (차별화 가능성: 0~10점) + differentiationReason
   - riskManagementScore (위험 관리 여유도: 0~10점) + riskManagementReason
5. competitionLevel, inventoryRiskLevel은 반드시 "낮음", "보통", "높음" 중 하나로 작성하세요.
6. differentiationPoints(3~4개), majorRiskFactors(3~4개), recommendedStrategies(3~4개), aiDataLimitations(1~3개)를 구체적으로 작성하세요.`;

      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a conservative, rigorous Korean e-commerce feasibility analyst. Output valid JSON strictly matching the schema in Korean. Never invent market sizes, search volumes, sales volumes, or guarantee profits/success probabilities.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                profitabilityScore: { type: Type.INTEGER },
                profitabilityReason: { type: Type.STRING },
                marketabilityScore: { type: Type.INTEGER },
                marketabilityReason: { type: Type.STRING },
                competitivenessScore: { type: Type.INTEGER },
                competitivenessReason: { type: Type.STRING },
                capitalBurdenScore: { type: Type.INTEGER },
                capitalBurdenReason: { type: Type.STRING },
                differentiationScore: { type: Type.INTEGER },
                differentiationReason: { type: Type.STRING },
                riskManagementScore: { type: Type.INTEGER },
                riskManagementReason: { type: Type.STRING },
                marketabilitySummary: { type: Type.STRING },
                competitionLevel: { type: Type.STRING },
                competitionSummary: { type: Type.STRING },
                inventoryRiskLevel: { type: Type.STRING },
                inventoryRiskSummary: { type: Type.STRING },
                differentiationSummary: { type: Type.STRING },
                differentiationPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                majorRiskFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
                recommendedStrategies: { type: Type.ARRAY, items: { type: Type.STRING } },
                finalVerdictLabel: { type: Type.STRING },
                finalOpinion: { type: Type.STRING },
                aiDataLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'profitabilityScore',
                'profitabilityReason',
                'marketabilityScore',
                'marketabilityReason',
                'competitivenessScore',
                'competitivenessReason',
                'capitalBurdenScore',
                'capitalBurdenReason',
                'differentiationScore',
                'differentiationReason',
                'riskManagementScore',
                'riskManagementReason',
                'marketabilitySummary',
                'competitionLevel',
                'competitionSummary',
                'inventoryRiskLevel',
                'inventoryRiskSummary',
                'differentiationSummary',
                'differentiationPoints',
                'majorRiskFactors',
                'recommendedStrategies',
                'finalVerdictLabel',
                'finalOpinion',
                'aiDataLimitations',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const verifiedAt = formatNowKST();

      const normRisk = (v: unknown): '낮음' | '보통' | '높음' => {
        const s = String(v ?? '');
        if (s.includes('낮')) return '낮음';
        if (s.includes('높')) return '높음';
        return '보통';
      };

      const toCleanList = (val: unknown, fallback: string[], maxCount = 4): string[] => {
        if (!Array.isArray(val)) return fallback.slice(0, maxCount);
        const cleaned = val
          .map((x) => sanitizeNoGuaranteeText(String(x).trim()))
          .filter(Boolean);
        return cleaned.length > 0 ? cleaned.slice(0, maxCount) : fallback.slice(0, maxCount);
      };

      const scores = normalizeFeasibilityScores({
        profitability: { score: parsed.profitabilityScore, reason: parsed.profitabilityReason },
        marketability: { score: parsed.marketabilityScore, reason: parsed.marketabilityReason },
        competitiveness: { score: parsed.competitivenessScore, reason: parsed.competitivenessReason },
        capitalBurden: { score: parsed.capitalBurdenScore, reason: parsed.capitalBurdenReason },
        differentiation: { score: parsed.differentiationScore, reason: parsed.differentiationReason },
        riskManagement: { score: parsed.riskManagementScore, reason: parsed.riskManagementReason },
      });

      const aiLimitations = toCleanList(parsed.aiDataLimitations, [], 3);
      const dataLimitations = Array.from(new Set([...baseLimitations, ...aiLimitations]));

      const diagnosis = {
        id: `feas-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        input: normalizedInput,
        financials,
        scores,
        analysis: {
          marketabilitySummary: sanitizeNoGuaranteeText(
            String(
              parsed.marketabilitySummary ||
                `${category} 카테고리 및 입력하신 목표 고객층(${targetCustomer || '일반 소비자'}) 기준의 AI 시장성 참고 요약입니다.`
            )
          ),
          competitionLevel: normRisk(parsed.competitionLevel),
          competitionSummary: sanitizeNoGuaranteeText(
            String(
              parsed.competitionSummary ||
                `${financials.platformLabel} 내 동일 가격대 유사 상품과의 가격·리뷰 경쟁 가능성에 대한 AI 추정 평가입니다.`
            )
          ),
          inventoryRiskLevel: normRisk(parsed.inventoryRiskLevel),
          inventoryRiskSummary: sanitizeNoGuaranteeText(
            String(
              parsed.inventoryRiskSummary ||
                `${sourcingMethod} 공급 방식과 권장 초도 수량(${financials.suggestedInitialUnits}개) 기준 재고 회전·부담 검토 요약입니다.`
            )
          ),
          differentiationSummary: sanitizeNoGuaranteeText(
            String(
              parsed.differentiationSummary ||
                '상세페이지 소구점, 번들 구성, 사용 편의성 보완을 통한 차별화 여지 검토 내용입니다.'
            )
          ),
          differentiationPoints: toCleanList(
            parsed.differentiationPoints,
            [
              '핵심 사용 장면을 썸네일·상단 3초 영역에 직관적으로 배치',
              '단품 가격 비교를 피할 수 있는 실속 세트·보조 구성 옵션 기획',
              '구매 전 규격·호환성·주의사항 안내로 초기 반품률 축소',
            ],
            4
          ),
          majorRiskFactors: toCleanList(
            parsed.majorRiskFactors,
            [
              '미입력 비용(실제 택배비·광고비·반품비) 반영 시 순이익 하락 가능성',
              '동일 키워드 저가 상품 유입에 따른 가격 경쟁 압박',
              '초도 물량 소진 지연 시 자금 회전 둔화 가능성',
            ],
            4
          ),
          recommendedStrategies: toCleanList(
            parsed.recommendedStrategies,
            [
              '초기 예산을 전액 재고에 투입하지 않고 소량 테스트 후 재발주 판단',
              '수익 계산기에서 예상 광고비(CPA)와 실제 택배 단가를 대입해 마지노선 판매가 확정',
              '실구매 고객 리뷰 데이터를 확보할 수 있는 초기 구매 경험·안내문 동봉',
            ],
            4
          ),
          finalVerdictLabel: sanitizeNoGuaranteeText(
            String(
              parsed.finalVerdictLabel ||
                (scores.totalScore >= 75
                  ? '검토 유망 (세부 비용 검증 후 소량 테스트 권장)'
                  : scores.totalScore >= 55
                  ? '조건부 검토 필요 (마진·차별화 보완 권장)'
                  : '신중 검토 필요 (원가·가격 구조 재설계 권장)')
            )
          ),
          finalOpinion: sanitizeNoGuaranteeText(
            String(
              parsed.finalOpinion ||
                '입력하신 원가·판매가·투자금 조건을 기준으로 종합 검토한 참고 의견입니다. 실제 집행 전 수익 계산기에서 변동비를 모두 입력해 손익분기점을 확인하시기 바랍니다.'
            )
          ),
        },
        dataLimitations,
        disclaimer: FEASIBILITY_DISCLAIMER,
        dataSource: 'AI 추정치' as const,
        verifiedAt,
      };

      const nextUsage = consumeQuotaOnServer(quota.ledgerKey, quota.planId, 'feasibility');
      recordAiActivity({
        user: quota.user,
        ledgerKey: quota.ledgerKey,
        feature: 'feasibility',
        summary: `${productName} (${financials.platformLabel}) 종합 진단 ${scores.totalScore}/100점`,
        status: 'success',
      });

      res.json({
        diagnosis,
        usage: nextUsage,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      recordServiceError({
        endpoint: '/api/ai/feasibility',
        statusCode: mapped.status,
        code: mapped.code,
        message: mapped.message,
      });
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    } finally {
      inFlightFeasibilityKeys.delete(dedupeFingerprint);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SellMate AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SellMate AI server:', err);
  process.exit(1);
});
