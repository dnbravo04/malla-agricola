/// <reference lib="webworker" />
import { initializeApp } from 'firebase/app'
import { getMessaging, onBackgroundMessage } from 'firebase/messaging/sw'
import { precacheAndRoute } from 'workbox-precaching'

declare const self: ServiceWorkerGlobalScope

// Precarga del PWA (Workbox) — reemplaza lo que generaba vite-plugin-pwa en modo generateSW.
precacheAndRoute(self.__WB_MANIFEST)

// Notificaciones push (Hito 3) en el mismo service worker, para no tener dos compitiendo.
// Sin .env.local con la config de Firebase, este bloque simplemente no hace nada (modo invitado).
const apiKey = import.meta.env.VITE_FIREBASE_API_KEY
if (apiKey) {
  const app = initializeApp({
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  })
  const messaging = getMessaging(app)
  onBackgroundMessage(messaging, (payload) => {
    self.registration.showNotification(payload.notification?.title ?? 'Ingeniería Agrícola', {
      body: payload.notification?.body,
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
    })
  })
}
