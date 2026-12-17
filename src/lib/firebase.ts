import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

/**
 * Sin `.env.local` lleno (o corriendo tests) esto da false y `auth`/`db`
 * quedan undefined — la app debe seguir siendo 100% usable en modo invitado
 * aunque Firebase no esté configurado. `AuthContext` nunca produce un
 * usuario en ese caso, así que nada más en la app llega a tocar `auth`/`db`.
 */
export const firebaseListo = Boolean(config.apiKey)

let app: FirebaseApp | undefined
let auth: Auth | undefined
let db: Firestore | undefined

if (firebaseListo) {
  app = initializeApp(config)
  auth = getAuth(app)
  db = initializeFirestore(app, {
    // Campos opcionales (`val`, `previos`, `asist`, `nota`…) pueden llegar como undefined; sin esto setDoc lanza error.
    ignoreUndefinedProperties: true,
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
}

export { app, auth, db }
