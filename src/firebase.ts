import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { PlatformId, SubscriptionPlanId, UsageState } from './types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface FirebaseConnectionSnapshot {
  configured: boolean;
  projectId: string;
  databaseId: string;
  firestoreStatus: 'checking' | 'connected' | 'offline' | 'unconfigured';
  checkedAt: string | null;
  lastError: string | null;
}

const isPlaceholderConfig =
  !firebaseConfig?.projectId ||
  firebaseConfig.projectId === 'remixed-project-id' ||
  !firebaseConfig?.firestoreDatabaseId ||
  firebaseConfig.firestoreDatabaseId === 'remixed-firestore-database-id';

let firebaseApp: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;

if (!isPlaceholderConfig) {
  firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
  dbInstance = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  authInstance = getAuth(firebaseApp);
}

export const app = firebaseApp;
export const db = dbInstance;
export const auth = authInstance;

let connectionSnapshot: FirebaseConnectionSnapshot = {
  configured: !isPlaceholderConfig,
  projectId: isPlaceholderConfig ? '' : firebaseConfig.projectId,
  databaseId: isPlaceholderConfig ? '' : firebaseConfig.firestoreDatabaseId,
  firestoreStatus: isPlaceholderConfig ? 'unconfigured' : 'checking',
  checkedAt: null,
  lastError: null,
};

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: authInstance?.currentUser?.uid ?? null,
      email: authInstance?.currentUser?.email ?? null,
      emailVerified: authInstance?.currentUser?.emailVerified ?? null,
      isAnonymous: authInstance?.currentUser?.isAnonymous ?? null,
      tenantId: authInstance?.currentUser?.tenantId ?? null,
      providerInfo:
        authInstance?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<FirebaseConnectionSnapshot> {
  if (!dbInstance) {
    connectionSnapshot = {
      ...connectionSnapshot,
      firestoreStatus: 'unconfigured',
      checkedAt: new Date().toISOString(),
    };
    return connectionSnapshot;
  }

  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
    connectionSnapshot = {
      ...connectionSnapshot,
      firestoreStatus: 'connected',
      checkedAt: new Date().toISOString(),
      lastError: null,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      connectionSnapshot = {
        ...connectionSnapshot,
        firestoreStatus: 'offline',
        checkedAt: new Date().toISOString(),
        lastError: 'Firestore 오프라인 상태 또는 설정 오류',
      };
    } else {
      // Non-offline errors (e.g. permission-denied when signed out) confirm Firestore server is reachable
      connectionSnapshot = {
        ...connectionSnapshot,
        firestoreStatus: 'connected',
        checkedAt: new Date().toISOString(),
        lastError: null,
      };
    }
  }
  return connectionSnapshot;
}

if (typeof window !== 'undefined' && dbInstance) {
  void testConnection();
}

export function getFirebaseConnectionSnapshot(): FirebaseConnectionSnapshot {
  return connectionSnapshot;
}

export async function signInWithGooglePopup(): Promise<{
  firebaseUser: FirebaseUser;
  idToken: string;
}> {
  if (!authInstance) {
    throw new Error('Firebase 프로젝트가 아직 구성되지 않았습니다.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(authInstance, provider);
  const idToken = await result.user.getIdToken();
  return { firebaseUser: result.user, idToken };
}

export async function getCurrentFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  if (!authInstance?.currentUser) return null;
  try {
    return await authInstance.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function signOutFirebase(): Promise<void> {
  if (!authInstance) return;
  try {
    await firebaseSignOut(authInstance);
  } catch {
    // Ignore sign-out errors if session already cleared
  }
}

export async function syncFirebaseUserToFirestore(params: {
  uid: string;
  email: string;
  name: string;
  storeName: string;
  primaryPlatform: PlatformId;
  usage: UsageState;
}): Promise<void> {
  if (!dbInstance || !authInstance?.currentUser) return;
  if (authInstance.currentUser.uid !== params.uid || !authInstance.currentUser.emailVerified) {
    return;
  }

  const userPath = `users/${params.uid}`;
  const userRef = doc(dbInstance, 'users', params.uid);
  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: params.uid,
        email: params.email.slice(0, 160),
        name: params.name.slice(0, 80) || '셀러',
        storeName: params.storeName.slice(0, 100) || '내 스토어',
        primaryPlatform: params.primaryPlatform,
        planId: 'free' as SubscriptionPlanId,
        authProvider: 'firebase',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        userRef,
        {
          name: params.name.slice(0, 80) || '셀러',
          storeName: params.storeName.slice(0, 100) || '내 스토어',
          primaryPlatform: params.primaryPlatform,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const usagePath = `usage/${params.uid}`;
  const usageRef = doc(dbInstance, 'usage', params.uid);
  try {
    const existingUsage = await getDoc(usageRef);
    if (!existingUsage.exists()) {
      await setDoc(usageRef, {
        uid: params.uid,
        planId: 'free',
        monthKey: params.usage.monthKey,
        aiAnalysisCount: 0,
        aiMonthlyLimit: 3,
        discoveryCount: 0,
        competitorCount: 0,
        strategyCount: 0,
        lifetimeCount: 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, usagePath);
  }
}

export async function checkAdminFirestoreDoc(uid: string): Promise<{
  registeredInRules: boolean;
  error?: string;
}> {
  if (!dbInstance || !authInstance?.currentUser) {
    return { registeredInRules: false, error: 'Firebase Auth 로그인이 필요합니다.' };
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(dbInstance, 'admins', uid));
    return { registeredInRules: snap.exists() && snap.data()?.active === true };
  } catch (err) {
    // Expected permission-denied if UID is not registered as admin in /admins/{uid}
    const message = err instanceof Error ? err.message : String(err);
    return {
      registeredInRules: false,
      error: message.includes('permission') ? 'admins/{uid} 문서 미등록' : message,
    };
  }
}
