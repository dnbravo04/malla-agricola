# Decisiones técnicas

Registro de decisiones que no estaban explícitas en el pedido original, con el porqué. Una entrada por decisión, más recientes abajo.

## Hito 0

**React 18, no 19.** `npm create vite@latest` trae React 19 por defecto ahora. El pedido original fue explícito con "React 18" (lo que se asume que ya usa el prototipo), así que se fijó la versión en vez de tomar la última.

**ESLint en vez de oxlint.** El scaffold nuevo de Vite trae oxlint por defecto (más rápido, pero un ecosistema de plugins más chico). El pedido original pidió ESLint explícitamente, así que se reemplazó.

**Tailwind CSS v4** (`@tailwindcss/vite`, sin `tailwind.config.js`, tema vía `@theme` en CSS) en vez de v3. El prototipo ya define su paleta como variables CSS (`--papel`, `--tinta`, `--riego`, etc.) en `:root`; Tailwind v4 permite declarar el tema directamente en CSS con esas mismas variables (con el prefijo `--color-*`) y usarlas como utilidades (`bg-papel`, etc.), que es más directo que mantener un `tailwind.config.ts` aparte. Se aplica en Hito 1 cuando empiece la interfaz; en Hito 0 solo se instaló y se probó que compila.

**`creditosDisponibles` calculado de verdad, no un campo manual.** En el prototipo, `S.disp` era un número que el usuario copiaba a mano del SIA. La regla 10 del pedido original pide que sea `cupo total − créditos pendientes por aprobar`, así que se implementó como función pura (`creditosPendientesPorAprobar` + `creditosDisponibles` en `logic.ts`). Limitación: como el historial (`Historial`) solo guarda el último intento de cada asignatura (igual que el prototipo), si una asignatura reprobada se vuelve a aprobar más adelante, el crédito que consumió el intento fallido deja de contarse en el cupo. Reconstruir el historial completo de intentos no estaba pedido para Hito 0 — si hace falta, es candidato para el Hito 3. *(Resuelto en las correcciones: ver `previos` y `resumenCupo` abajo.)*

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

## Correcciones (reglamento y malla 2021)

Fuentes: Acuerdo 008 de 2008 del CSU (Estatuto Estudiantil, texto de legal.unal.edu.co), Acuerdo 030 de 2016 del Consejo de Facultad de Ingeniería (plan de Ingeniería Agrícola) y la malla curricular 2021 en PDF.

**Intentos en vez de un solo registro.** `Registro` ahora guarda el intento vigente más `previos?: Intento[]` (opcional: los datos viejos siguen valiendo sin migrar). `registrarIntento` decide: un intento cerrado de otro periodo pasa a `previos`; del mismo periodo (o en curso) se corrige en su lugar; "Sin cursar" borra el intento actual y recupera el anterior. Con esto se resuelve la limitación anotada en Hito 0: el PAPA (art. 42) y el cupo cuentan todos los intentos, y el promedio académico (art. 41) usa la última definitiva.

**Cupo según el art. 11, calculado.** `resumenCupo` reemplaza a `creditosPendientesPorAprobar`/`creditosDisponibles`: cupo = 180 + min(80, 2 × créditos aprobados) + 16 de nivelación; consumen cupo todos los intentos inscritos (art. 12; también validaciones, art. 29), salvo una cancelada marcada `sinDescuento` (art. 16). Margen = cupo − consumidos − lo que falta por inscribir (= adicional ganado − créditos perdidos); negativo dispara el aviso del art. 44 num. 4. Para el adicional se cuentan los créditos aprobados totales (nivelación incluida): el art. 11 no distingue, y queda por confirmar contra el SIA. No se implementa el parágrafo 2 del art. 29 (validar tras reprobar descuenta solo el 50%). Los campos `cupo`/`adic`/`disp` de `config` quedan como referencia manual del SIA.

**Redondeo (art. 30).** `redondearNota` sube a la décima siguiente desde la centésima 5 (con un epsilon por coma flotante). La nota necesaria apunta a la definitiva *redondeada* (`minimoExacto`: 3.0 → 2.95), así que `estaAprobada(2.95)` es true. Las definitivas se guardan redondeadas; las notas parciales no.

**Prerrequisitos del Acuerdo 030, 'confirmado'.** Se verificaron uno por uno (el diagrama por letras de la malla coincide con el acuerdo). `fuentePrerrequisitos` ahora recibe la asignatura: catálogo base → 'confirmado' (Acuerdo 030); asignatura agregada a mano → 'inferido'; override en Ajustes → 'confirmado'. Las alternativas se escriben 'A|B' (la optativa de herramientas: POO pide Programación; las otras cuatro, Ecuaciones diferenciales). `minCrDisciplinar` (DO + DOpt + TG aprobados) reemplaza los `minCr` estimados: Electrotecnia 40, Taller 65, Trabajo de grado 68 (art. 3: 80% de 85). `minCr` sigue soportado para asignaturas propias.

**La nivelación no asignada no se exige.** Cálculo diferencial pide Matemáticas básicas, pero esa asignatura solo existe para quien la asignaron en la admisión. Regla: una asignatura de nivelación sin registro en el historial cuenta como cumplida al evaluar prerrequisitos. Si está reprobada, sí bloquea (y el plan la pone antes de Cálculo). Ojo: en los datos reales Cálculo se cursó en 2026-2S con Matemáticas básicas reprobada; si el SIA lo permitió, hay que quitar ese prerrequisito en Ajustes.

**Semestres y componentes.** Semestre sugerido y orden según la malla 2021; `LE_SLOTS` suma 36 (antes 39). La optativa de ciencias económicas es de fundamentación (`FOpt`). El código 'TG' se mantiene como plantilla (`opt: true`) para no romper datos guardados; las opciones reales (2015372 y 2015373) siguen en Optativas. Lecto-escritura (1000002, nivelación de 4 cr) no se agrega porque no fue asignada.

**Matemáticas básicas.** La nota "única oportunidad" no aparece en el Acuerdo 008 ni en el 030. Se reemplazó por lo verificable: no se homologa, convalida ni da por equivalente (Circular 04 de 2013 de la Vicerrectoría Académica, citada en guías de trámites de la UNAL; no se encontró el texto completo) y, por ser de nivelación, no se puede cancelar (circular de Registro Bogotá). **Actualización:** el estudiante confirmó que no se puede volver a tomar. Queda `unicaVez: true`: la reprobada (2.8) sigue en el PAPA y en el cupo, pero no se vuelve a planear, deja de contar como pendiente por inscribir y no bloquea Cálculo diferencial (que se inscribió igual en 2026-2S). `nivelacionNoExigible` reemplaza a `nivelacionNoAsignada`: una nivelación no se exige si no fue asignada o si es de una sola oportunidad y ya se reprobó.

**Cerrar semestre.** Propone la definitiva redondeada si los pesos suman 100 (0.0 si se pasó de faltas), la registra como intento y mueve evals, asistencia y bloques de horario a `semestre.archivo[periodo][codigo]` (opcional en `SemestreDoc`). Se archiva en vez de borrar: es poco código y no se pierde nada. La foto del PAPA del mismo periodo se reemplaza en vez de duplicarse.

**Validaciones con nota (art. 29).** "Validación" ya no implica "sin nota": con nota entra al PAPA; sin nota (Inglés por suficiencia) no. Solo se puede marcar con estado aprobada o reprobada. Esto reemplaza la parte del punto 9 que pedía deshabilitar la nota al marcar validación.

**Respaldo antes de sobrescribir.** Uno solo, el más reciente: con sesión en `usuarios/{uid}/datos/respaldo` (cubierto por las reglas `usuarios/{uid}/**`), como invitado en IndexedDB. Se toma antes de Borrar todo, Cargar y subir los datos de invitado encima de la nube. En Firestore no se espera la confirmación del servidor (sin conexión se colgaría); la escritura queda en cola antes que las siguientes. "Restaurar" intercambia respaldo y estado actual, así que también se puede deshacer.

**Carga por periodo (art. 10).** Se avisa si un periodo con algo inscrito tiene menos de 10 créditos. El tope (18 por defecto) es preferencia del usuario: el reglamento no fija máximo. El art. 10 se exceptuó para 2026-1 y 2026-2 (resoluciones 2 y 30 de 2026), así que el aviso es informativo.

**Asistencia.** El porcentaje lo fija el programa de cada asignatura (art. 22); 20% queda como valor por defecto. Pasarse deja la nota en 0.0 (art. 32).

**Firestore.** `ignoreUndefinedProperties: true` (los campos opcionales pueden llegar como `undefined`), y si `setDoc` lanza al validar, el bloqueo de snapshots pendientes se libera igual.

## Renegociación de decisiones

Se revisaron las decisiones de las correcciones. Lo que se cambió y lo que se dejó:

**Fuente de los prerrequisitos: tres estados.** `FuentePrerrequisito = 'norma' | 'sia' | 'inferido'`. El catálogo base es 'norma' (verificado contra el texto del Acuerdo 030, no contra el SIA); un override en Ajustes es 'sia'; lo agregado a mano es 'inferido'. Restaura la regla de CLAUDE.md de no hacer pasar algo por el SIA sin que lo sea: el caso de Cálculo diferencial (cursado sin aprobar Matemáticas básicas) mostró que la norma y el SIA pueden diferir. `EtiquetaFuente` muestra el estado en el detalle y en Ajustes.

**Avisos de PAPA bajo.** El aviso fuerte (rojo) sale solo con el PAPA real por debajo de 3.0, que es el que cuenta (art. 44). El umbral de 3.3 y el PAPA proyectado dan un aviso suave y aparte (ámbar). El 3.3 es un margen de esta app, no de la norma, y el proyectado es solo una estimación con lo evaluado a medias.

**Cupo como estimación.** El margen se rotula "(estimado)" y el aviso del art. 44 num. 4 es ámbar hasta que el usuario lo compare con su SIA y marque `cupoCalibrado`. `ajusteCupo` suma una diferencia manual al margen. Sigue sin verificarse si el SIA cuenta la nivelación para el adicional.

**Escenario "¿y si repruebo todo lo de este semestre?".** `escenarioReprobarEnCurso` cierra todo lo en curso como reprobado con una nota elegida y compara PAPA real, PAPA al final del plan y margen de cupo contra el escenario base. Las repetidas se asumen aprobadas a `notaSup`; una de una sola oportunidad no se repite. No guarda nada.

**Cinco respaldos con fecha.** `usuarios/{uid}/respaldos/{id}` (cubierto por las reglas `usuarios/{uid}/**`; sin cambios en las reglas) o IndexedDB como invitado. Se conservan los últimos 5; la poda es de mejor esfuerzo. No se guarda un respaldo de un estado vacío: varios "Borrar todo" seguidos desplazaban al último respaldo con datos. El documento único anterior (`datos/respaldo`) ya no se lee.

**Se dejó como estaba:**
- Una nivelación sin registro, o de una sola oportunidad ya reprobada, no bloquea lo que la pide, y no hay aviso aparte más que la etiqueta del prerrequisito.
- Solo la definitiva se redondea (art. 30); las notas parciales se guardan tal cual.
- Dos intentos de una misma asignatura en el mismo periodo se pisan: corregir una nota mal puesta es más común que tener dos intentos reales en un semestre.

## App nativa de Android

La web (PWA) sigue publicada y funcionando; la app nativa es un segundo cliente de los mismos datos, solo para Android y para un solo usuario (se instala con el APK, sin tiendas). Decidido con el usuario:

**Kotlin + Jetpack Compose**, no Flutter ni Java con vistas XML. Es solo Android, el SDK y el JDK ya estaban instalados, y las notificaciones y el almacenamiento local son lo más directo en Kotlin. Flutter solo ganaba si se quisiera iOS o web, y no se quiere. Sin Hilt ni otro framework de inyección: `ViewModel` + `StateFlow` y nada más (misma filosofía que el resto del repo: poco código que se entienda).

**Código en `android/`, dentro de este repo.** Comparte `DECISIONES.md`, `CLAUDE.md` y el esquema de Firestore con la web. Dos módulos de Gradle: `domain` (Kotlin/JVM puro, sin Android) y `app` (Compose). Separar el dominio permite correr sus pruebas con `gradlew :domain:test` en segundos, sin emulador, igual que `logic.test.ts` corre sin navegador.

**El dominio se porta 1:1 desde `src/domain`, y las pruebas también.** `logic.ts` sigue siendo la referencia: `Logic.kt` conserva los mismos nombres y las mismas 12 reglas (un `describe` por regla → una clase de prueba por regla). Si una regla cambia, se cambia en los dos lados y se anota aquí. El catálogo (`Data.kt`) es copia de `data.ts`; hoy no se genera, se mantiene a mano.

**El contrato entre web y app es la forma de los documentos de Firestore del Hito 2** (`usuarios/{uid}` para `config`, y `usuarios/{uid}/datos/{config|historial|semestre|plan|catalogo}`), sin cambios: la app lee y escribe lo mismo que la web, y por eso comparten datos con una sola cuenta. Hay que respetar lo ya decidido: los 4 documentos que no son `config` se reemplazan enteros, `historial` va envuelto bajo `est`, los `undefined` no se escriben.

**Invitado local sin cuenta se mantiene** (decisión del usuario): las 5 secciones se guardan como JSON en el almacenamiento interno de la app (`kotlinx.serialization`, un archivo por sección; no Room, porque son documentos completos que se leen y se escriben enteros, no filas que se consultan), y al iniciar sesión se ofrece subirlas, nunca automático (igual que la web).

**Primera versión: el núcleo.** Dominio completo con sus pruebas, más Malla, Notas y PAPA, y Semestre en curso. Planeador, Horario y fechas, y Optativas quedan para una segunda ronda; Ajustes crece solo lo que haga falta (cupo, meta de PAPA). La web sigue siendo la referencia de cómo debe verse cada pantalla.

**Sesión con Google y Firestore (hecho).** La app Android está registrada en el proyecto `malla-agricola` (`app.mallaagricola`, con el SHA-1 de la llave de depuración de este equipo); `android/app/google-services.json` no se sube al repo, igual que `.env.local` de la web. Inicio de sesión con Credential Manager + Firebase Auth, y la misma escritura de perfil que la web. Con sesión, los datos viven en los mismos documentos de Firestore que la web, sin cambiar las reglas (`usuarios/{uid}/**` ya los cubre). `Nube.kt` escucha las 5 secciones y escribe solo las que cambiaron: `config` con merge, las otras reemplazadas enteras, sin esperar la confirmación del servidor (el caché sin conexión de Firestore deja la escritura en cola). Los snapshots con escrituras locales pendientes se ignoran: ese estado ya está en pantalla. Mientras no llegaron las 5 secciones (`Origen.CARGANDO_NUBE`) no se edita nada, porque escribir encima de datos a medio cargar los pisaría. La conversión entre el estado y los mapas de Firestore está en `domain/Nube.kt` y se prueba en la JVM (enteros como `Long`, historial bajo `est`, sin `null`).

**Migración de invitado a cuenta: nunca automática, igual que la web.** Los datos del teléfono siguen en sus archivos aunque se inicie sesión; Ajustes ofrece subirlos, advierte si la cuenta ya tiene historial y guarda antes una copia de lo que hay en la nube en `usuarios/{uid}/respaldos/{fecha}` (últimos 5, mismo formato que la web). Cerrar sesión vuelve al modo invitado sin borrar nada.

**Planeador y Horario (hecho).** Las funciones del planeador (`validarPlan`, `candidatasParaPeriodo`, `autoPlan`, `papaFinal`, los dos escenarios) ya estaban portadas y probadas en `Logic.kt`; solo faltaba la pantalla. El planeador es la pestaña «Plan». El horario no tiene pestaña propia (la barra de abajo no debe pasar de 5 destinos): va dentro de «Semestre» como segunda vista, junto a las evaluaciones, porque habla de las mismas asignaturas en curso. En el teléfono la semana se muestra como agenda por día, no como la cuadrícula de 6 columnas de la web, que no cabe. Los bloques sin día se marcan y un día no confirmado se rotula «inferido»; las horas solo se guardan si son válidas (HH:mm). Mover una asignatura entre semestres es un menú, no arrastrar. Cada cambio se guarda al instante, sin el borrador de la web (`useDraftValue`): en Compose el campo de texto ya conserva su propio estado.

**Optativas, asistencia, lector de programas, respaldos y notificaciones (hecho).** `LectorPrograma.kt` y `Exportadores.kt` son ports 1:1 de la web con sus pruebas. Optativas es una segunda vista dentro de «Plan» (como el horario en «Semestre»: la barra de abajo no pasa de 5 destinos). El JSON de respaldo es la serialización directa de `EstadoApp` y tiene la misma forma que «Copiar respaldo» de la web (5 secciones, historial sin envolver), así que un respaldo sirve en los dos lados; un JSON que no trae ninguna de las 5 secciones se rechaza para que no pueda vaciar los datos. Todo lo que reemplaza el estado (cargar, restaurar, borrar todo) guarda antes una copia: en Firestore (`usuarios/{uid}/respaldos`, sin esperar la confirmación del servidor) o en `respaldos.json` en el teléfono, los últimos 5 y nunca de un estado vacío. Exportar el historial usa el menú de compartir de Android, no una descarga. Notificaciones: la app guarda su token en `usuarios/{uid}/fcmTokens/{token}`, el mismo lugar que la web, así que la Cloud Function de recordatorios (7 y 1 día antes) no cambia; pide el permiso en Android 13+, y sin sesión no se registra (los avisos son por cuenta).

**No portado:** importar el JSON del prototipo original (`importador.ts`): ya se usó una vez en la web y la app lee los respaldos de la web. Si hiciera falta, se carga primero en la web y se pasa por la cuenta.

**Pendientes de la app:** una llave de firma propia si algún día se quiere un APK de release (el SHA-1 registrado es el de depuración de este equipo: compilar en otro equipo exige registrar su SHA-1), y probar a fondo las pantallas en el teléfono.

## Rediseño visual (web y Android)

Se revisó la interfaz con la skill ui-ux-pro-max. El generador de sistemas de diseño propuso un patrón de landing (hero + testimonios) que no aplica a una app de seguimiento personal, así que **se conservó la identidad actual** (paleta agrícola, Instrument Sans) y se aplicaron solo las reglas de accesibilidad, contraste y toque que la revisión encontró incumplidas:

- **Contraste AA (4.5:1).** Medido: "En curso" 2.45:1, "Aprobada" 3.99:1, "inferido" 2.45:1, lo no disponible 2.30:1. Se añadieron variantes de texto (`brote-txt`, `sol-txt`, `plan-txt`, `piedra-txt`) y los colores base quedan para bordes, barras y fondos. Todos los pares de texto/fondo pasan 4.5:1, en claro y en oscuro.
- **Modo oscuro** siguiendo el tema del sistema, con los mismos tokens (web: `prefers-color-scheme`; Android: `values-night` + `Paleta.oscuro`). La banda de arriba de Android es oscura en los dos temas.
- **Foco visible** con anillo, `cursor: pointer`, transiciones de 150 ms y `prefers-reduced-motion` respetado (web).
- **Objetivos táctiles de 44 px** en pantallas táctiles (de 113 controles medidos en móvil, 64 estaban por debajo de 40 px). Las pestañas pasaron de tres filas a una sola fila deslizable y fija arriba; los créditos por tipología van en dos columnas en móvil.
- **Android:** "En curso" era azul y "Disponible" amarillo, al revés que en la web; ahora coinciden.

No se cambió ninguna regla de negocio. Pendiente: probar la app de Android en un teléfono o emulador (no se ha visto corriendo) y revisar los diálogos y formularios con TalkBack.

## Contraste del cupo con el SIA

Con la captura del «Resumen de créditos» del SIA del 17-dic-2026 (12 aprobados del plan + 12 de nivelación, 11 inscritos de 2026-2S, 16 de nivelación cursados) se armó el mismo estado en la app y se comparó:

| | SIA | App |
|---|---|---|
| Aprobados del plan / con nivelación | 12 / 24 | 12 / 24 |
| Créditos adicionales | 48 | 48 |
| Cupo de créditos | 205 | 244 − 39 consumidos = 205 |
| Créditos disponibles | 37 | 48 |

Se resuelve la duda que estaba pendiente: **el adicional sí cuenta la nivelación** (2 × 24), así que la regla 10 no cambia. La diferencia de 11 en «disponibles» no es un error de la app: el SIA parte del cupo ya descontado lo consumido (205, que incluye lo inscrito) y le resta además todos los pendientes (168, que también incluyen lo inscrito), o sea que cuenta dos veces lo que se está cursando. El margen de la app lo cuenta una sola vez. Con materias en curso, margen de la app = «disponibles» del SIA + créditos en curso; al cerrar el periodo coinciden. No se agregó ningún ajuste fijo ni se cambió la fórmula; quedó como prueba de regresión en `logic.test.ts` y `LogicTest.kt`. Que el usuario marque o no «Ya lo comparé con mi SIA» sigue siendo decisión suya.

## Overhaul visual (web y Android): temas personalizables

Decidido con el usuario (entrevista): reinvención total, paleta por defecto «Terracota y salvia» pero muy personalizable, Plus Jakarta Sans, inicio tipo panel, densidad equilibrada, tono motivador, iconos propios, animaciones sutiles, modo oscuro elegible y gráficas nuevas.

- **Motor de temas** (`src/lib/tema.ts`, port en `android/domain/.../Tema.kt`, probados en `tema.test.ts` y `TemaTest.kt`). A partir de unas semillas (matiz y saturación en OKLCH) construye la paleta completa, clara u oscura, y **ajusta cada color hasta cumplir el contraste que le toca**: texto 7:1 y 4.5:1 sobre fondo, superficie y fondo hundido; cada `*Txt` 4.5:1 sobre su fondo suave; los colores de estado 3:1 como elemento gráfico (WCAG 1.4.11). Por eso cualquier color propio sale accesible, sin tablas de colores a mano. Los matices de los estados (aprobada = verde, en curso = ámbar, error = rojo…) son fijos: el significado no cambia con la paleta.
- **Cuatro paletas y un color propio**: Terracota y salvia (defecto), Teal y ámbar, Índigo y coral, Grafito y lima; «Color propio» toma el matiz de cualquier `#rrggbb`. Modo Sistema / Claro / Oscuro. La preferencia es **del dispositivo** (localStorage en la web, SharedPreferences en Android) y no se sincroniza: lo normal es querer el teléfono distinto del PC.
- **Los nombres de token no cambiaron** (`papel`, `tinta`, `riego`, `brote`…); lo que cambió es que sus valores salen del motor (`@theme inline` apuntando a variables `--t-*` que escribe `aplicarTema.ts`). `riego` y `oxido`, que se usan como texto, apuntan a las variantes con contraste de texto. Así no hubo que tocar las pantallas existentes, solo tarjetas (radio y sombra unificados).
- **Navegación**: barra lateral con iconos en escritorio; en móvil, barra inferior de 5 destinos (Inicio, Malla, Semestre, Notas y «Más», que abre una hoja con Planeador, Horario, Optativas y Ajustes). Android pasó de 5 pestañas más chips a las mismas 8 secciones que la web.
- **Inicio** (nueva pantalla de entrada): anillo de avance, PAPA real y proyectado, margen de cupo, pendientes, los avisos de PAPA y de cupo (antes salían sobre todas las pestañas; ahora solo aquí), próxima evaluación, materias en curso, créditos por tipología y gráfica del PAPA. El mensaje motivador (`hitos.ts` / `Hitos.kt`) reconoce el último hito superado (10, 25, 50, 75, 90 % y grado) y dice cuánto falta para el siguiente; si el PAPA va bajo no lo dramatiza ni lo menciona.
- **Fuente** Plus Jakarta Sans autoalojada: variable en la web (`public/fonts`, 27 KB, sin pedir nada a Google y disponible sin conexión) y cuatro pesos estáticos en Android (`res/font`). **Iconos** de trazo dibujados con las mismas rutas SVG en ambos clientes; sin librería de iconos.
- **Animaciones** (entrada de pantalla, hoja «Más», trazo del anillo) de 200–800 ms; la web las apaga con `prefers-reduced-motion` y Android con la escala de animación del sistema.
- La prueba del contraste del SIA (`logic.test.ts`) tenía `reg('curso')` sin la nota y `tsc` lo rechazaba aunque vitest pasara: corregido.
