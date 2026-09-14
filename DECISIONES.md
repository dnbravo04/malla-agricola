# Decisiones técnicas

Registro de decisiones que no estaban explícitas en el pedido original, con el porqué. Una entrada por decisión, más recientes abajo.

## Hito 0

**React 18, no 19.** `npm create vite@latest` trae React 19 por defecto ahora. El pedido original fue explícito con "React 18" (lo que se asume que ya usa el prototipo), así que se fijó la versión en vez de tomar la última.

**ESLint en vez de oxlint.** El scaffold nuevo de Vite trae oxlint por defecto (más rápido, pero un ecosistema de plugins más chico). El pedido original pidió ESLint explícitamente, así que se reemplazó.

**Tailwind CSS v4** (`@tailwindcss/vite`, sin `tailwind.config.js`, tema vía `@theme` en CSS) en vez de v3. El prototipo ya define su paleta como variables CSS (`--papel`, `--tinta`, `--riego`, etc.) en `:root`; Tailwind v4 permite declarar el tema directamente en CSS con esas mismas variables (con el prefijo `--color-*`) y usarlas como utilidades (`bg-papel`, etc.), que es más directo que mantener un `tailwind.config.ts` aparte. Se aplica en Hito 1 cuando empiece la interfaz; en Hito 0 solo se instaló y se probó que compila.

**`creditosDisponibles` calculado de verdad, no un campo manual.** En el prototipo, `S.disp` era un número que el usuario copiaba a mano del SIA. La regla 10 del pedido original pide que sea `cupo total − créditos pendientes por aprobar`, así que se implementó como función pura (`creditosPendientesPorAprobar` + `creditosDisponibles` en `logic.ts`). Limitación: como el historial (`Historial`) solo guarda el último intento de cada asignatura (igual que el prototipo), si una asignatura reprobada se vuelve a aprobar más adelante, el crédito que consumió el intento fallido deja de contarse en el cupo. Reconstruir el historial completo de intentos no estaba pedido para Hito 0 — si hace falta, es candidato para el Hito 3.

**Estado `'cancelada'` agregado a `Registro` y `EstadoAsignatura`.** La regla 10 menciona explícitamente "reprobada o cancelada" consumiendo cupo, pero el prototipo no tenía ese estado modelado (solo aprobada/reprobada/curso). Se agregó al tipo para que el dato se pueda representar desde ya; la interfaz para registrarlo es un pendiente de Hito 1.

**`proyeccion()` no incluye textos en español.** El prototipo arma los mensajes ("ya no alcanzas", "ya tienes asegurado el 3.0") directamente en la función de render. Se separó en datos (`notaRequerida3`, `notaRequeridaMeta`, `claseNecesidad`) para que la lógica de dominio no tenga strings de UI — el texto se arma en Hito 1.

## Hito 1

**`disp` se queda como campo manual, no se reemplaza por el cálculo.** La arquitectura del pedido original ya listaba `disp` dentro de `config`. En vez de quitarlo porque ahora hay `creditosDisponibles()` calculado, se dejan los dos en Ajustes: el calculado (en vivo, en el KPI del encabezado y en Ajustes) y "disponibles según SIA" como referencia manual que el usuario copia — sirven para cruzar cuentas, sobre todo porque el cálculo de la app tiene la limitación de historial de intentos que ya se documentó en Hito 0.

**Sin librería de drag-and-drop en el Planeador.** Mover una asignatura entre periodos es un `<select>` "mover a periodo" por ítem, no arrastre. El pedido original ya daba esta opción como válida junto con "una librería con soporte de punteros"; se prefirió la primera por ser menos código y funcionar con el dedo y con teclado sin nada que instalar.

**Los ítems de un periodo del plan se identifican por posición, no por código.** 'LE' (libre elección) se repite varias veces dentro de un mismo periodo cuando hace falta cubrir varios cupos de 3 créditos. Si "quitar"/"mover" filtraban por código, una sola acción afectaba a todos los 'LE' del periodo a la vez. Se corrigió usando el índice dentro del arreglo `c` del periodo.

**IndexedDB vía `idb-keyval`**, un store propio (`malla-agricola` / `documentos`) con 5 claves (`config`, `historial`, `semestre`, `plan`, `catalogo`) — la misma forma que tendrán los documentos de Firestore en Hito 2.

## Hito 2

**Firebase se inicializa solo si hay `.env.local` con valores reales (`firebaseListo` en `lib/firebase.ts`).** Sin eso, `auth`/`db` quedan `undefined` y la app sigue 100% funcional en modo invitado — nunca debe tronar por Firebase, ni al abrir sin configurar, ni en los tests. Antes de este ajuste, `getAuth(app)` tiraba una excepción en el import apenas faltaba el `apiKey`, lo que rompía toda la app (invitados incluidos) y todos los tests que tocaran `useFirestoreState`/`migracion.ts` de forma transitiva.

**Los 4 documentos que no son `config` se reemplazan enteros (`setDoc` sin `merge`), no con `merge:true` como decía el pedido original.** `historial`, `semestre`, `plan` y `catalogo` tienen campos que son mapas dinámicos (códigos de asignatura como llave: `est`, `evals`, `asist`, `pre`). `merge:true` en Firestore fusiona mapas anidados campo a campo y **nunca borra una clave que ya no está** — si se usara merge, una asignatura o evaluación borrada localmente reaparecería sola en el siguiente snapshot. Como siempre se tiene el documento completo en memoria al escribir, reemplazar entero es seguro y corrige el problema. Solo `config` sigue con `merge:true`, porque comparte el documento `usuarios/{uid}` con el perfil (`displayName`/`email`/`creadoEn`) que escribe `AuthContext.tsx` — sin merge ahí sí se borraría el perfil.

**`historial` va envuelto bajo `est` en Firestore** (`{ est: {...}, actualizadoEn }`), tal como lo pedía la arquitectura original, pero **solo** para esa sección — es la única cuyo valor en memoria es directamente un mapa dinámico (`Record<codigo, Registro>`) sin campos fijos alrededor. Las demás (`semestre`, `plan`, `catalogo`) ya son objetos con campos fijos (`evals`/`asist`/`horario`, etc.) que van directo en el documento, como también describía el pedido original.

**Migración invitado→cuenta: nunca automática.** Al loguearse, si hay datos locales no triviales (`hayDatosLocalesParaMigrar`), aparece un banner a ofrecer subirlos; si la nube ya tiene historial, se advierte antes de sobrescribir. Cerrar sesión no toca IndexedDB — hay un botón aparte en Ajustes ("Borrar datos locales de invitado") con confirmación.

**Íconos de PWA generados una vez con `sharp`**, no como dependencia permanente. `scripts/icono.svg` + `scripts/generar-iconos.mjs` rasterizan a `public/pwa-192.png`, `pwa-512.png` y `apple-touch-icon.png`; `sharp` se desinstaló después de correr el script (no hace falta en runtime ni en el build). Si hace falta regenerar los íconos, `npm install -D sharp && node scripts/generar-iconos.mjs`.

## Hito 3

**`Asistencia.f` (contador) se reemplaza por `Asistencia.faltas` (arreglo con fecha), no se puede migrar.** La regla 1 del pedido original pide fecha por falta, no solo un número. Un contador viejo no tiene fechas que reconstruir, así que al importar un respaldo del prototipo (o leer datos de antes de este cambio) las faltas quedan en `[]` — se pierde el conteo, nunca se inventan fechas que no existían.

**`usePersistedState` (IndexedDB local) ahora combina con el valor inicial al leer, igual que `useFirestoreState`.** Antes reemplazaba el documento guardado tal cual; un documento `plan` guardado antes de `snapshotsPapa` habría llegado sin ese campo y tronado en el primer `.map()`. Encontrado al agregar la regla 3 de este hito — no era un problema específico de esa regla, sino un hueco general que cualquier campo nuevo futuro iba a volver a pisar.

**Notificaciones: `vite-plugin-pwa` pasa de `generateSW` a `injectManifest`**, con un service worker propio (`src/sw.ts`) que hace tanto el precache de Workbox como el manejo de push de Firebase Messaging — un solo service worker, no dos compitiendo por el control de la página. `src/sw.ts` necesita su propio `tsconfig.sw.json` (lib `WebWorker`, no `DOM`) porque un mismo proyecto de TypeScript no puede mezclar los tipos globales de página y de service worker.

**La Cloud Function no comparte código con el app Vite.** `functions/` es un proyecto de Node separado (scaffold de `firebase init`, antes sin usar); `diasHasta` se reimplementó ahí en 6 líneas en vez de montar un paquete compartido — para una función así de chica, la duplicación es más simple de mantener que la infraestructura de un monorepo.

**Tokens de push inválidos se borran solos.** Si Firebase Messaging responde `registration-token-not-registered` (el usuario desinstaló la PWA, limpió el navegador, etc.), la función borra ese token de `fcmTokens` para no seguir intentando enviarle para siempre.
