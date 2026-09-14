import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { getMessaging, getToken, isSupported } from 'firebase/messaging'
import { app, db, firebaseListo } from './firebase'

export type EstadoNotificaciones = 'no_soportado' | 'sin_pedir' | 'concedido' | 'denegado'

export async function estadoNotificaciones(): Promise<EstadoNotificaciones> {
  if (!firebaseListo || typeof Notification === 'undefined' || !(await isSupported())) return 'no_soportado'
  if (Notification.permission === 'granted') return 'concedido'
  if (Notification.permission === 'denied') return 'denegado'
  return 'sin_pedir'
}

/**
 * Pide permiso de notificaciones, consigue el token de Firebase Messaging
 * (Web Push, vía el service worker de src/sw.ts) y lo guarda en
 * `usuarios/{uid}/fcmTokens/{token}` — ahí lo lee la Cloud Function
 * programada (functions/src/index.ts) para saber a quién avisarle.
 */
export async function activarNotificaciones(uid: string): Promise<boolean> {
  if (!app || !db || !firebaseListo) return false
  if (!(await isSupported())) return false
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY
  if (!vapidKey) return false

  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted') return false

  const registro = await navigator.serviceWorker.ready
  const mensajeria = getMessaging(app)
  const token = await getToken(mensajeria, { vapidKey, serviceWorkerRegistration: registro })
  if (!token) return false

  await setDoc(doc(db, 'usuarios', uid, 'fcmTokens', token), { creadoEn: serverTimestamp() })
  return true
}
