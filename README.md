# Malla agrícola — tracker de carrera

App personal (PWA) para trackear la carrera de Ingeniería Agrícola en la UNAL: historial académico, PAPA, prerrequisitos, planeación de semestres, notas y asistencia del semestre en curso.

Stack: Vite + React 18 + TypeScript + Tailwind CSS + Firebase (Auth/Firestore/Hosting/Cloud Functions) + Vitest. Sin backend propio más allá de una única Cloud Function programada para las notificaciones — el resto es Firestore como backend.

## Desarrollo

```bash
npm install
npm run dev      # servidor de desarrollo
npm test         # tests (lógica pura de src/domain, principalmente)
npm run lint      # ESLint
npm run build     # type-check + build de producción
```

La app es 100% usable sin Firebase configurado — funciona en modo invitado con IndexedDB local. Firebase solo hace falta para iniciar sesión, sincronizar entre dispositivos y las notificaciones.

## App de Android (`android/`)

App nativa (Kotlin + Jetpack Compose), solo para Android y para un solo usuario: se instala con el APK, sin tiendas. Es un segundo cliente de los mismos datos que la web; las decisiones están en `DECISIONES.md`, sección "App nativa de Android".

Hace falta un JDK 21 y el Android SDK (`local.properties` con `sdk.dir`, que no se sube al repo). Desde `android/`:

```
./gradlew :domain:test           # las reglas de negocio y su JSON, sin emulador (~20 s)
./gradlew :app:testDebugUnitTest # el almacenamiento local
./gradlew :app:assembleDebug     # el APK: app/build/outputs/apk/debug/app-debug.apk
```

Para instalarlo en el teléfono: copiar el APK y abrirlo (permitir "instalar apps de orígenes desconocidos" para el explorador de archivos), o con el teléfono por USB y la depuración activada, `adb install -r app/build/outputs/apk/debug/app-debug.apk`.

El catálogo de la malla (`Data.kt`) se **genera** desde `src/domain/data.ts`, no se edita a mano: `node --experimental-strip-types --no-warnings scripts/generar_data_kt.mjs "$(pwd -W)/src/domain/data.ts" android/domain/src/main/kotlin/app/mallaagricola/domain/Data.kt`. Si cambia una regla de `logic.ts`, se cambia también en `Logic.kt`, con su prueba.

Pantallas: Malla, Semestre (evaluaciones y, en la otra vista, horario y fechas), Plan (el planeador, con los escenarios «¿y si pierdo…?» y «¿y si repruebo lo de ahora?»), Notas y Ajustes. Sin sesión los datos viven en el teléfono; con la cuenta de Google se sincronizan con la web (mismos documentos de Firestore). Plan trae también Optativas, y Semestre la asistencia y el lector de programas. Ajustes trae catálogo propio, prerrequisitos, exportar el historial, respaldos y notificaciones. Falta importar el JSON del prototipo original (la app lee los respaldos de la web, no los del prototipo).

Para compilar hace falta `android/app/google-services.json` (no se sube al repo): `firebase apps:sdkconfig ANDROID <appId> --project malla-agricola --out android/app/google-services.json`. El inicio de sesión con Google solo funciona con APK firmados con una llave cuyo SHA-1 esté registrado en la app de Firebase (`firebase apps:android:sha:create`); hoy está el de la llave de depuración de este equipo.

## Estado del proyecto

- **Hito 0**: catálogo del plan de estudios y lógica de dominio (`src/domain`), con tests de las 12 reglas de negocio.
- **Hito 1**: paridad funcional con el prototipo — las 7 pantallas, persistencia local (IndexedDB), importador del respaldo del prototipo.
- **Hito 2**: Firebase — Auth con Google, Firestore con offline y tiempo real, PWA instalable, Hosting.
- **Hito 3**: faltas con fecha, notificaciones push (7 y 1 día antes de una evaluación), historial de cambios del PAPA, exportar CSV/Markdown, lector de programas (sin IA).
- **Correcciones**: catálogo verificado contra el Acuerdo 030 de 2016 y la malla 2021; historial de intentos (PAPA art. 42 y promedio académico art. 41); redondeo art. 30; cupo art. 11; cerrar semestre con archivo; avisos de PAPA bajo y de cupo; respaldo automático antes de sobrescribir.

Ver `CLAUDE.md` para las reglas de negocio y `DECISIONES.md` para decisiones técnicas tomadas sobre la marcha.

## Configurar Firebase desde cero

1. **Crear el proyecto** en [console.firebase.google.com](https://console.firebase.google.com) → "Agregar proyecto". El plan gratuito (Spark) alcanza para todo excepto las notificaciones push (ver abajo).
2. **Authentication** → pestaña "Sign-in method" → habilitar **Google**.
3. **Firestore Database** → "Crear base de datos" → modo producción (las reglas de este repo ya restringen todo por usuario) → elegir la región más cercana.
4. **Registrar una app web**: en la página principal del proyecto, ícono `</>` → nombre cualquiera → "Registrar app". Firebase muestra un objeto `firebaseConfig` con `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId` — **son públicos por diseño, no son secretos**.
5. Copiar `.env.example` a `.env.local` y pegar esos valores en las variables `VITE_FIREBASE_*`.
6. **Instalar el CLI** (si no lo tienes) y enlazar el proyecto:
   ```bash
   npm install -g firebase-tools
   firebase login
   # .firebaserc ya debe apuntar al project ID; si no, firebase use --add
   ```
7. **Desplegar las reglas de Firestore** (el archivo `firestore.rules` de este repo ya trae las reglas por-usuario):
   ```bash
   firebase deploy --only firestore:rules
   ```
8. **Desplegar a Hosting**:
   ```bash
   npm run build
   firebase deploy --only hosting
   ```

### Notificaciones push (Hito 3)

Necesitan el plan **Blaze** (pago por uso) porque la Cloud Function programada usa Cloud Scheduler — el Spark gratuito no lo permite. Con el uso de una sola persona (~1 invocación al día) el costo real es $0, pero hay que asociar una cuenta de facturación al proyecto en la consola de Google Cloud.

1. **Pasar a Blaze**: consola de Firebase → ⚙️ → "Usage and billing" → "Modify plan".
2. **Cloud Messaging** → consola de Firebase → ⚙️ → pestaña "Cloud Messaging" → "Web configuration" → "Web Push certificates" → generar par de llaves. Copiar el valor a `VITE_FIREBASE_VAPID_KEY` en `.env.local`.
3. **Desplegar la función**:
   ```bash
   firebase deploy --only functions
   ```
4. En la app, Ajustes → Cuenta → "Activar notificaciones" (solo aparece logueado). Manda push 7 y 1 día antes de cada evaluación con fecha.

Para probar sin esperar días reales: en la consola de Firebase, Functions → `recordatoriosEvaluaciones` → "Run now" (o `firebase functions:shell` en `functions/`).

### Estructura de datos en Firestore

```
usuarios/{uid}                      → { displayName, email, creadoEn, metaPapa, maxCr, notaSup, cupo, adic, disp }
usuarios/{uid}/datos/historial      → { est: Record<codigo, Registro>, actualizadoEn } — Registro = intento actual + previos[]
usuarios/{uid}/datos/semestre       → { evals, asist, horario, archivo?: { [periodo]: { [codigo]: … } }, actualizadoEn }
usuarios/{uid}/datos/plan           → { plan, sim, snapshotsPapa, actualizadoEn }
usuarios/{uid}/datos/catalogo       → { custom, pre, actualizadoEn }
usuarios/{uid}/respaldos/{id}       → { fecha, datos: { config, historial, semestre, plan, catalogo } } — los últimos 5, antes de Borrar todo/Cargar/restaurar/subir
usuarios/{uid}/fcmTokens/{token}    → { creadoEn } — un documento por dispositivo con notificaciones activadas
```

Separado en documentos (no uno solo) para que editar notas desde el celular no pise el plan que se dejó en el computador — ver `DECISIONES.md`.
