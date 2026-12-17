# Malla agrícola — contexto para trabajar en este repo

App personal (un solo usuario) para trackear la carrera de Ingeniería Agrícola en la UNAL. El prototipo funcional (`malla_agricola_4.html`, fuera de este repo) es la especificación: no se reinventa, se porta y se mejora donde se indique en cada hito.

Filosofía: poco código que se entienda, no arquitectura elegante. Si dudas entre una abstracción y repetir tres líneas, repite las tres líneas. Sin Redux, sin React Query, sin backend propio: Firestore hace de backend, un solo usuario.

## Las 12 reglas de negocio (`src/domain/logic.ts`, probadas en `logic.test.ts`)

1. **PAPA** (art. 42 del Acuerdo 008) = Σ(nota×créditos)/Σ(créditos) sobre las definitivas de **todos los intentos** (`Registro.previos` + el actual), aprobadas y reprobadas. El **promedio académico** (art. 41, `promedioAcademico`) usa solo la última definitiva de cada asignatura. Un intento cerrado de otro periodo pasa a `previos` con `registrarIntento`.
2. **Validaciones** (art. 29): sin nota (suficiencia, p. ej. Inglés) no entran al PAPA ni al denominador; con nota (validación por examen) entran como cualquier definitiva.
3. Asignaturas **en curso** no entran al PAPA real, sí a un PAPA proyectado aparte (con el promedio de lo ya evaluado).
4. **Nivelación** cuenta en el PAPA pero no en los 180 créditos del plan. Dos contadores: `creditosAprobadosDelPlan` (180, sin nivelación) y `creditosTotalesEstudiante` (196, con nivelación).
5. Aprobado = definitiva **≥ 3.0 redondeada** a una décima (art. 30: la centésima ≥ 5 sube, `redondearNota`); 2.95 exacto ya aprueba.
6. Proyección de una asignatura en curso: promedio de lo evaluado, y nota necesaria para cerrar en un objetivo (3.0 o la meta de PAPA). La nota necesaria apunta a la definitiva redondeada (`minimoExacto`). Si da > 5.0 ya no alcanza; si da ≤ 0 ya está asegurado.
7. Los pesos de las evaluaciones deberían sumar 100; si no, se **advierte, no se bloquea**.
8. Estado de una asignatura: la del historial si hay registro (`aprobada`/`reprobada`/`curso`/`cancelada`); si no, `disponible` si cumple prerrequisitos ('A|B' = A o B; una nivelación sin registro, o de una sola oportunidad ya reprobada, no se exige) y el mínimo de créditos si aplica (`minCr` del plan, `minCrDisciplinar` DO+DOpt+TG), si no `bloqueada`.
9. Asistencia: faltas máximas = `floor(sesiones × tope% / 100)`. Pasarse implica nota final 0.0. El % lo fija el programa de cada asignatura (art. 22 y 32); 20% es solo el valor por defecto, editable.
10. Cupo de créditos (`resumenCupo`, art. 11, 12, 16, 29): cupo = 180 + min(80, 2 × créditos aprobados) + 16 de nivelación. Consumen cupo todos los intentos inscritos (previos incluidos), salvo una cancelada `sinDescuento`. Margen = cupo − consumidos − lo que falta por inscribir + `ajusteCupo`; es una estimación (aviso ámbar) hasta que el usuario lo marca `cupoCalibrado`; negativo = aviso del art. 44 num. 4.
11. Créditos exigidos por tipología (`EXIGIDOS` en `data.ts`): FO 49, FOpt 10 (Física 4 + Herramientas 3 + Ciencias económicas 3), DO 76, DOpt 3 (Construcciones rurales), LE 36, TG 6 (total 180) + NIV 16 aparte.
12. Planeación: al validar el periodo `i` de un plan, se asume aprobado todo lo de los periodos anteriores del plan más lo aprobado/en curso hoy. Se marca inválido lo que no cumpla prerrequisitos en ese orden, y se avisa si un periodo excede el tope del usuario (preferencia propia: el reglamento no fija máximo) o tiene menos de 10 créditos (art. 10).

## Convención `fuente: 'confirmado' | 'inferido'`

**Nunca se muestra un dato inferido como si viniera del SIA.** No hay integración con el SIA (no tiene API pública, no se van a poner credenciales institucionales en la app) — todo prerrequisito, horario y fecha reconstruido de la estructura estándar del plan es `'inferido'` por defecto.

- **Prerrequisitos** (`FuentePrerrequisito`): los del catálogo base (`data.ts`, `Asignatura.p`) se verificaron contra el Acuerdo 030 de 2016 y son `'norma'` (la interfaz dice "norma · Acuerdo 030", nunca "SIA": el SIA puede diferir). Las asignaturas agregadas a mano son `'inferido'`. Un override en Ajustes es `'sia'` (el usuario lo revisó contra su SIA). Ver `fuentePrerrequisitos` en `logic.ts`.
- **Horario** (`BloqueHorario.fuenteD`) y **fechas de evaluación** (`Evaluacion.fuenteF`): mismo criterio, se resuelve en el Hito 1 cuando se construya la pantalla de horario/semestre.

Matemáticas básicas es de una sola oportunidad (`unicaVez`, confirmado por el estudiante): reprobada, no se repite ni bloquea Cálculo diferencial. Verificado contra el SIA real (captura del 17-dic-2026): el adicional de cupo SÍ cuenta la nivelación (2 × 24 aprobados = 48). El «cupo de créditos» del SIA (205) es el cupo menos lo consumido (244 − 39), y sus «créditos disponibles» (37) restan además los 168 pendientes, que incluyen lo inscrito: por eso, con materias en curso, el margen de la app es mayor que el del SIA por esos créditos (48 vs 37 con 11 inscritos). Se igualan al cerrar el periodo. Ver DECISIONES.md, sección "Contraste del cupo con el SIA".

## Estructura

- `src/domain/types.ts` — tipos del dominio.
- `src/domain/data.ts` — catálogo estático del plan (`BASE`, `OPTATIVAS`, `LE_SLOTS`, `EXIGIDOS`, `COMP`).
- `src/domain/logic.ts` — funciones puras, sin dependencias de UI ni de Firebase.
- `src/domain/logic.test.ts` — un `describe` por regla.

- `src/lib/tema.ts` + `aplicarTema.ts` — motor de temas: la paleta no es fija, se calcula (OKLCH) y se ajusta hasta cumplir contraste AA; los nombres de token (`papel`, `tinta`, `riego`…) se conservan y apuntan a variables `--t-*`. No pongas colores fijos en las pantallas: usa los tokens. `android/domain/.../Tema.kt` es el port 1:1 (pruebas en `tema.test.ts` y `TemaTest.kt`). La preferencia (paleta, modo) es del dispositivo, no se sincroniza. Ver DECISIONES.md, "Overhaul visual".
- `src/storage` — persistencia. `usePersistedState` es el único hook que habla con IndexedDB (vía `idb-keyval`); `AppStateContext` junta las 5 secciones (`config`, `historial`, `semestre`, `plan`, `catalogo` — misma forma que tendrán los documentos de Firestore en Hito 2). En Hito 2, este es el archivo que cambia de adaptador; las pantallas no deberían tener que tocarse. `respaldo.ts` guarda copias de los 5 documentos (Firestore `usuarios/{uid}/respaldos`, o IndexedDB), las últimas 5, antes de cualquier operación que los sobrescriba.
- `src/components` — UI compartida. `useDraftValue` es el hook a usar en **cualquier** input de texto/número: estado local, confirma en blur/Enter. No controlar un input directo contra el estado global — así se perdió el foco en el prototipo.
- `src/features/*` — una pantalla por carpeta. Los ítems de un periodo del plan (`SemestrePlan.c`) se identifican por posición, no por código, porque 'LE' se repite.
- `src/lib/firebase.ts` + `AuthContext.tsx` — Firebase (Hito 2). `firebaseListo` es false sin `.env.local`; ahí `auth`/`db` quedan `undefined` a propósito, así que nada debe asumir que existen sin antes checar `uid`/`firebaseListo`. `useSectionState` (en `storage/`) decide IndexedDB vs Firestore por sección según haya `uid` o no — las pantallas no lo saben, solo usan `useAppState()`.
- `android/` — app nativa de Android (Kotlin + Compose), segundo cliente de los mismos datos. `android/domain` es Kotlin/JVM puro: `Logic.kt` es el port 1:1 de `logic.ts` (mismas reglas, mismas pruebas en `LogicTest.kt`) y `Data.kt` se genera desde `data.ts` con `scripts/generar_data_kt.mjs` — no se edita a mano. Si cambia una regla en un lado, se cambia en el otro. `android/app` es la UI y el almacenamiento local (`Almacen.kt`, un JSON por sección). Ver DECISIONES.md, "App nativa de Android".
- `src/sw.ts` — el único service worker (Hito 3): precache de Workbox + push de Firebase Messaging juntos (`vite-plugin-pwa` en modo `injectManifest`, no `generateSW`). Tiene su propio `tsconfig.sw.json` (lib `WebWorker`) — no se puede type-checkear junto con el resto de `src/` porque los globals de página y de service worker chocan. `functions/` es un proyecto de Node aparte (Cloud Function programada de los recordatorios); no comparte código con el app Vite a propósito, ver DECISIONES.md.

