import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDyJFRQi3fC4T27W3ia2neDVeTgVe1Th3k',
  authDomain: 'consola-familiar.firebaseapp.com',
  projectId: 'consola-familiar',
  storageBucket: 'consola-familiar.firebasestorage.app',
  messagingSenderId: '529535988105',
  appId: '1:529535988105:web:03de88b14f40bc2aa83158',
  measurementId: 'G-DRVMWXL2FM'
};

export const ALLOWED_EMAILS = [
  'carolinamartcar@gmail.com',
  'bdelgadoprada@gmail.com'
];

export const FAMILY_DOC_PATH = 'families/ben_emma';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

export function handleFirestoreError(error, operationType, path) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    code: error?.code || null,
    operationType,
    path,
    authInfo: {
      userId: u?.uid || null,
      email: u?.email || null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      providerInfo: u?.providerData?.map((p) => ({
        providerId: p.providerId,
        email: p.email
      })) || []
    }
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

export function isAuthorizedUser(user) {
  if (!user || !user.email) return false;
  return ALLOWED_EMAILS.includes(user.email.toLowerCase());
}

export async function signInWithGoogle() {
  // Normalize 127.0.0.1 to localhost before popup auth
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return null;
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function logoutUser() {
  await signOut(auth);
}
