import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth'
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { getStorage } from 'firebase/storage'

// Public client config for the backend's Firebase project. These values ship inside
// the mobile apps and are not secrets; access is enforced by Firebase rules.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'REMOVED_FIREBASE_API_KEY',
  authDomain: 'retro-media.firebaseapp.com',
  projectId: 'retro-media',
  storageBucket: 'retro-media-multi',
}

// getApps() guards keep hot-module reloads from initialising twice.
const fresh = getApps().length === 0
export const app = fresh ? initializeApp(firebaseConfig) : getApp()

export const auth = fresh
  ? initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
  : getAuth(app)

export const db = fresh
  ? initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  : getFirestore(app)

export const storage = getStorage(app, 'gs://retro-media-multi')

export const functions = getFunctions(app, 'us-central1')

/** Call one of the backend's `onCall` cloud functions. */
export async function call<TRes = unknown, TReq = unknown>(name: string, data: TReq): Promise<TRes> {
  const fn = httpsCallable<TReq, TRes>(functions, name)
  const res = await fn(data)
  return res.data
}
