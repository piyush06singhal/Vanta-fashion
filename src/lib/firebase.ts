import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : 'unknown';
  const rawMessage = error instanceof Error ? error.message : String(error);

  // Structured PII-free diagnostic log (never logs email addresses or credentials)
  if (import.meta.env.DEV) {
    const errInfo: FirestoreErrorInfo = {
      error: rawMessage,
      authInfo: {
        userId: auth.currentUser?.uid,
        emailVerified: auth.currentUser?.emailVerified,
        isAnonymous: auth.currentUser?.isAnonymous,
        tenantId: auth.currentUser?.tenantId,
      },
      operationType,
      path,
    };
    console.error('[VANTA Firestore]', JSON.stringify(errInfo));
  } else {
    console.error('[VANTA Firestore]', JSON.stringify({ code, operationType, path }));
  }

  if (/quota exceeded/i.test(rawMessage) || code === 'resource-exhausted') {
    throw new Error('Database quota limit reached temporarily. Please try again later.');
  }
  if (code === 'permission-denied' || /insufficient permissions/i.test(rawMessage)) {
    throw new Error('You do not have permission to complete this action. Please sign in with a verified account.');
  }
  if (code === 'unavailable' || /offline|network/i.test(rawMessage)) {
    throw new Error('Unable to connect to the database right now. Please check your connection and retry.');
  }
  throw new Error('Unable to complete this database request right now. Please try again.');
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function mapAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact VANTA client services for help.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please verify your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 8 characters with letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and retry.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled in the Firebase console (Authentication → Sign-in method → Email/Password). You can use Google Sign-In immediately.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your connection and retry.';
    default:
      return error instanceof Error
        ? error.message.replace(/^Firebase:\s*/i, '').replace(/\s*\(auth\/[^)]+\)\.?$/i, '')
        : 'Unable to complete authentication. Please try again.';
  }
}
